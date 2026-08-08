import { BalanceTopupStatus, Courier, CourierBalance } from '@prisma/client';

import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';
import { signAuthToken } from '../utils/jwt';
import { SupportedLocale } from '../utils/locale';
import { normalizePhone } from '../utils/phone';
import { calculateDistanceMeters } from '../utils/distance';
import { catalogService } from './catalog.service';
import { orderService } from './order.service';
import { broadcastAdminRefresh } from './realtime.service';

type CourierRegisterInput = {
  phone: string;
  firstName: string;
  lastName: string;
};

type CourierProfileInput = {
  firstName: string;
  lastName: string;
};

type CourierStatusInput = {
  isOnline: boolean;
};

type CourierLocationInput = {
  latitude: number;
  longitude: number;
};

type CreateTopupInput = {
  paymentMethod: string;
  receiptUrl: string;
  amount?: number;
};

type RoutePoint = {
  latitude: number;
  longitude: number;
};

type CourierHistoryRange = 'today' | 'week' | 'month';

const WARNING_BALANCE_LIMIT = -100_000;
const BLOCK_BALANCE_LIMIT = -200_000;
const COURIER_PLATFORM_FEE_RATE = 0.1;
const DEFAULT_MAP_RADIUS_METERS = 5_000;
const MAX_ROUTE_POINTS = 240;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const endOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

const mapCourier = (courier: Courier) => ({
  id: courier.id,
  phone: courier.phone,
  firstName: courier.firstName,
  lastName: courier.lastName,
  rating: courier.rating,
  totalDeliveries: courier.totalDeliveries,
  isOnline: courier.isOnline,
  isBlocked: courier.isBlocked,
  createdAt: courier.createdAt.toISOString(),
});

const mapBalance = (balance: CourierBalance) => ({
  id: balance.id,
  totalEarned: balance.totalEarned,
  balance: balance.balance,
  updatedAt: balance.updatedAt.toISOString(),
});

const getLimitState = (balance: number, isBlocked: boolean) => ({
  isWarning: !isBlocked && balance <= WARNING_BALANCE_LIMIT,
  isBlocked,
  warningLimit: WARNING_BALANCE_LIMIT,
  blockLimit: BLOCK_BALANCE_LIMIT,
});

const toRouteJson = (points: RoutePoint[]) => ({
  type: 'LineString' as const,
  coordinates: points.map((point) => [point.longitude, point.latitude]),
});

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

const getHistoryRangeDates = (range: CourierHistoryRange) => {
  const now = new Date();

  if (range === 'today') {
    return {
      start: startOfDay(now),
      end: endOfDay(now),
    };
  }

  if (range === 'week') {
    return {
      start: startOfDay(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000)),
      end: endOfDay(now),
    };
  }

  return {
    start: startOfDay(new Date(now.getFullYear(), now.getMonth(), 1)),
    end: endOfDay(now),
  };
};

const formatDayLabel = (date: Date) =>
  date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  });

const getStatusTimestamp = (
  order: {
    createdAt: Date;
    statusHistory: Array<{
      status: string;
      createdAt: Date;
    }>;
  },
  targetStatuses: string[],
) =>
  order.statusHistory.find((entry) => targetStatuses.includes(entry.status))?.createdAt ?? order.createdAt;

const getCourierDeliveredAt = (order: {
  courierOrder: {
    deliveredAt: Date | null;
  } | null;
  statusHistory: Array<{
    status: string;
    createdAt: Date;
  }>;
  createdAt: Date;
}) =>
  order.courierOrder?.deliveredAt ??
  getStatusTimestamp(order, ['delivered']);

const getCourierAcceptedAt = (order: {
  courierOrder: {
    acceptedAt: Date;
  } | null;
  createdAt: Date;
}) => order.courierOrder?.acceptedAt ?? order.createdAt;

const getOrderPlatformFee = (deliveryPrice: number) =>
  Math.round(deliveryPrice * COURIER_PLATFORM_FEE_RATE);

const getOrderCourierShare = (deliveryPrice: number) =>
  deliveryPrice - getOrderPlatformFee(deliveryPrice);

const getActiveRouteOrder = async (courierId: string) =>
  prisma.order.findFirst({
    where: {
      courierId,
      status: {
        in: ['courier_to_shop', 'courier_to_client'],
      },
    },
    include: {
      user: true,
      shop: {
        include: {
          owner: true,
        },
      },
      routeHistory: {
        where: {
          courierId,
        },
        orderBy: {
          updatedAt: 'desc',
        },
        take: 1,
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

const appendRouteHistoryPoint = async (
  courierId: string,
  latitude: number,
  longitude: number,
) => {
  const activeOrder = await getActiveRouteOrder(courierId);

  if (!activeOrder) {
    return;
  }

  const routeEntries = (activeOrder.routeHistory ?? []) as Array<{ path: unknown }>;
  const existing = routeEntries[0] ?? null;
  const existingPoints = parseRoutePoints(existing?.path);
  const nextPoint = { latitude, longitude };
  const lastPoint = existingPoints[existingPoints.length - 1] ?? null;

  if (
    lastPoint &&
    calculateDistanceMeters(lastPoint.latitude, lastPoint.longitude, latitude, longitude) < 8
  ) {
    return;
  }

  const nextPoints = [...existingPoints, nextPoint].slice(-MAX_ROUTE_POINTS);

  await (prisma as any).routeHistory.upsert({
    where: {
      courierId_orderId: {
        courierId,
        orderId: activeOrder.id,
      },
    },
    update: {
      path: toRouteJson(nextPoints),
    },
    create: {
      courierId,
      orderId: activeOrder.id,
      path: toRouteJson(nextPoints),
    },
  });
};

const ensureBalanceRow = async (courierId: string) => {
  const existing = await prisma.courierBalance.findUnique({
    where: { courierId },
  });

  if (existing) {
    return existing;
  }

  return prisma.courierBalance.create({
    data: {
      courierId,
      totalEarned: 0,
      balance: 0,
    },
  });
};

const syncCourierMetrics = async (courierId: string) => {
  const [orders, topups] = await Promise.all([
    prisma.order.findMany({
      where: {
        courierId,
        status: 'delivered',
      },
      include: {
        rating: true,
      },
    }),
    prisma.balanceTopup.findMany({
      where: {
        courierId,
        status: BalanceTopupStatus.confirmed,
      },
      select: {
        amount: true,
      },
    }),
  ]);

  const totalDeliveries = orders.length;
  const totalEarned = orders.reduce((sum, order) => sum + order.deliveryPrice, 0);
  const ratedValues = orders
    .map((order) => order.rating?.courierRating ?? null)
    .filter((value): value is number => typeof value === 'number');
  const rating = ratedValues.length
    ? Number((ratedValues.reduce((sum, value) => sum + value, 0) / ratedValues.length).toFixed(1))
    : 0;
  const platformFeeDue = Math.round(totalEarned * COURIER_PLATFORM_FEE_RATE);
  const confirmedTopups = topups.reduce((sum, topup) => sum + topup.amount, 0);
  const balanceValue = confirmedTopups - platformFeeDue;
  const isBlocked = balanceValue <= BLOCK_BALANCE_LIMIT;

  await prisma.$transaction([
    prisma.courier.update({
      where: { id: courierId },
      data: {
        rating,
        totalDeliveries,
        isBlocked,
        ...(isBlocked ? { isOnline: false } : {}),
      },
    }),
    prisma.courierBalance.upsert({
      where: { courierId },
      update: {
        totalEarned,
        balance: balanceValue,
      },
      create: {
        courierId,
        totalEarned,
        balance: balanceValue,
      },
    }),
  ]);
};

const buildCourierSnapshot = async (courierId: string) => {
  await syncCourierMetrics(courierId);

  const courier = await prisma.courier.findUnique({
    where: { id: courierId },
    include: {
      location: true,
      balance: true,
      topups: {
        orderBy: {
          createdAt: 'desc',
        },
        take: 20,
      },
    },
  });

  if (!courier) {
    throw new ApiError(404, 'COURIER_NOT_FOUND', 'Courier account not found');
  }

  const balance = courier.balance ?? (await ensureBalanceRow(courierId));

  return {
    courier: mapCourier(courier),
    balance: mapBalance(balance),
    location: courier.location
      ? {
          latitude: courier.location.latitude,
          longitude: courier.location.longitude,
          updatedAt: courier.location.updatedAt.toISOString(),
        }
      : null,
    topups: courier.topups.map((topup) => ({
      id: topup.id,
      amount: topup.amount,
      receiptUrl: topup.receiptUrl,
      status: topup.status,
      createdAt: topup.createdAt.toISOString(),
    })),
    limitState: getLimitState(balance.balance, courier.isBlocked),
  };
};

export const courierService = {
  async register(input: CourierRegisterInput) {
    const phone = normalizePhone(input.phone);

    const existingCourier = await prisma.courier.findUnique({
      where: { phone },
    });

    if (existingCourier) {
      throw new ApiError(409, 'COURIER_ALREADY_EXISTS', 'Courier already exists');
    }

    const courier = await prisma.courier.create({
      data: {
        phone,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        isOnline: false,
      },
    });

    await prisma.courierBalance.create({
      data: {
        courierId: courier.id,
        totalEarned: 0,
        balance: 0,
      },
    });

    const snapshot = await buildCourierSnapshot(courier.id);
    broadcastAdminRefresh({
      kind: 'courier_registered',
      courierId: snapshot.courier.id,
      at: new Date().toISOString(),
    });

    return {
      token: signAuthToken({ userId: courier.id, phone }),
      ...snapshot,
    };
  },

  async login(phoneInput: string) {
    const phone = normalizePhone(phoneInput);

    const courier = await prisma.courier.findUnique({
      where: { phone },
      select: {
        id: true,
        phone: true,
      },
    });

    if (!courier) {
      throw new ApiError(404, 'COURIER_NOT_FOUND', 'Courier account not found');
    }

    const snapshot = await buildCourierSnapshot(courier.id);

    return {
      token: signAuthToken({ userId: courier.id, phone: courier.phone }),
      ...snapshot,
    };
  },

  async getMe(courierId: string) {
    return buildCourierSnapshot(courierId);
  },

  async updateProfile(courierId: string, input: CourierProfileInput) {
    await prisma.courier.update({
      where: { id: courierId },
      data: {
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
      },
    });

    return buildCourierSnapshot(courierId);
  },

  async updateStatus(courierId: string, input: CourierStatusInput) {
    const snapshot = await buildCourierSnapshot(courierId);

    if (snapshot.limitState.isBlocked && input.isOnline) {
      throw new ApiError(409, 'COURIER_BLOCKED', 'Courier account is blocked');
    }

    await prisma.courier.update({
      where: { id: courierId },
      data: {
        isOnline: input.isOnline,
      },
    });

    broadcastAdminRefresh({
      kind: 'courier_status_updated',
      courierId,
      isOnline: input.isOnline,
      at: new Date().toISOString(),
    });

    return buildCourierSnapshot(courierId);
  },

  async updateLocation(courierId: string, input: CourierLocationInput) {
    const courier = await prisma.courier.findUnique({
      where: { id: courierId },
      select: {
        id: true,
        isOnline: true,
        isBlocked: true,
      },
    });

    if (!courier) {
      throw new ApiError(404, 'COURIER_NOT_FOUND', 'Courier account not found');
    }

    if (!courier.isOnline || courier.isBlocked) {
      throw new ApiError(409, 'COURIER_OFFLINE', 'Courier location updates are disabled');
    }

    await prisma.courierLocation.upsert({
      where: { courierId },
      update: {
        latitude: input.latitude,
        longitude: input.longitude,
      },
      create: {
        courierId,
        latitude: input.latitude,
        longitude: input.longitude,
      },
    });

    await orderService.syncCourierLiveLocation(courierId, input.latitude, input.longitude);
    await appendRouteHistoryPoint(courierId, input.latitude, input.longitude);
    broadcastAdminRefresh({
      kind: 'courier_location_updated',
      courierId,
      at: new Date().toISOString(),
    });
    return buildCourierSnapshot(courierId);
  },

  async getMapOverview(
    courierId: string,
    locale: SupportedLocale,
    radiusMeters = DEFAULT_MAP_RADIUS_METERS,
  ) {
    const courier = await prisma.courier.findUnique({
      where: { id: courierId },
      include: {
        location: true,
      },
    });

    if (!courier) {
      throw new ApiError(404, 'COURIER_NOT_FOUND', 'Courier account not found');
    }

    const nearbyShops = courier.location
      ? await catalogService.getNearbyShops(
          {
            latitude: courier.location.latitude,
            longitude: courier.location.longitude,
            radiusMeters,
          },
          locale,
        )
      : [];

    const activeOrder = await getActiveRouteOrder(courierId);
    const activeOrderSnapshot = activeOrder
      ? await orderService.getCourierOrderById(activeOrder.id, courierId)
      : null;
    const routeEntries = ((activeOrder?.routeHistory ?? []) as Array<{ path: unknown }>);
    const routePoints = routeEntries[0] ? parseRoutePoints(routeEntries[0].path) : [];
    const destinationLatitude =
      activeOrderSnapshot?.stage === 'to_client'
        ? activeOrder?.deliveryLatitude ?? null
        : activeOrder?.shop.latitude ?? null;
    const destinationLongitude =
      activeOrderSnapshot?.stage === 'to_client'
        ? activeOrder?.deliveryLongitude ?? null
        : activeOrder?.shop.longitude ?? null;
    const currentLatitude =
      activeOrderSnapshot?.live.courierLatitude ?? courier.location?.latitude ?? null;
    const currentLongitude =
      activeOrderSnapshot?.live.courierLongitude ?? courier.location?.longitude ?? null;
    const distanceMeters =
      currentLatitude !== null &&
      currentLongitude !== null &&
      destinationLatitude !== null &&
      destinationLongitude !== null
        ? calculateDistanceMeters(
            currentLatitude,
            currentLongitude,
            destinationLatitude,
            destinationLongitude,
          )
        : null;

    return {
      backgroundTrackingActive: courier.isOnline && !courier.isBlocked,
      location: courier.location
        ? {
            latitude: courier.location.latitude,
            longitude: courier.location.longitude,
            updatedAt: courier.location.updatedAt.toISOString(),
          }
        : null,
      nearbyShops: nearbyShops.map((shop) => ({
        id: shop.id,
        name: shop.name,
        addressText: shop.addressText,
        categoryName: shop.categoryName,
        latitude: shop.latitude,
        longitude: shop.longitude,
        rating: shop.rating,
        distanceMeters: shop.distanceMeters,
      })),
      activeRoute: activeOrder && activeOrderSnapshot
        ? {
            orderId: activeOrder.id,
            stage: activeOrderSnapshot.stage,
            destinationType: activeOrderSnapshot.stage === 'to_client' ? 'customer' : 'shop',
            shop: activeOrderSnapshot.shop,
            customer: activeOrderSnapshot.customer,
            destination: {
              name:
                activeOrderSnapshot.stage === 'to_client'
                  ? activeOrderSnapshot.customer.name
                  : activeOrderSnapshot.shop.name,
              addressText:
                activeOrderSnapshot.stage === 'to_client'
                  ? activeOrderSnapshot.deliveryAddress.addressText
                  : activeOrderSnapshot.shop.addressText,
              latitude: destinationLatitude,
              longitude: destinationLongitude,
              phone:
                activeOrderSnapshot.stage === 'to_client'
                  ? activeOrderSnapshot.customer.phone
                  : activeOrderSnapshot.shop.phone,
            },
            estimatedArrivalMinutes: activeOrderSnapshot.live.estimatedArrivalMinutes,
            distanceMeters,
            trail: routePoints,
          }
        : null,
    };
  },

  async createTopup(courierId: string, input: CreateTopupInput) {
    const topup = await prisma.balanceTopup.create({
      data: {
        courierId,
        paymentMethod: input.paymentMethod.trim(),
        amount: input.amount ?? 0,
        receiptUrl: input.receiptUrl.trim(),
        status: BalanceTopupStatus.pending,
      },
    });

    broadcastAdminRefresh({
      kind: 'courier_topup_pending',
      courierId,
      topupId: topup.id,
      at: new Date().toISOString(),
    });

    return buildCourierSnapshot(courierId);
  },

  async getDeliveryHistory(courierId: string, range: CourierHistoryRange) {
    const { start, end } = getHistoryRangeDates(range);
    const orders = await prisma.order.findMany({
      where: {
        courierId,
        status: {
          in: ['delivered', 'cancelled'],
        },
        createdAt: {
          gte: start,
          lte: end,
        },
      },
      include: {
        shop: true,
        rating: true,
        courierOrder: true,
        routeHistory: {
          where: {
            courierId,
          },
          take: 1,
          orderBy: {
            updatedAt: 'desc',
          },
        },
        statusHistory: {
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return {
      range,
      deliveries: orders.map((order) => {
        const routePoints = parseRoutePoints(((order.routeHistory[0] as { path?: unknown } | undefined)?.path));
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
        const platformFee = getOrderPlatformFee(order.deliveryPrice);
        const courierShare = getOrderCourierShare(order.deliveryPrice);
        const deliveredAt = getCourierDeliveredAt(order);
        const acceptedAt = getCourierAcceptedAt(order);
        const durationMinutes =
          deliveredAt && acceptedAt
            ? Math.max(1, Math.round((deliveredAt.getTime() - acceptedAt.getTime()) / 60000))
            : null;

        return {
          id: order.id,
          dateTime: deliveredAt.toISOString(),
          shopName: order.shop.name,
          customerAddress: order.deliveryAddress,
          distanceMeters: routeDistanceMeters,
          deliveryPrice: order.deliveryPrice,
          courierShare,
          platformFee,
          status: order.status,
          customerRating: order.rating?.courierRating ?? null,
          durationMinutes,
        };
      }),
    };
  },

  async getStats(courierId: string, range: CourierHistoryRange) {
    await syncCourierMetrics(courierId);
    const { start, end } = getHistoryRangeDates(range);
    const [orders, balance, topups, courier] = await Promise.all([
      prisma.order.findMany({
        where: {
          courierId,
          createdAt: {
            gte: start,
            lte: end,
          },
        },
        include: {
          rating: true,
          courierOrder: true,
          statusHistory: {
            orderBy: {
              createdAt: 'asc',
            },
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      }),
      ensureBalanceRow(courierId),
      prisma.balanceTopup.findMany({
        where: {
          courierId,
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 20,
      }),
      prisma.courier.findUnique({
        where: {
          id: courierId,
        },
      }),
    ]);

    if (!courier) {
      throw new ApiError(404, 'COURIER_NOT_FOUND', 'Courier account not found');
    }

    const deliveredOrders = orders.filter((order) => order.status === 'delivered');
    const totalEarned = deliveredOrders.reduce((sum, order) => sum + order.deliveryPrice, 0);
    const totalPlatformFee = deliveredOrders.reduce(
      (sum, order) => sum + getOrderPlatformFee(order.deliveryPrice),
      0,
    );
    const averageDeliveryMinutes = deliveredOrders.length
      ? Number(
          (
            deliveredOrders
              .map((order) => {
                const acceptedAt = getCourierAcceptedAt(order);
                const deliveredAt = getCourierDeliveredAt(order);
                return Math.max(1, (deliveredAt.getTime() - acceptedAt.getTime()) / 60000);
              })
              .reduce((sum, value) => sum + value, 0) / deliveredOrders.length
          ).toFixed(1),
        )
      : null;

    const dayBuckets = new Map<
      string,
      {
        label: string;
        deliveries: number;
        earned: number;
      }
    >();

    orders.forEach((order) => {
      const label = formatDayLabel(order.createdAt);
      const bucket = dayBuckets.get(label) ?? {
        label,
        deliveries: 0,
        earned: 0,
      };

      if (order.status === 'delivered') {
        bucket.deliveries += 1;
        bucket.earned += order.deliveryPrice;
      }

      dayBuckets.set(label, bucket);
    });

    return {
      range,
      summary: {
        totalDeliveries: deliveredOrders.length,
        totalEarned,
        averageRating: courier.rating,
        averageDeliveryMinutes,
      },
      daily: Array.from(dayBuckets.values()),
      finance: {
        totalEarned,
        totalPlatformFee,
        currentBalance: balance.balance,
        paymentHistory: topups.map((topup) => ({
          id: topup.id,
          amount: topup.amount,
          status: topup.status,
          receiptUrl: topup.receiptUrl,
          createdAt: topup.createdAt.toISOString(),
        })),
      },
    };
  },

  async getBalanceHistory(courierId: string, range: CourierHistoryRange) {
    await syncCourierMetrics(courierId);
    const { start, end } = getHistoryRangeDates(range);
    const [balance, deliveredOrders, topups] = await Promise.all([
      ensureBalanceRow(courierId),
      prisma.order.findMany({
        where: {
          courierId,
          status: 'delivered',
          createdAt: {
            gte: start,
            lte: end,
          },
        },
        include: {
          shop: true,
          courierOrder: true,
          statusHistory: {
            orderBy: {
              createdAt: 'asc',
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      prisma.balanceTopup.findMany({
        where: {
          courierId,
          createdAt: {
            gte: start,
            lte: end,
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
    ]);

    const feeOperations = deliveredOrders.map((order) => ({
      id: `fee-${order.id}`,
      dateTime: getCourierDeliveredAt(order).toISOString(),
      type: 'platform_fee' as const,
      amount: -getOrderPlatformFee(order.deliveryPrice),
      status: 'confirmed',
      title: order.shop.name,
    }));

    const topupOperations = topups.map((topup) => ({
      id: `topup-${topup.id}`,
      dateTime: topup.createdAt.toISOString(),
      type: 'topup' as const,
      amount: topup.amount,
      status: topup.status,
      title: 'Balance top-up',
    }));

    const operations = [...feeOperations, ...topupOperations].sort(
      (left, right) => new Date(right.dateTime).getTime() - new Date(left.dateTime).getTime(),
    );

    return {
      range,
      currentBalance: balance.balance,
      operations,
    };
  },

  async syncMetrics(courierId: string) {
    await syncCourierMetrics(courierId);
  },
};
