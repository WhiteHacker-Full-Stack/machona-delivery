import { BalanceTopupStatus } from '@prisma/client';

import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';
import { calculateDistanceMeters } from '../utils/distance';
import { broadcastAdminRefresh } from './realtime.service';

type ActiveOrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'finding_courier'
  | 'courier_to_shop'
  | 'courier_to_client';

type SearchResultType = 'client' | 'seller' | 'courier';
type AlertSeverity = 'high' | 'medium';

type RoutePoint = {
  latitude: number;
  longitude: number;
};

type AdminHistoryOrder = Awaited<ReturnType<typeof loadOrdersForPeriod>>[number];
type ActiveOrderRecord = Awaited<ReturnType<typeof loadActiveOrders>>[number];

const ACTIVE_ORDER_STATUSES: ActiveOrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'finding_courier',
  'courier_to_shop',
  'courier_to_client',
];

const STATUS_LIMITS_MS: Record<ActiveOrderStatus, number> = {
  pending: 90_000,
  confirmed: 10 * 60_000,
  preparing: 10 * 60_000,
  finding_courier: 30_000,
  courier_to_shop: 15 * 60_000,
  courier_to_client: 20 * 60_000,
};

const REPORT_CACHE_TTL_MS = 1_000;
const DAILY_CHART_DAYS = 30;
const ACTIVE_CLIENT_WINDOW_MS = 15 * 60_000;
const COURIER_PLATFORM_FEE_RATE = 0.1;

const responseCache = new Map<
  string,
  {
    expiresAt: number;
    payload: unknown;
  }
>();

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const endOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

const startOfHour = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours());

const formatDayLabel = (date: Date) =>
  date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  });

const formatHourLabel = (hour: number) => `${hour.toString().padStart(2, '0')}:00`;

const parseRoutePoints = (value: unknown): RoutePoint[] => {
  if (!value || typeof value !== 'object' || !('coordinates' in value)) {
    return [];
  }

  const coordinates = (value as { coordinates?: unknown }).coordinates;
  if (!Array.isArray(coordinates)) {
    return [];
  }

  return coordinates
    .map((coordinate) => {
      if (!Array.isArray(coordinate) || coordinate.length < 2) {
        return null;
      }

      const [longitude, latitude] = coordinate;
      if (typeof latitude !== 'number' || typeof longitude !== 'number') {
        return null;
      }

      return {
        latitude,
        longitude,
      };
    })
    .filter((point): point is RoutePoint => Boolean(point));
};

const calculateRouteDistanceMeters = (points: RoutePoint[]) => {
  if (points.length < 2) {
    return null;
  }

  let total = 0;

  for (let index = 1; index < points.length; index += 1) {
    total += calculateDistanceMeters(
      points[index - 1].latitude,
      points[index - 1].longitude,
      points[index].latitude,
      points[index].longitude,
    );
  }

  return total;
};

const getStatusStartedAt = (order: {
  createdAt: Date;
  status: string;
  statusHistory: Array<{
    status: string;
    createdAt: Date;
  }>;
}) =>
  [...order.statusHistory]
    .reverse()
    .find((entry) => entry.status === order.status)?.createdAt ?? order.createdAt;

const getRemainingSeconds = (order: {
  createdAt: Date;
  status: ActiveOrderStatus;
  statusHistory: Array<{
    status: string;
    createdAt: Date;
  }>;
}) => {
  const startedAt = getStatusStartedAt(order);
  const limitMs = STATUS_LIMITS_MS[order.status];
  const elapsedMs = Date.now() - startedAt.getTime();

  return Math.round((limitMs - elapsedMs) / 1000);
};

const getOrderDurationMinutes = (order: {
  createdAt: Date;
  status: ActiveOrderStatus;
  statusHistory: Array<{
    status: string;
    createdAt: Date;
  }>;
}) => {
  const startedAt = getStatusStartedAt(order);
  return Number(((Date.now() - startedAt.getTime()) / 60_000).toFixed(1));
};

const loadOrdersForPeriod = (start: Date, end: Date) =>
  prisma.order.findMany({
    where: {
      createdAt: {
        gte: start,
        lte: end,
      },
    },
    include: {
      rating: true,
      statusHistory: {
        orderBy: {
          createdAt: 'asc',
        },
      },
      items: {
        include: {
          product: {
            include: {
              category: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: 'asc',
    },
  });

const loadActiveOrders = () =>
  prisma.order.findMany({
    where: {
      status: {
        in: ACTIVE_ORDER_STATUSES,
      },
    },
    include: {
      user: true,
      shop: {
        include: {
          owner: true,
          category: true,
        },
      },
      items: {
        include: {
          product: true,
        },
      },
      statusHistory: {
        orderBy: {
          createdAt: 'asc',
        },
      },
      notifications: {
        orderBy: {
          createdAt: 'desc',
        },
        take: 5,
      },
      courierOrder: true,
      rating: true,
      routeHistory: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

const getCachedPayload = <T>(key: string) => {
  const cached = responseCache.get(key);

  if (!cached) {
    return null;
  }

  if (cached.expiresAt < Date.now()) {
    responseCache.delete(key);
    return null;
  }

  return cached.payload as T;
};

const setCachedPayload = (key: string, payload: unknown) => {
  responseCache.set(key, {
    expiresAt: Date.now() + REPORT_CACHE_TTL_MS,
    payload,
  });
};

const mapAlert = (
  id: string,
  severity: AlertSeverity,
  title: string,
  message: string,
  orderId?: string,
) => ({
  id,
  severity,
  title,
  message,
  orderId: orderId ?? null,
});

const buildMapRoute = (order: ActiveOrderRecord) => {
  const routePoints = parseRoutePoints(order.routeHistory[0]?.path);

  if (routePoints.length >= 2) {
    return routePoints;
  }

  const points: RoutePoint[] = [];
  if (order.courierOrder && order.courierId && order.routeHistory[0]) {
    points.push(...routePoints);
  }

  if (order.shop.latitude && order.shop.longitude) {
    points.push({
      latitude: order.shop.latitude,
      longitude: order.shop.longitude,
    });
  }

  if (order.deliveryLatitude !== null && order.deliveryLongitude !== null) {
    points.push({
      latitude: order.deliveryLatitude,
      longitude: order.deliveryLongitude,
    });
  }

  return points;
};

const mapActiveOrder = (order: ActiveOrderRecord) => {
  const countdownSeconds = getRemainingSeconds(order as ActiveOrderRecord & { status: ActiveOrderStatus });
  const routePoints = buildMapRoute(order);
  const routeDistanceMeters =
    calculateRouteDistanceMeters(routePoints) ??
    (order.deliveryLatitude !== null && order.deliveryLongitude !== null
      ? calculateDistanceMeters(
          order.shop.latitude,
          order.shop.longitude,
          order.deliveryLatitude,
          order.deliveryLongitude,
        )
      : null);

  return {
    id: order.id,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    durationMinutes: getOrderDurationMinutes(order as ActiveOrderRecord & { status: ActiveOrderStatus }),
    countdownSeconds,
    isProblematic: countdownSeconds <= 0,
    totalPrice: order.totalPrice,
    deliveryPrice: order.deliveryPrice,
    deliveryAddress: order.deliveryAddress,
    customer: {
      id: order.user.id,
      name: `${order.user.firstName} ${order.user.lastName}`.trim(),
      phone: order.user.phone,
      latitude: order.deliveryLatitude,
      longitude: order.deliveryLongitude,
    },
    shop: {
      id: order.shop.id,
      name: order.shop.name,
      phone: order.shop.owner.phone,
      addressText: order.shop.addressText,
      latitude: order.shop.latitude,
      longitude: order.shop.longitude,
      category: order.shop.category.nameUz,
    },
    courier: order.courierId
      ? {
          id: order.courierId,
          acceptedAt: order.courierOrder?.acceptedAt.toISOString() ?? null,
        }
      : null,
    items: order.items.map((item) => ({
      id: item.id,
      name: item.product.name,
      quantity: item.quantity,
      price: item.price,
    })),
    latestNotification: order.notifications[0]
      ? {
          type: order.notifications[0].type,
          message: order.notifications[0].message,
          createdAt: order.notifications[0].createdAt.toISOString(),
        }
      : null,
    routeDistanceMeters,
    route: routePoints,
  };
};

const getPlatformRevenueForOrder = (order: AdminHistoryOrder) =>
  Math.round(order.deliveryPrice * COURIER_PLATFORM_FEE_RATE);

const buildThirtyDayChart = (orders: AdminHistoryOrder[]) => {
  const start = startOfDay(new Date(Date.now() - (DAILY_CHART_DAYS - 1) * 24 * 60 * 60 * 1000));
  const buckets = Array.from({ length: DAILY_CHART_DAYS }, (_, index) => {
    const date = new Date(start.getTime() + index * 24 * 60 * 60 * 1000);
    return {
      key: startOfDay(date).toISOString(),
      label: formatDayLabel(date),
      orders: 0,
      revenue: 0,
      platformRevenue: 0,
    };
  });

  const bucketMap = new Map(buckets.map((bucket) => [bucket.key, bucket]));

  orders.forEach((order) => {
    const key = startOfDay(order.createdAt).toISOString();
    const bucket = bucketMap.get(key);

    if (!bucket) {
      return;
    }

    bucket.orders += 1;

    if (order.status === 'delivered') {
      bucket.revenue += order.totalPrice;
      bucket.platformRevenue += getPlatformRevenueForOrder(order);
    }
  });

  return buckets.map(({ key: _key, ...bucket }) => bucket);
};

const buildHourlyChart = (orders: AdminHistoryOrder[]) => {
  const buckets = Array.from({ length: 24 }, (_, hour) => ({
    label: formatHourLabel(hour),
    orders: 0,
  }));

  orders.forEach((order) => {
    buckets[startOfHour(order.createdAt).getHours()].orders += 1;
  });

  return buckets;
};

const buildCategoryChart = (orders: AdminHistoryOrder[]) => {
  const totals = new Map<string, number>();

  orders.forEach((order) => {
    if (order.status !== 'delivered') {
      return;
    }

    order.items.forEach((item) => {
      const categoryName = item.product.category.nameUz;
      totals.set(categoryName, (totals.get(categoryName) ?? 0) + item.quantity);
    });
  });

  return Array.from(totals.entries())
    .map(([name, ordersCount]) => ({
      name,
      orders: ordersCount,
    }))
    .sort((left, right) => right.orders - left.orders)
    .slice(0, 8);
};

export const adminService = {
  async getDashboardStats() {
    const cached = getCachedPayload<unknown>('dashboard-stats');
    if (cached) {
      return cached;
    }

    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);
    const last30DaysStart = startOfDay(
      new Date(now.getTime() - (DAILY_CHART_DAYS - 1) * 24 * 60 * 60 * 1000),
    );
    const activeClientSince = new Date(Date.now() - ACTIVE_CLIENT_WINDOW_MS);

    const [todayOrders, lastThirtyDayOrders, onlineShops, onlineCouriers, activeClients, pendingTopups] =
      await Promise.all([
        loadOrdersForPeriod(todayStart, todayEnd),
        loadOrdersForPeriod(last30DaysStart, todayEnd),
        prisma.shop.count({
          where: {
            isOnline: true,
          },
        }),
        prisma.courier.count({
          where: {
            isOnline: true,
          },
        }),
        prisma.order.findMany({
          where: {
            createdAt: {
              gte: activeClientSince,
            },
          },
          select: {
            userId: true,
          },
          distinct: ['userId'],
        }),
        prisma.balanceTopup.count({
          where: {
            status: BalanceTopupStatus.pending,
          },
        }),
      ]);

    const deliveredToday = todayOrders.filter((order) => order.status === 'delivered');

    const payload = {
      cards: {
        todayOrdersCount: todayOrders.length,
        todayGrossVolume: deliveredToday.reduce((sum, order) => sum + order.totalPrice, 0),
        todayPlatformRevenue: deliveredToday.reduce(
          (sum, order) => sum + getPlatformRevenueForOrder(order),
          0,
        ),
        activeUsers: activeClients.length + onlineShops + onlineCouriers,
      },
      activeBreakdown: {
        clients: activeClients.length,
        shops: onlineShops,
        couriers: onlineCouriers,
      },
      charts: {
        dailyOrders: buildThirtyDayChart(lastThirtyDayOrders),
        hourlyDistribution: buildHourlyChart(todayOrders),
        categoryDistribution: buildCategoryChart(lastThirtyDayOrders),
      },
      quickActions: {
        pendingTopupsCount: pendingTopups,
      },
      generatedAt: new Date().toISOString(),
    };

    setCachedPayload('dashboard-stats', payload);
    return payload;
  },

  async getActiveOrders() {
    const activeOrders = await loadActiveOrders();
    const [courierLocations, onlineShops] = await Promise.all([
      prisma.courierLocation.findMany({
        include: {
          courier: true,
        },
        where: {
          courier: {
            isOnline: true,
          },
        },
      }),
      prisma.shop.findMany({
        where: {
          isOnline: true,
        },
        include: {
          category: true,
          owner: true,
        },
      }),
    ]);

    return {
      orders: activeOrders.map(mapActiveOrder),
      map: {
        shops: onlineShops.map((shop) => ({
          id: shop.id,
          name: shop.name,
          latitude: shop.latitude,
          longitude: shop.longitude,
          addressText: shop.addressText,
          phone: shop.owner.phone,
          category: shop.category.nameUz,
          isOnline: shop.isOnline,
        })),
        couriers: courierLocations.map((entry) => ({
          id: entry.courierId,
          name: `${entry.courier.firstName} ${entry.courier.lastName}`.trim(),
          latitude: entry.latitude,
          longitude: entry.longitude,
          phone: entry.courier.phone,
          rating: entry.courier.rating,
          updatedAt: entry.updatedAt.toISOString(),
        })),
      },
    };
  },

  async getAlerts() {
    const [activeOrders, cancelledOrders, pendingTopups] = await Promise.all([
      loadActiveOrders(),
      prisma.order.findMany({
        where: {
          status: 'cancelled',
          createdAt: {
            gte: new Date(Date.now() - 60 * 60 * 1000),
          },
        },
        include: {
          shop: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      prisma.balanceTopup.findMany({
        where: {
          status: BalanceTopupStatus.pending,
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 20,
      }),
    ]);

    const overdueOrders = activeOrders
      .filter((order) => getRemainingSeconds(order as ActiveOrderRecord & { status: ActiveOrderStatus }) <= 0)
      .map((order) =>
        mapAlert(
          `overdue-${order.id}`,
          'high',
          'Vaqt limiti oshdi',
          `${order.shop.name} buyurtmasi ${order.status} holatida ushlanib qoldi`,
          order.id,
        ),
      );

    const unresponsiveShops = activeOrders
      .filter((order) => order.status === 'pending' && getRemainingSeconds(order as ActiveOrderRecord & { status: ActiveOrderStatus }) <= 0)
      .map((order) =>
        mapAlert(
          `shop-${order.id}`,
          'high',
          'Dokonchi javob bermadi',
          `${order.shop.name} buyurtmaga vaqtida javob bermadi`,
          order.id,
        ),
      );

    const delayedCouriers = activeOrders
      .filter(
        (order) =>
          ['courier_to_shop', 'courier_to_client'].includes(order.status) &&
          getRemainingSeconds(order as ActiveOrderRecord & { status: ActiveOrderStatus }) <= 0,
      )
      .map((order) =>
        mapAlert(
          `courier-${order.id}`,
          'medium',
          'Kuryer kechikmoqda',
          `${order.shop.name} buyurtmasi bo‘yicha kuryer yo‘lda kechikmoqda`,
          order.id,
        ),
      );

    const cancelledLastHour = cancelledOrders.map((order) =>
      mapAlert(
        `cancelled-${order.id}`,
        'medium',
        'Bekor qilingan buyurtma',
        `${order.shop.name} buyurtmasi oxirgi 1 soatda bekor qilingan`,
        order.id,
      ),
    );

    return {
      alerts: [...overdueOrders, ...unresponsiveShops, ...delayedCouriers, ...cancelledLastHour].sort(
        (left, right) => left.title.localeCompare(right.title),
      ),
      summary: {
        overdueOrders: overdueOrders.length,
        unresponsiveShops: unresponsiveShops.length,
        delayedCouriers: delayedCouriers.length,
        cancelledLastHour: cancelledLastHour.length,
        pendingTopups: pendingTopups.length,
      },
      pendingTopups: pendingTopups.map((topup) => ({
        id: topup.id,
        amount: topup.amount,
        receiptUrl: topup.receiptUrl,
        status: topup.status,
        shopId: topup.shopId,
        courierId: topup.courierId,
        createdAt: topup.createdAt.toISOString(),
      })),
    };
  },

  async searchEntities(query: string) {
    const search = query.trim();
    if (search.length < 2) {
      return [];
    }

    const [users, couriers] = await Promise.all([
      prisma.user.findMany({
        where: {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search } },
            {
              shopsOwned: {
                some: {
                  name: { contains: search, mode: 'insensitive' },
                },
              },
            },
          ],
        },
        include: {
          shopsOwned: {
            include: {
              category: true,
            },
            take: 1,
          },
        },
        take: 10,
      }),
      prisma.courier.findMany({
        where: {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search } },
          ],
        },
        take: 10,
      }),
    ]);

    const mappedUsers = users.map((user) => {
      const shop = user.shopsOwned[0];
      const type: SearchResultType = shop ? 'seller' : 'client';

      return {
        id: `${type}-${user.id}`,
        entityId: user.id,
        type,
        name: `${user.firstName} ${user.lastName}`.trim(),
        phone: user.phone,
        subtitle: shop ? `${shop.name} • ${shop.category.nameUz}` : 'Mijoz',
        isBlocked: false,
        canToggleBlock: false,
      };
    });

    const mappedCouriers = couriers.map((courier) => ({
      id: `courier-${courier.id}`,
      entityId: courier.id,
      type: 'courier' as const,
      name: `${courier.firstName} ${courier.lastName}`.trim(),
      phone: courier.phone,
      subtitle: `Reyting ${courier.rating.toFixed(1)} • ${courier.totalDeliveries} yetkazib berish`,
      isBlocked: courier.isBlocked,
      canToggleBlock: true,
    }));

    return [...mappedUsers, ...mappedCouriers];
  },

  async toggleCourierBlock(courierId: string) {
    const courier = await prisma.courier.findUnique({
      where: { id: courierId },
    });

    if (!courier) {
      throw new ApiError(404, 'COURIER_NOT_FOUND', 'Courier not found');
    }

    const updated = await prisma.courier.update({
      where: { id: courierId },
      data: {
        isBlocked: !courier.isBlocked,
        ...(courier.isBlocked ? {} : { isOnline: false }),
      },
    });

    responseCache.clear();
    broadcastAdminRefresh({
      kind: 'courier_block_toggled',
      courierId,
      isBlocked: updated.isBlocked,
      at: new Date().toISOString(),
    });

    return {
      id: updated.id,
      isBlocked: updated.isBlocked,
      isOnline: updated.isOnline,
    };
  },

  async confirmBalanceTopup(topupId: string, confirmedAmount: number) {
    const topup = await prisma.balanceTopup.findUnique({
      where: { id: topupId },
    });

    if (!topup) {
      throw new ApiError(404, 'TOPUP_NOT_FOUND', 'Topup request not found');
    }

    if (topup.status === BalanceTopupStatus.confirmed) {
      return {
        id: topup.id,
        status: topup.status,
      };
    }

    await prisma.$transaction(async (transaction) => {
      await transaction.balanceTopup.update({
        where: { id: topupId },
        data: {
          status: BalanceTopupStatus.confirmed,
          amount: confirmedAmount,
        },
      });

      if (topup.shopId) {
        await transaction.shopBalance.upsert({
          where: {
            shopId: topup.shopId,
          },
          update: {
            balance: {
              increment: confirmedAmount,
            },
          },
          create: {
            shopId: topup.shopId,
            totalEarned: 0,
            balance: confirmedAmount,
          },
        });
      }

      if (topup.courierId) {
        await transaction.courierBalance.upsert({
          where: {
            courierId: topup.courierId,
          },
          update: {
            balance: {
              increment: confirmedAmount,
            },
          },
          create: {
            courierId: topup.courierId,
            totalEarned: 0,
            balance: confirmedAmount,
          },
        });
      }
    });

    responseCache.clear();
    broadcastAdminRefresh({
      kind: 'topup_confirmed',
      topupId,
      at: new Date().toISOString(),
    });

    return {
      id: topup.id,
      status: BalanceTopupStatus.confirmed,
    };
  },
};
