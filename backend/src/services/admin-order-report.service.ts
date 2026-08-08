import { Prisma } from '@prisma/client';

import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';
import { calculateDistanceMeters } from '../utils/distance';

type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'finding_courier'
  | 'courier_to_shop'
  | 'courier_to_client'
  | 'delivered'
  | 'cancelled'
  | 'rejected';

type ProblemKind =
  | 'seller_response_timeout'
  | 'preparation_timeout'
  | 'courier_unaccepted'
  | 'delivery_timeout'
  | 'cancelled'
  | 'rejected'
  | 'undelivered';

type ListParams = {
  page: number;
  pageSize: number;
  status?: string;
  shopId?: string;
  courierId?: string;
  problematic?: boolean;
  from?: Date | null;
  to?: Date | null;
};

type DateRangeParams = {
  from?: Date | null;
  to?: Date | null;
};

type ExportParams = DateRangeParams & {
  metrics: string[];
};

type RoutePoint = {
  latitude: number;
  longitude: number;
};

type OrderRecord = Awaited<ReturnType<typeof loadOrders>>[number];

type LimitsSetting = {
  shopResponseMinutes: number;
  productPreparationMinutes: number;
  courierAcceptSeconds: number;
  maxDeliveryMinutes: number;
};

type CommissionSetting = {
  shopCommissionPercent: number;
  courierCommissionPercent: number;
};

type ProblemRecord = {
  kind: ProblemKind;
  severity: 'high' | 'medium';
  actor: string;
  happenedAt: string;
  whatHappened: string;
  resolution: string;
  resolvedAt: string | null;
};

const TERMINAL_STATUSES: OrderStatus[] = ['delivered', 'cancelled', 'rejected'];

const DEFAULT_LIMITS: LimitsSetting = {
  shopResponseMinutes: 3,
  productPreparationMinutes: 20,
  courierAcceptSeconds: 30,
  maxDeliveryMinutes: 50,
};

const DEFAULT_COMMISSIONS: CommissionSetting = {
  shopCommissionPercent: 12,
  courierCommissionPercent: 10,
};

const statusLabels: Record<OrderStatus, string> = {
  pending: 'Kutilmoqda',
  confirmed: 'Tasdiqlandi',
  preparing: 'Tayyorlanmoqda',
  finding_courier: 'Kuryer qidirilmoqda',
  courier_to_shop: 'Dokonga ketmoqda',
  courier_to_client: 'Mijozga ketmoqda',
  delivered: 'Yetkazildi',
  cancelled: 'Bekor qilingan',
  rejected: 'Rad etilgan',
};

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

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const endOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

const formatDayLabel = (date: Date) =>
  date.toLocaleDateString('uz-UZ', {
    day: '2-digit',
    month: 'short',
  });

const minutesBetween = (from: Date, to: Date) =>
  Number(((to.getTime() - from.getTime()) / 60000).toFixed(1));

const getPagination = (page: number, pageSize: number, total: number) => ({
  page,
  pageSize,
  total,
  totalPages: Math.max(1, Math.ceil(total / pageSize)),
});

const getDateBounds = (from?: string, to?: string) => {
  const parsedFrom = from ? new Date(from) : null;
  const parsedTo = to ? new Date(to) : null;

  return {
    from: parsedFrom && !Number.isNaN(parsedFrom.getTime()) ? startOfDay(parsedFrom) : null,
    to: parsedTo && !Number.isNaN(parsedTo.getTime()) ? endOfDay(parsedTo) : null,
  };
};

const buildOrderWhere = (params: DateRangeParams & { status?: string; shopId?: string; courierId?: string }) => ({
  createdAt: {
    ...(params.from ? { gte: params.from } : {}),
    ...(params.to ? { lte: params.to } : {}),
  },
  ...(params.status && params.status !== 'all' ? { status: params.status as OrderStatus } : {}),
  ...(params.shopId ? { shopId: params.shopId } : {}),
  ...(params.courierId ? { courierId: params.courierId } : {}),
});

const loadOrders = (params: DateRangeParams & { status?: string; shopId?: string; courierId?: string }) =>
  prisma.order.findMany({
    where: buildOrderWhere(params),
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
      notifications: {
        orderBy: {
          createdAt: 'asc',
        },
      },
      statusHistory: {
        orderBy: {
          createdAt: 'asc',
        },
      },
      rating: true,
      courierOrder: {
        include: {
          courier: true,
        },
      },
      routeHistory: {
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

const loadOrderById = (orderId: string) =>
  prisma.order.findUnique({
    where: { id: orderId },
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
      notifications: {
        orderBy: {
          createdAt: 'asc',
        },
      },
      statusHistory: {
        orderBy: {
          createdAt: 'asc',
        },
      },
      rating: true,
      courierOrder: {
        include: {
          courier: true,
        },
      },
      routeHistory: {
        orderBy: {
          updatedAt: 'desc',
        },
        take: 1,
      },
    },
  });

const getStatusTime = (order: OrderRecord, status: OrderStatus) =>
  order.statusHistory.find((entry) => entry.status === status)?.createdAt ?? null;

const getTerminalTime = (order: OrderRecord) =>
  order.courierOrder?.deliveredAt ??
  [...order.statusHistory]
    .reverse()
    .find((entry) => TERMINAL_STATUSES.includes(entry.status as OrderStatus))?.createdAt ??
  null;

const getCompletionMinutes = (order: OrderRecord) => {
  const terminalTime = getTerminalTime(order);
  return terminalTime ? minutesBetween(order.createdAt, terminalTime) : null;
};

const getRoutePoints = (order: OrderRecord) => {
  const points = parseRoutePoints(order.routeHistory[0]?.path);

  if (points.length) {
    return points;
  }

  const fallback: RoutePoint[] = [
    {
      latitude: order.shop.latitude,
      longitude: order.shop.longitude,
    },
  ];

  if (order.deliveryLatitude !== null && order.deliveryLongitude !== null) {
    fallback.push({
      latitude: order.deliveryLatitude,
      longitude: order.deliveryLongitude,
    });
  }

  return fallback;
};

const getRouteDistanceMeters = (points: RoutePoint[]) => {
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

const getJsonSetting = async <T extends Prisma.JsonValue>(key: string, fallback: T) => {
  const record = await prisma.adminSetting.findUnique({
    where: { key },
    select: {
      value: true,
    },
  });

  return (record?.value as T | undefined) ?? fallback;
};

const getActorName = (order: OrderRecord, mode: 'shop' | 'courier' | 'system') => {
  if (mode === 'shop') {
    return `${order.shop.name} • ${order.shop.owner.firstName} ${order.shop.owner.lastName}`.trim();
  }

  if (mode === 'courier') {
    return order.courierId ? order.courierId : 'Kuryer tayinlanmagan';
  }

  return 'Tizim';
};

const analyzeProblems = (order: OrderRecord, limits: LimitsSetting): ProblemRecord[] => {
  const now = new Date();
  const issues: ProblemRecord[] = [];
  const sellerResolvedAt = getStatusTime(order, 'confirmed') ?? getStatusTime(order, 'rejected') ?? now;
  const sellerResponseMinutes = minutesBetween(order.createdAt, sellerResolvedAt);

  if (sellerResponseMinutes > limits.shopResponseMinutes) {
    issues.push({
      kind: 'seller_response_timeout',
      severity: 'high',
      actor: getActorName(order, 'shop'),
      happenedAt: new Date(order.createdAt.getTime() + limits.shopResponseMinutes * 60_000).toISOString(),
      whatHappened: `Dokonchi ${limits.shopResponseMinutes} daqiqada javob bermadi`,
      resolution:
        order.status === 'confirmed' || order.status === 'preparing' || order.status === 'finding_courier' || order.status === 'courier_to_shop' || order.status === 'courier_to_client' || order.status === 'delivered'
          ? 'Keyinchalik qabul qilindi'
          : order.status === 'rejected'
            ? 'Buyurtma rad etildi'
            : order.status === 'cancelled'
              ? 'Buyurtma bekor qilindi'
              : 'Hali ochiq holat',
      resolvedAt:
        getStatusTime(order, 'confirmed')?.toISOString() ??
        getStatusTime(order, 'rejected')?.toISOString() ??
        getStatusTime(order, 'cancelled')?.toISOString() ??
        null,
    });
  }

  const prepStart = getStatusTime(order, 'confirmed') ?? getStatusTime(order, 'preparing');
  const prepEnd =
    getStatusTime(order, 'finding_courier') ??
    getStatusTime(order, 'courier_to_shop') ??
    getStatusTime(order, 'courier_to_client') ??
    getStatusTime(order, 'delivered') ??
    now;
  if (prepStart && prepEnd && minutesBetween(prepStart, prepEnd) > limits.productPreparationMinutes) {
    issues.push({
      kind: 'preparation_timeout',
      severity: 'medium',
      actor: getActorName(order, 'shop'),
      happenedAt: new Date(prepStart.getTime() + limits.productPreparationMinutes * 60_000).toISOString(),
      whatHappened: `Mahsulot tayyorlash vaqti ${limits.productPreparationMinutes} daqiqadan oshdi`,
      resolution:
        order.status === 'delivered'
          ? 'Buyurtma baribir yetkazildi'
          : order.status === 'cancelled' || order.status === 'rejected'
            ? 'Buyurtma yopildi'
            : 'Jarayon davom etmoqda',
      resolvedAt:
        getStatusTime(order, 'finding_courier')?.toISOString() ??
        getTerminalTime(order)?.toISOString() ??
        null,
    });
  }

  const findingCourierStart = getStatusTime(order, 'finding_courier');
  const courierAcceptedAt = order.courierOrder?.acceptedAt ?? getStatusTime(order, 'courier_to_shop') ?? now;
  if (
    findingCourierStart &&
    ((courierAcceptedAt.getTime() - findingCourierStart.getTime()) / 1000 > limits.courierAcceptSeconds ||
      order.status === 'rejected')
  ) {
    issues.push({
      kind: 'courier_unaccepted',
      severity: 'high',
      actor: getActorName(order, 'system'),
      happenedAt: new Date(findingCourierStart.getTime() + limits.courierAcceptSeconds * 1000).toISOString(),
      whatHappened: `Kuryer ${limits.courierAcceptSeconds} soniyada topilmadi yoki qabul qilinmadi`,
      resolution:
        order.courierId
          ? 'Keyinchalik kuryer biriktirildi'
          : order.status === 'cancelled' || order.status === 'rejected'
            ? 'Buyurtma yopildi'
            : 'Qidiruv davom etmoqda',
      resolvedAt: order.courierOrder?.acceptedAt?.toISOString() ?? getTerminalTime(order)?.toISOString() ?? null,
    });
  }

  const completedInMinutes = getCompletionMinutes(order);
  if (completedInMinutes !== null && completedInMinutes > limits.maxDeliveryMinutes) {
    issues.push({
      kind: 'delivery_timeout',
      severity: 'high',
      actor: order.courierId ? getActorName(order, 'courier') : getActorName(order, 'system'),
      happenedAt: new Date(order.createdAt.getTime() + limits.maxDeliveryMinutes * 60_000).toISOString(),
      whatHappened: `Buyurtma ${limits.maxDeliveryMinutes} daqiqalik limitdan oshib yakunlandi`,
      resolution:
        order.status === 'delivered'
          ? 'Kechikib bo‘lsa ham yetkazildi'
          : order.status === 'cancelled' || order.status === 'rejected'
            ? 'Buyurtma yakunlanmadi'
            : 'Jarayon davom etmoqda',
      resolvedAt: getTerminalTime(order)?.toISOString() ?? null,
    });
  }

  if (order.status === 'cancelled') {
    const message =
      [...order.notifications].reverse().find((entry) => entry.type.includes('cancel'))?.message ??
      'Buyurtma bekor qilindi';
    issues.push({
      kind: 'cancelled',
      severity: 'high',
      actor: getActorName(order, order.courierId ? 'courier' : 'shop'),
      happenedAt: getTerminalTime(order)?.toISOString() ?? order.createdAt.toISOString(),
      whatHappened: message,
      resolution: 'Buyurtma bekor holatida yopildi',
      resolvedAt: getTerminalTime(order)?.toISOString() ?? null,
    });
  }

  if (order.status === 'rejected') {
    const rejection = [...order.notifications].reverse().find((entry) => entry.type === 'rejected');
    issues.push({
      kind: 'rejected',
      severity: 'high',
      actor: getActorName(order, 'shop'),
      happenedAt: rejection?.createdAt.toISOString() ?? order.createdAt.toISOString(),
      whatHappened: rejection?.message ?? 'Dokonchi buyurtmani rad etdi',
      resolution: 'Buyurtma rad etilgan holatda yopildi',
      resolvedAt: getTerminalTime(order)?.toISOString() ?? null,
    });
  }

  if (order.courierId && order.status !== 'delivered' && (order.status === 'cancelled' || order.status === 'rejected')) {
    issues.push({
      kind: 'undelivered',
      severity: 'medium',
      actor: getActorName(order, 'courier'),
      happenedAt: getTerminalTime(order)?.toISOString() ?? order.createdAt.toISOString(),
      whatHappened: 'Kuryer biriktirilgan buyurtma yetkazilmasdan yopildi',
      resolution: 'Arxivga o‘tkazildi',
      resolvedAt: getTerminalTime(order)?.toISOString() ?? null,
    });
  }

  return issues;
};

const getPlatformCommission = (order: OrderRecord, commission: CommissionSetting) => {
  const shopCommission = Math.round((order.totalPrice * commission.shopCommissionPercent) / 100);
  const courierCommission = Math.round((order.deliveryPrice * commission.courierCommissionPercent) / 100);
  return {
    shopCommission,
    courierCommission,
    totalCommission: shopCommission + courierCommission,
  };
};

const mapOrderListItem = (order: OrderRecord, limits: LimitsSetting, commissions: CommissionSetting) => {
  const problems = analyzeProblems(order, limits);
  const commission = getPlatformCommission(order, commissions);

  return {
    id: order.id,
    createdAt: order.createdAt.toISOString(),
    customerName: `${order.user.firstName} ${order.user.lastName}`.trim(),
    shopName: order.shop.name,
    courierName: order.courierOrder?.courier
      ? `${order.courierOrder.courier.firstName} ${order.courierOrder.courier.lastName}`.trim()
      : 'Tayinlanmagan',
    itemsPreview: order.items
      .slice(0, 3)
      .map((item) => `${item.product.name} x${item.quantity}`)
      .join(', '),
    totalPrice: order.totalPrice,
    deliveryPrice: order.deliveryPrice,
    platformCommission: commission.totalCommission,
    shopCommission: commission.shopCommission,
    courierCommission: commission.courierCommission,
    status: order.status,
    completedInMinutes: getCompletionMinutes(order),
    isProblematic: problems.length > 0,
  };
};

const buildTimeline = (order: OrderRecord) =>
  order.statusHistory.map((entry, index) => ({
    id: entry.id,
    status: entry.status,
    label: statusLabels[entry.status as OrderStatus] ?? entry.status,
    createdAt: entry.createdAt.toISOString(),
    durationFromPreviousMinutes:
      index === 0 ? 0 : minutesBetween(order.statusHistory[index - 1].createdAt, entry.createdAt),
  }));

const buildAreaLabel = (latitude: number, longitude: number) =>
  `${latitude.toFixed(2)}, ${longitude.toFixed(2)} sektori`;

const buildGeography = (orders: OrderRecord[]) => {
  const map = new Map<
    string,
    {
      label: string;
      latitude: number;
      longitude: number;
      ordersCount: number;
      turnover: number;
    }
  >();

  for (const order of orders) {
    if (order.deliveryLatitude === null || order.deliveryLongitude === null) {
      continue;
    }

    const key = `${order.deliveryLatitude.toFixed(2)}:${order.deliveryLongitude.toFixed(2)}`;
    const existing = map.get(key);
    if (existing) {
      existing.ordersCount += 1;
      existing.turnover += order.totalPrice;
      continue;
    }

    map.set(key, {
      label: buildAreaLabel(order.deliveryLatitude, order.deliveryLongitude),
      latitude: order.deliveryLatitude,
      longitude: order.deliveryLongitude,
      ordersCount: 1,
      turnover: order.totalPrice,
    });
  }

  const points = [...map.values()];

  return {
    points: points.map((point) => ({
      latitude: point.latitude,
      longitude: point.longitude,
      weight: point.ordersCount,
      label: point.label,
      ordersCount: point.ordersCount,
      turnover: point.turnover,
    })),
    topAreas: [...points]
      .sort((left, right) => right.ordersCount - left.ordersCount)
      .slice(0, 8)
      .map((point) => ({
        label: point.label,
        ordersCount: point.ordersCount,
        turnover: point.turnover,
      })),
  };
};

const buildSummaryChart = (orders: OrderRecord[], commissions: CommissionSetting) => {
  const buckets = new Map<
    string,
    {
      label: string;
      orders: number;
      successful: number;
      cancelled: number;
      turnover: number;
      platformRevenue: number;
    }
  >();

  for (const order of [...orders].sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime())) {
    const key = startOfDay(order.createdAt).toISOString();
    if (!buckets.has(key)) {
      buckets.set(key, {
        label: formatDayLabel(order.createdAt),
        orders: 0,
        successful: 0,
        cancelled: 0,
        turnover: 0,
        platformRevenue: 0,
      });
    }

    const bucket = buckets.get(key)!;
    const commission = getPlatformCommission(order, commissions);
    bucket.orders += 1;
    bucket.turnover += order.totalPrice;
    bucket.platformRevenue += commission.totalCommission;
    if (order.status === 'delivered') {
      bucket.successful += 1;
    }
    if (order.status === 'cancelled' || order.status === 'rejected') {
      bucket.cancelled += 1;
    }
  }

  return [...buckets.values()];
};

export const adminOrderReportService = {
  getDateBounds,

  async listOrders(params: ListParams) {
    const [limits, commissions, orders, shops, couriers] = await Promise.all([
      getJsonSetting('limits', DEFAULT_LIMITS),
      getJsonSetting('commissions', DEFAULT_COMMISSIONS),
      loadOrders(params),
      prisma.shop.findMany({
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.courier.findMany({
        select: { id: true, firstName: true, lastName: true },
        orderBy: { firstName: 'asc' },
      }),
    ]);

    const mapped = orders.map((order) => mapOrderListItem(order, limits, commissions));
    const filtered = params.problematic ? mapped.filter((order) => order.isProblematic) : mapped;
    const total = filtered.length;
    const start = (params.page - 1) * params.pageSize;

    return {
      items: filtered.slice(start, start + params.pageSize),
      pagination: getPagination(params.page, params.pageSize, total),
      filters: {
        shops,
        couriers: couriers.map((courier) => ({
          id: courier.id,
          name: `${courier.firstName} ${courier.lastName}`.trim(),
        })),
      },
    };
  },

  async getOrderDetail(orderId: string) {
    const [limits, commissions] = await Promise.all([
      getJsonSetting('limits', DEFAULT_LIMITS),
      getJsonSetting('commissions', DEFAULT_COMMISSIONS),
    ]);

    const order = await loadOrderById(orderId);

    if (!order) {
      throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }

    const problems = analyzeProblems(order, limits);
    const routePoints = getRoutePoints(order);
    const commission = getPlatformCommission(order, commissions);

    const courier = order.courierId
      ? await prisma.courier.findUnique({
          where: { id: order.courierId },
          include: {
            location: true,
          },
        })
      : null;

    return {
      id: order.id,
      createdAt: order.createdAt.toISOString(),
      status: order.status,
      statusLabel: statusLabels[order.status as OrderStatus] ?? order.status,
      totalPrice: order.totalPrice,
      deliveryPrice: order.deliveryPrice,
      platformCommission: commission,
      completedInMinutes: getCompletionMinutes(order),
      isProblematic: problems.length > 0,
      customer: {
        id: order.user.id,
        fullName: `${order.user.firstName} ${order.user.lastName}`.trim(),
        phone: order.user.phone,
        addressText: order.deliveryAddress,
        latitude: order.deliveryLatitude,
        longitude: order.deliveryLongitude,
      },
      shop: {
        id: order.shop.id,
        name: order.shop.name,
        ownerName: `${order.shop.owner.firstName} ${order.shop.owner.lastName}`.trim(),
        phone: order.shop.owner.phone,
        category: order.shop.category.nameUz,
        addressText: order.shop.addressText,
        latitude: order.shop.latitude,
        longitude: order.shop.longitude,
      },
      courier: courier
        ? {
            id: courier.id,
            fullName: `${courier.firstName} ${courier.lastName}`.trim(),
            phone: courier.phone,
            rating: courier.rating,
            acceptedAt: order.courierOrder?.acceptedAt?.toISOString() ?? null,
            deliveredAt: order.courierOrder?.deliveredAt?.toISOString() ?? null,
            currentLocation: courier.location
              ? {
                  latitude: courier.location.latitude,
                  longitude: courier.location.longitude,
                  updatedAt: courier.location.updatedAt.toISOString(),
                }
              : null,
          }
        : null,
      items: order.items.map((item) => ({
        id: item.id,
        productName: item.product.name,
        quantity: item.quantity,
        price: item.price,
        total: item.price * item.quantity,
      })),
      route: {
        points: routePoints,
        distanceMeters: getRouteDistanceMeters(routePoints),
      },
      timeline: buildTimeline(order),
      notificationResponses: order.notifications.map((notification) => ({
        id: notification.id,
        type: notification.type,
        message: notification.message,
        response: notification.response,
        createdAt: notification.createdAt.toISOString(),
      })),
      rating: order.rating
        ? {
            shopRating: order.rating.shopRating,
            shopComment: order.rating.shopComment,
            courierRating: order.rating.courierRating,
            courierComment: order.rating.courierComment,
          }
        : null,
      issues: problems,
    };
  },

  async getAlertsHistory(params: ListParams) {
    const limits = await getJsonSetting('limits', DEFAULT_LIMITS);
    const orders = await loadOrders(params);

    const items = orders.flatMap((order) =>
      analyzeProblems(order, limits).map((problem, index) => ({
        id: `${order.id}-${problem.kind}-${index}`,
        orderId: order.id,
        type: problem.kind,
        severity: problem.severity,
        who: problem.actor,
        happenedAt: problem.happenedAt,
        whatHappened: problem.whatHappened,
        resolution: problem.resolution,
        resolvedAt: problem.resolvedAt,
        shopName: order.shop.name,
        courierName: order.courierOrder?.courier
          ? `${order.courierOrder.courier.firstName} ${order.courierOrder.courier.lastName}`.trim()
          : 'Tayinlanmagan',
        customerName: `${order.user.firstName} ${order.user.lastName}`.trim(),
        status: order.status,
      })),
    );

    const total = items.length;
    const start = (params.page - 1) * params.pageSize;

    return {
      items: items.slice(start, start + params.pageSize),
      pagination: getPagination(params.page, params.pageSize, total),
    };
  },

  async getSummaryReport(params: DateRangeParams) {
    const [commissions, limits, orders] = await Promise.all([
      getJsonSetting('commissions', DEFAULT_COMMISSIONS),
      getJsonSetting('limits', DEFAULT_LIMITS),
      loadOrders(params),
    ]);

    const successfulOrders = orders.filter((order) => order.status === 'delivered');
    const cancelledOrders = orders.filter((order) => ['cancelled', 'rejected'].includes(order.status));
    const totalTurnover = successfulOrders.reduce((sum, order) => sum + order.totalPrice, 0);
    const platformRevenue = successfulOrders.reduce(
      (sum, order) => sum + getPlatformCommission(order, commissions).totalCommission,
      0,
    );
    const completedDurations = successfulOrders
      .map((order) => getCompletionMinutes(order))
      .filter((value): value is number => value !== null);

    return {
      summary: {
        totalOrders: orders.length,
        successfulOrders: successfulOrders.length,
        cancelledOrders: cancelledOrders.length,
        successRate: orders.length ? Number(((successfulOrders.length / orders.length) * 100).toFixed(1)) : 0,
        cancelledRate: orders.length ? Number(((cancelledOrders.length / orders.length) * 100).toFixed(1)) : 0,
        totalTurnover,
        platformRevenue,
        averageDeliveryMinutes: completedDurations.length
          ? Number((completedDurations.reduce((sum, value) => sum + value, 0) / completedDurations.length).toFixed(1))
          : 0,
        problematicOrders: orders.filter((order) => analyzeProblems(order, limits).length > 0).length,
      },
      chart: buildSummaryChart(orders, commissions),
      geography: buildGeography(orders),
    };
  },

  async getShopReports(params: DateRangeParams) {
    const orders = await loadOrders(params);
    const grouped = new Map<
      string,
      {
        id: string;
        shopName: string;
        ownerName: string;
        rating: number;
        ordersCount: number;
        deliveredOrders: number;
        cancelledOrders: number;
        turnover: number;
      }
    >();

    for (const order of orders) {
      const current = grouped.get(order.shop.id) ?? {
        id: order.shop.id,
        shopName: order.shop.name,
        ownerName: `${order.shop.owner.firstName} ${order.shop.owner.lastName}`.trim(),
        rating: order.shop.rating,
        ordersCount: 0,
        deliveredOrders: 0,
        cancelledOrders: 0,
        turnover: 0,
      };

      current.ordersCount += 1;
      current.turnover += order.totalPrice;
      if (order.status === 'delivered') {
        current.deliveredOrders += 1;
      }
      if (order.status === 'cancelled' || order.status === 'rejected') {
        current.cancelledOrders += 1;
      }

      grouped.set(order.shop.id, current);
    }

    const rows = [...grouped.values()];

    return {
      best: [...rows]
        .sort((left, right) => right.deliveredOrders - left.deliveredOrders || right.rating - left.rating)
        .slice(0, 10),
      problematic: [...rows]
        .sort(
          (left, right) =>
            right.cancelledOrders - left.cancelledOrders ||
            right.cancelledOrders / Math.max(1, right.ordersCount) -
              left.cancelledOrders / Math.max(1, left.ordersCount),
        )
        .slice(0, 10),
    };
  },

  async getCourierReports(params: DateRangeParams) {
    const orders = await loadOrders(params);
    const courierIds = [...new Set(orders.map((order) => order.courierId).filter(Boolean))] as string[];
    const couriers = await prisma.courier.findMany({
      where: {
        id: {
          in: courierIds,
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        rating: true,
      },
    });
    const courierMap = new Map(
      couriers.map((courier) => [
        courier.id,
        {
          fullName: `${courier.firstName} ${courier.lastName}`.trim(),
          rating: courier.rating,
        },
      ]),
    );
    const grouped = new Map<
      string,
      {
        id: string;
        fullName: string;
        deliveriesCount: number;
        assignedOrders: number;
        completedDurations: number[];
        delayWarnings: number;
        cancelledOrUndelivered: number;
        rating: number;
        earned: number;
      }
    >();

    for (const order of orders) {
      if (!order.courierId) {
        continue;
      }

      const current = grouped.get(order.courierId) ?? {
        id: order.courierId,
        fullName: courierMap.get(order.courierId)?.fullName ?? order.courierId,
        deliveriesCount: 0,
        assignedOrders: 0,
        completedDurations: [],
        delayWarnings: 0,
        cancelledOrUndelivered: 0,
        rating: courierMap.get(order.courierId)?.rating ?? 0,
        earned: 0,
      };

      current.assignedOrders += 1;
      current.delayWarnings += order.notifications.filter((entry) => entry.type === 'courier_delay').length;
      if (order.status === 'delivered') {
        current.deliveriesCount += 1;
        current.earned += order.deliveryPrice;
        const duration = getCompletionMinutes(order);
        if (duration !== null) {
          current.completedDurations.push(duration);
        }
      }
      if (order.status === 'cancelled' || order.status === 'rejected') {
        current.cancelledOrUndelivered += 1;
      }

      grouped.set(order.courierId, current);
    }

    const rows = [...grouped.values()].map((row) => ({
      ...row,
      averageDeliveryMinutes: row.completedDurations.length
        ? Number(
            (
              row.completedDurations.reduce((sum, value) => sum + value, 0) /
              row.completedDurations.length
            ).toFixed(1),
          )
        : 0,
    }));

    return {
      best: [...rows]
        .sort(
          (left, right) =>
            right.deliveriesCount - left.deliveriesCount || right.rating - left.rating,
        )
        .slice(0, 10),
      problematic: [...rows]
        .sort(
          (left, right) =>
            right.cancelledOrUndelivered - left.cancelledOrUndelivered ||
            right.delayWarnings - left.delayWarnings,
        )
        .slice(0, 10),
    };
  },

  async getExportPayload(params: ExportParams) {
    const include = new Set(params.metrics.length ? params.metrics : ['summary', 'orders', 'shops', 'couriers', 'alerts']);
    const payload: Record<string, unknown[]> = {};

    if (include.has('summary')) {
      const summary = await this.getSummaryReport(params);
      payload.summary = [
        {
          totalOrders: summary.summary.totalOrders,
          successfulOrders: summary.summary.successfulOrders,
          cancelledOrders: summary.summary.cancelledOrders,
          totalTurnover: summary.summary.totalTurnover,
          platformRevenue: summary.summary.platformRevenue,
          averageDeliveryMinutes: summary.summary.averageDeliveryMinutes,
        },
      ];
    }

    if (include.has('orders')) {
      const orders = await this.listOrders({
        page: 1,
        pageSize: 5000,
        from: params.from,
        to: params.to,
      });
      payload.orders = orders.items;
    }

    if (include.has('shops')) {
      const shops = await this.getShopReports(params);
      payload.bestShops = shops.best;
      payload.problematicShops = shops.problematic;
    }

    if (include.has('couriers')) {
      const couriers = await this.getCourierReports(params);
      payload.bestCouriers = couriers.best;
      payload.problematicCouriers = couriers.problematic;
    }

    if (include.has('alerts')) {
      const alerts = await this.getAlertsHistory({
        page: 1,
        pageSize: 5000,
        from: params.from,
        to: params.to,
      });
      payload.alerts = alerts.items;
    }

    return {
      generatedAt: new Date().toISOString(),
      sheets: payload,
    };
  },
};
