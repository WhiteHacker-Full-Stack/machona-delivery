import { BalanceTopupStatus } from '@prisma/client';

import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';
import { calculateDistanceMeters } from '../utils/distance';
import {
  broadcastAdminRefresh,
  broadcastCourierUpdate,
  broadcastOrderUpdate,
  broadcastShopUpdate,
} from './realtime.service';

type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'preparing'
  | 'finding_courier'
  | 'courier_to_shop'
  | 'courier_to_client'
  | 'delivered'
  | 'cancelled';

type DeliveryAddressInput = {
  label?: string;
  addressText: string;
  latitude: number;
  longitude: number;
};

type CreateOrderInput = {
  shopId: string;
  deliveryPrice: number;
  deliveryAddress: DeliveryAddressInput;
  items: Array<{
    productId: string;
    quantity: number;
  }>;
};

type SubmitRatingInput = {
  shopRating?: number;
  shopComment?: string;
  courierRating?: number;
  courierComment?: string;
};

type SellerHistoryRange = 'today' | 'week' | 'month';
type SellerDelayResponse = '5_minutes' | '10_minutes' | 'other';
type CourierDelayResponse = 'traffic' | '5_minutes' | 'other';
type CourierStage = 'to_shop' | 'pickup' | 'to_client' | 'delivered';

type CourierProfile = {
  id: string;
  name: string;
  rating: number;
  phone: string;
};

type OrderLiveState = {
  status: OrderStatus;
  estimatedWaitMinutes: number | null;
  estimatedArrivalMinutes: number | null;
  preparationProgress: number | null;
  courier: CourierProfile | null;
  courierLatitude: number | null;
  courierLongitude: number | null;
  rejectionMessage: string | null;
  shopLatitude: number | null;
  shopLongitude: number | null;
  clientLatitude: number | null;
  clientLongitude: number | null;
  responseDeadlineAt: string | null;
  preparationDeadlineAt: string | null;
};

type OrderRecord = Awaited<ReturnType<typeof getOrderRecord>>;
type OrderRecordValue = NonNullable<OrderRecord>;

const ORDER_RESPONSE_LIMIT_SECONDS = 90;
const DEFAULT_PREPARATION_MINUTES = 10;
const WARNING_THRESHOLD_SECONDS = 30;
const COURIER_RESPONSE_LIMIT_SECONDS = 30;
const COURIER_SHARE_RATE = 0.9;

const demoCourierDirectory: CourierProfile[] = [
  {
    id: 'courier-01',
    name: 'Jasur Tursunov',
    rating: 4.9,
    phone: '+998901112233',
  },
  {
    id: 'courier-02',
    name: 'Azizbek Rahimov',
    rating: 4.8,
    phone: '+998907778899',
  },
  {
    id: 'courier-03',
    name: 'Dilshod Karimov',
    rating: 4.7,
    phone: '+998935556677',
  },
];

const liveStates = new Map<string, OrderLiveState>();
const orderTimers = new Map<string, ReturnType<typeof setTimeout>[]>();
const courierOfferSkips = new Map<string, Set<string>>();
const courierOfferDeadlines = new Map<string, string>();

const getDemoCourierById = (courierId: string | null) =>
  courierId
    ? demoCourierDirectory.find((courier) => courier.id === courierId) ?? null
    : null;

const mapPersistedCourier = (courier: {
  id: string;
  firstName: string;
  lastName: string;
  rating: number;
  phone: string;
}) => ({
  id: courier.id,
  name: `${courier.firstName} ${courier.lastName}`.trim(),
  rating: courier.rating,
  phone: courier.phone,
});

const registerTimer = (orderId: string, timer: ReturnType<typeof setTimeout>) => {
  const existingTimers = orderTimers.get(orderId) ?? [];
  existingTimers.push(timer);
  orderTimers.set(orderId, existingTimers);
};

const clearOrderTimers = (orderId: string) => {
  const timers = orderTimers.get(orderId) ?? [];
  timers.forEach((timer) => clearTimeout(timer));
  orderTimers.delete(orderId);
};

const getDeterministicIndex = (seed: string, size: number) =>
  seed.split('').reduce((sum, character) => sum + character.charCodeAt(0), 0) % size;

const resolveCourierProfile = async (
  courierId: string | null,
  fallback?: CourierProfile | null,
) => {
  if (fallback) {
    return fallback;
  }

  const demoCourier = getDemoCourierById(courierId);
  if (demoCourier) {
    return demoCourier;
  }

  if (!courierId) {
    return null;
  }

  const courier = await prisma.courier.findUnique({
    where: { id: courierId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      rating: true,
      phone: true,
    },
  });

  return courier ? mapPersistedCourier(courier) : null;
};

const loadCourierProfilesMap = async (courierIds: string[]) => {
  const uniqueIds = [...new Set(courierIds.filter(Boolean))];
  const demoMap = new Map(
    uniqueIds
      .map((courierId) => {
        const demoCourier = getDemoCourierById(courierId);
        return demoCourier ? [courierId, demoCourier] : null;
      })
      .filter((entry): entry is [string, CourierProfile] => Boolean(entry)),
  );

  const databaseIds = uniqueIds.filter((courierId) => !demoMap.has(courierId));
  if (!databaseIds.length) {
    return demoMap;
  }

  const couriers = await prisma.courier.findMany({
    where: {
      id: {
        in: databaseIds,
      },
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      rating: true,
      phone: true,
    },
  });

  couriers.forEach((courier) => {
    demoMap.set(courier.id, mapPersistedCourier(courier));
  });

  return demoMap;
};

const pickCourierAssignment = async (orderId: string) => {
  const availableCouriers = await prisma.courier.findMany({
    where: {
      isOnline: true,
      isBlocked: false,
    },
    include: {
      location: true,
    },
    orderBy: {
      createdAt: 'asc',
    },
  });

  if (availableCouriers.length) {
    const courier = availableCouriers[getDeterministicIndex(orderId, availableCouriers.length)];
    return {
      courier: mapPersistedCourier(courier),
      startLatitude: courier.location?.latitude ?? null,
      startLongitude: courier.location?.longitude ?? null,
    };
  }

  const courier = demoCourierDirectory[getDeterministicIndex(orderId, demoCourierDirectory.length)];
  return {
    courier,
    startLatitude: null,
    startLongitude: null,
  };
};

const getOrCreateCourierOfferDeadline = (orderId: string) => {
  const existing = courierOfferDeadlines.get(orderId);

  if (existing && new Date(existing).getTime() > Date.now()) {
    return existing;
  }

  const nextDeadline = withSeconds(new Date(), COURIER_RESPONSE_LIMIT_SECONDS);
  courierOfferDeadlines.set(orderId, nextDeadline);
  return nextDeadline;
};

const resetCourierOfferState = (orderId: string) => {
  courierOfferSkips.delete(orderId);
  courierOfferDeadlines.delete(orderId);
};

const markCourierOfferSkipped = (orderId: string, courierId: string) => {
  if (!courierOfferSkips.has(orderId)) {
    courierOfferSkips.set(orderId, new Set());
  }

  courierOfferSkips.get(orderId)?.add(courierId);
};

const hasCourierSkippedOffer = (orderId: string, courierId: string) =>
  courierOfferSkips.get(orderId)?.has(courierId) ?? false;

const scheduleCourierOfferRoundTimer = (orderId: string) => {
  clearOrderTimers(orderId);

  const timer = setTimeout(() => {
    void refreshCourierOfferRound(orderId);
  }, COURIER_RESPONSE_LIMIT_SECONDS * 1000);

  registerTimer(orderId, timer);
};

const getOfferEligibleCourierIds = async () => {
  const [couriers, busyOrders] = await Promise.all([
    prisma.courier.findMany({
      where: {
        isOnline: true,
        isBlocked: false,
      },
      select: {
        id: true,
      },
    }),
    prisma.order.findMany({
      where: {
        courierId: {
          not: null,
        },
        status: {
          in: ['courier_to_shop', 'courier_to_client'] as OrderStatus[],
        },
      },
      select: {
        courierId: true,
      },
    }),
  ]);

  const busyCourierIds = new Set(
    busyOrders
      .map((order) => order.courierId)
      .filter((courierId): courierId is string => Boolean(courierId)),
  );

  return couriers
    .map((courier) => courier.id)
    .filter((courierId) => !busyCourierIds.has(courierId));
};

const beginCourierOfferRound = async (orderId: string, options?: { resetSkips?: boolean }) => {
  if (options?.resetSkips !== false) {
    courierOfferSkips.delete(orderId);
  }

  courierOfferDeadlines.set(orderId, withSeconds(new Date(), COURIER_RESPONSE_LIMIT_SECONDS));
  scheduleCourierOfferRoundTimer(orderId);
  await emitCourierOffer(orderId);
};

const refreshCourierOfferRound = async (orderId: string) => {
  const order = await getOrderRecord(orderId);

  if (!order || order.status !== 'finding_courier' || order.courierId) {
    resetCourierOfferState(orderId);
    clearOrderTimers(orderId);
    return;
  }

  await beginCourierOfferRound(orderId);
};

const restartCourierOfferRoundIfExhausted = async (orderId: string) => {
  const eligibleCourierIds = await getOfferEligibleCourierIds();

  if (!eligibleCourierIds.length) {
    return false;
  }

  const skippedCouriers = courierOfferSkips.get(orderId) ?? new Set<string>();
  const allEligibleCouriersSkipped = eligibleCourierIds.every((courierId) =>
    skippedCouriers.has(courierId),
  );

  if (!allEligibleCouriersSkipped) {
    return false;
  }

  await beginCourierOfferRound(orderId);
  return true;
};

const syncPersistedCourierMetrics = async (courierId: string | null) => {
  if (!courierId || getDemoCourierById(courierId)) {
    return;
  }

  try {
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
    const platformFeeDue = Math.round(totalEarned * (1 - COURIER_SHARE_RATE));
    const confirmedTopups = topups.reduce((sum, topup) => sum + topup.amount, 0);
    const balance = confirmedTopups - platformFeeDue;
    const isBlocked = balance <= -200_000;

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
          balance,
        },
        create: {
          courierId,
          totalEarned,
          balance,
        },
      }),
    ]);
  } catch {
    return;
  }
};

const interpolatePoints = (
  startLatitude: number,
  startLongitude: number,
  endLatitude: number,
  endLongitude: number,
  steps: number,
) =>
  Array.from({ length: steps }, (_, index) => ({
    latitude: startLatitude + ((endLatitude - startLatitude) / steps) * (index + 1),
    longitude: startLongitude + ((endLongitude - startLongitude) / steps) * (index + 1),
  }));

const withSeconds = (date: Date, seconds: number) =>
  new Date(date.getTime() + seconds * 1000).toISOString();

const withMinutes = (date: Date, minutes: number) =>
  new Date(date.getTime() + minutes * 60 * 1000).toISOString();

const getOrderRecord = (orderId: string) =>
  prisma.order.findUnique({
    where: { id: orderId },
    include: {
      user: true,
      shop: {
        include: {
          owner: true,
        },
      },
      items: {
        include: {
          product: true,
        },
      },
      statusHistory: {
        orderBy: { createdAt: 'asc' },
      },
      notifications: {
        orderBy: { createdAt: 'desc' },
      },
      courierOrder: true,
      rating: true,
    },
  });

const getPendingResponseDeadline = (order: OrderRecordValue) =>
  withSeconds(order.createdAt, ORDER_RESPONSE_LIMIT_SECONDS);

const getPreparationMinutesFromResponse = (response: string | null | undefined) => {
  if (response === '5_minutes') {
    return 5;
  }

  if (response === '10_minutes') {
    return 10;
  }

  return null;
};

const buildFallbackLiveState = (order: OrderRecordValue): OrderLiveState => {
  const latestPreparationNote = order.notifications.find(
    (notification) =>
      notification.type === 'accepted' || notification.type === 'preparation_warning',
  );
  const preparationMinutes =
    getPreparationMinutesFromResponse(latestPreparationNote?.response) ??
    (order.status === 'confirmed' || order.status === 'preparing'
      ? DEFAULT_PREPARATION_MINUTES
      : null);
  const preparationBase =
    latestPreparationNote?.createdAt ??
    order.statusHistory.find(
      (entry) => entry.status === 'confirmed' || entry.status === 'preparing',
    )?.createdAt ??
    null;

  return {
    status: order.status,
    estimatedWaitMinutes:
      order.status === 'pending'
        ? Math.max(
            0,
            Math.ceil((new Date(getPendingResponseDeadline(order)).getTime() - Date.now()) / 60000),
          )
        : preparationMinutes,
    estimatedArrivalMinutes:
      order.status === 'courier_to_shop' || order.status === 'courier_to_client' ? 8 : null,
    preparationProgress:
      order.status === 'confirmed'
        ? 0.15
        : order.status === 'preparing'
          ? 0.7
          : order.status === 'finding_courier'
            ? 1
            : null,
    courier: getDemoCourierById(order.courierId),
    courierLatitude: null,
    courierLongitude: null,
    rejectionMessage:
      order.status === 'rejected'
        ? order.notifications.find((notification) => notification.type === 'rejected')?.message ??
          'Kechirasiz, mahsulot mavjud emas'
        : null,
    shopLatitude: order.shop.latitude,
    shopLongitude: order.shop.longitude,
    clientLatitude: order.deliveryLatitude,
    clientLongitude: order.deliveryLongitude,
    responseDeadlineAt: order.status === 'pending' ? getPendingResponseDeadline(order) : null,
    preparationDeadlineAt:
      preparationMinutes !== null && preparationBase
        ? withMinutes(preparationBase, preparationMinutes)
        : null,
  };
};

const getEffectiveLiveState = (order: OrderRecordValue) =>
  liveStates.get(order.id) ?? buildFallbackLiveState(order);

const buildOrderTrackingSnapshot = async (order: OrderRecordValue) => {
  const liveState = getEffectiveLiveState(order);
  const courier = await resolveCourierProfile(order.courierId, liveState.courier);

  return {
    id: order.id,
    userId: order.userId,
    shopId: order.shopId,
    status: order.status,
    totalPrice: order.totalPrice,
    deliveryPrice: order.deliveryPrice,
    deliveryAddress: {
      label: order.deliveryAddressLabel,
      addressText: order.deliveryAddress,
      latitude: order.deliveryLatitude,
      longitude: order.deliveryLongitude,
    },
    createdAt: order.createdAt.toISOString(),
    shop: {
      id: order.shop.id,
      name: order.shop.name,
      addressText: order.shop.addressText,
      latitude: order.shop.latitude,
      longitude: order.shop.longitude,
      rating: order.shop.rating,
    },
    items: order.items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      price: item.price,
      product: {
        id: item.product.id,
        name: item.product.name,
        imageUrl: item.product.imageUrl,
        weight: item.product.weight,
        unit: item.product.unit,
      },
    })),
    courier,
    live: {
      estimatedWaitMinutes: liveState.estimatedWaitMinutes,
      estimatedArrivalMinutes: liveState.estimatedArrivalMinutes,
      preparationProgress: liveState.preparationProgress,
      courierLatitude: liveState.courierLatitude,
      courierLongitude: liveState.courierLongitude,
      rejectionMessage: liveState.rejectionMessage,
      responseDeadlineAt: liveState.responseDeadlineAt,
      preparationDeadlineAt: liveState.preparationDeadlineAt,
    },
    history: order.statusHistory.map((historyEntry) => ({
      id: historyEntry.id,
      status: historyEntry.status,
      createdAt: historyEntry.createdAt.toISOString(),
    })),
    notifications: order.notifications.map((notification) => ({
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
  };
};

const getOrderTrackingById = async (orderId: string) => {
  const order = await getOrderRecord(orderId);

  if (!order) {
    throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }

  return buildOrderTrackingSnapshot(order);
};

const broadcastOrderSnapshot = async (
  orderId: string,
  kind: 'new_order' | 'order_updated' = 'order_updated',
) => {
  const snapshot = await getOrderTrackingById(orderId);
  broadcastOrderUpdate(orderId, snapshot);
  broadcastShopUpdate(snapshot.shopId, {
    kind,
    orderId,
    status: snapshot.status,
  });
  broadcastAdminRefresh({
    kind,
    orderId,
    status: snapshot.status,
    at: new Date().toISOString(),
  });
};

const updateLiveState = (orderId: string, patch: Partial<OrderLiveState>) => {
  const existingState = liveStates.get(orderId);

  if (!existingState) {
    return;
  }

  liveStates.set(orderId, {
    ...existingState,
    ...patch,
  });
};

const persistOrderStatus = async (
  orderId: string,
  status: OrderStatus,
  options?: {
    courierId?: string | null;
    createHistory?: boolean;
  },
) => {
  const createHistory = options?.createHistory ?? true;

  if (createHistory) {
    await prisma.$transaction([
      prisma.order.update({
        where: { id: orderId },
        data: {
          status,
          ...(typeof options?.courierId !== 'undefined'
            ? { courierId: options.courierId }
            : {}),
        },
      }),
      prisma.orderStatusHistory.create({
        data: {
          orderId,
          status,
        },
      }),
    ]);

    return;
  }

  if (typeof options?.courierId !== 'undefined') {
    await prisma.order.update({
      where: { id: orderId },
      data: {
        courierId: options.courierId,
      },
    });
  }
};

const applyStatusUpdate = async (
  orderId: string,
  status: OrderStatus,
  patch: Partial<OrderLiveState>,
  options?: {
    courierId?: string | null;
    persist?: boolean;
    broadcastKind?: 'new_order' | 'order_updated';
  },
) => {
  if (status !== 'finding_courier') {
    clearOrderTimers(orderId);
  }

  if (options?.persist !== false) {
    await persistOrderStatus(orderId, status, {
      courierId: options?.courierId,
      createHistory: true,
    });
  } else if (typeof options?.courierId !== 'undefined') {
    await persistOrderStatus(orderId, status, {
      courierId: options.courierId,
      createHistory: false,
    });
  }

  updateLiveState(orderId, {
    status,
    ...patch,
  });

  await broadcastOrderSnapshot(orderId, options?.broadcastKind ?? 'order_updated');
};

const applyLiveTick = async (
  orderId: string,
  patch: Partial<OrderLiveState>,
  kind: 'new_order' | 'order_updated' = 'order_updated',
) => {
  updateLiveState(orderId, patch);
  await broadcastOrderSnapshot(orderId, kind);
};

const createOrderNotification = async (
  orderId: string,
  type: string,
  message: string,
  response?: string,
) =>
  prisma.orderNotification.create({
    data: {
      orderId,
      type,
      message,
      response,
    },
  });

const getCourierStage = (order: OrderRecordValue): CourierStage => {
  if (order.status === 'delivered') {
    return 'delivered';
  }

  if (order.status === 'courier_to_client') {
    return 'to_client';
  }

  if (order.notifications.some((notification) => notification.type === 'courier_arrived_shop')) {
    return 'pickup';
  }

  return 'to_shop';
};

const estimateArrivalMinutes = (
  fromLatitude: number | null,
  fromLongitude: number | null,
  toLatitude: number | null,
  toLongitude: number | null,
) => {
  if (
    fromLatitude === null ||
    fromLongitude === null ||
    toLatitude === null ||
    toLongitude === null
  ) {
    return null;
  }

  const distanceMeters = calculateDistanceMeters(fromLatitude, fromLongitude, toLatitude, toLongitude);
  return Math.max(1, Math.round(distanceMeters / 700));
};

const getCourierOfferOrder = async (courierId: string) => {
  const orders = await prisma.order.findMany({
    where: {
      status: 'finding_courier',
      courierId: null,
    },
    include: {
      user: true,
      shop: {
        include: {
          owner: true,
        },
      },
      items: {
        include: {
          product: true,
        },
      },
      notifications: {
        orderBy: {
          createdAt: 'desc',
        },
      },
      courierOrder: true,
      statusHistory: {
        orderBy: {
          createdAt: 'asc',
        },
      },
      rating: true,
    },
    orderBy: {
      createdAt: 'asc',
    },
  });

  for (const order of orders) {
    const deadline = courierOfferDeadlines.get(order.id);

    if (!deadline || new Date(deadline).getTime() <= Date.now()) {
      await beginCourierOfferRound(order.id);
    }

    if (!hasCourierSkippedOffer(order.id, courierId)) {
      return order;
    }
  }

  return null;
};

const mapCourierOffer = (
  order: OrderRecordValue,
  courier: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    location: {
      latitude: number;
      longitude: number;
    } | null;
  },
) => {
  const courierToShopMeters = courier.location
    ? calculateDistanceMeters(
        courier.location.latitude,
        courier.location.longitude,
        order.shop.latitude,
        order.shop.longitude,
      )
    : null;
  const shopToClientMeters =
    order.deliveryLatitude !== null && order.deliveryLongitude !== null
      ? calculateDistanceMeters(
          order.shop.latitude,
          order.shop.longitude,
          order.deliveryLatitude,
          order.deliveryLongitude,
        )
      : null;
  const courierShare = Math.round(order.deliveryPrice * COURIER_SHARE_RATE);
  const platformFee = order.deliveryPrice - courierShare;

  return {
    id: order.id,
    status: order.status,
    responseDeadlineAt: getOrCreateCourierOfferDeadline(order.id),
    shop: {
      id: order.shop.id,
      name: order.shop.name,
      addressText: order.shop.addressText,
      latitude: order.shop.latitude,
      longitude: order.shop.longitude,
      phone: order.shop.owner.phone,
    },
    customer: {
      id: order.user.id,
      name: `${order.user.firstName} ${order.user.lastName}`.trim(),
      phone: order.user.phone,
    },
    deliveryAddress: {
      label: order.deliveryAddressLabel,
      addressText: order.deliveryAddress,
      latitude: order.deliveryLatitude,
      longitude: order.deliveryLongitude,
    },
    items: order.items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      price: item.price,
      product: {
        id: item.product.id,
        name: item.product.name,
        imageUrl: item.product.imageUrl,
        weight: item.product.weight,
        unit: item.product.unit,
      },
    })),
    payout: {
      deliveryPrice: order.deliveryPrice,
      courierShare,
      platformFee,
    },
    distances: {
      courierToShopMeters,
      shopToClientMeters,
    },
  };
};

const mapCourierActiveOrder = (
  order: OrderRecordValue,
  courierProfile: CourierProfile | null,
) => {
  const liveState = getEffectiveLiveState(order);
  const stage = getCourierStage(order);
  const courierOrder = order.courierOrder as {
    acceptedAt: Date;
    deliveredAt: Date | null;
  } | null;
  const courierToShopMeters =
    liveState.courierLatitude !== null && liveState.courierLongitude !== null
      ? calculateDistanceMeters(
          liveState.courierLatitude,
          liveState.courierLongitude,
          order.shop.latitude,
          order.shop.longitude,
        )
      : null;
  const shopToClientMeters =
    order.deliveryLatitude !== null && order.deliveryLongitude !== null
      ? calculateDistanceMeters(
          order.shop.latitude,
          order.shop.longitude,
          order.deliveryLatitude,
          order.deliveryLongitude,
        )
      : null;

  return {
    id: order.id,
    status: order.status,
    stage,
    createdAt: order.createdAt.toISOString(),
    acceptedAt: courierOrder?.acceptedAt.toISOString() ?? null,
    deliveredAt: courierOrder?.deliveredAt?.toISOString() ?? null,
    shop: {
      id: order.shop.id,
      name: order.shop.name,
      addressText: order.shop.addressText,
      latitude: order.shop.latitude,
      longitude: order.shop.longitude,
      phone: order.shop.owner.phone,
    },
    customer: {
      id: order.user.id,
      name: `${order.user.firstName} ${order.user.lastName}`.trim(),
      phone: order.user.phone,
    },
    deliveryAddress: {
      label: order.deliveryAddressLabel,
      addressText: order.deliveryAddress,
      latitude: order.deliveryLatitude,
      longitude: order.deliveryLongitude,
    },
    items: order.items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      price: item.price,
      product: {
        id: item.product.id,
        name: item.product.name,
        imageUrl: item.product.imageUrl,
        weight: item.product.weight,
        unit: item.product.unit,
      },
    })),
    courier: courierProfile,
    payout: {
      deliveryPrice: order.deliveryPrice,
      courierShare: Math.round(order.deliveryPrice * COURIER_SHARE_RATE),
      platformFee: order.deliveryPrice - Math.round(order.deliveryPrice * COURIER_SHARE_RATE),
    },
    distances: {
      courierToShopMeters,
      shopToClientMeters,
    },
    live: {
      courierLatitude: liveState.courierLatitude,
      courierLongitude: liveState.courierLongitude,
      estimatedArrivalMinutes: liveState.estimatedArrivalMinutes,
      warningThresholdSeconds: WARNING_THRESHOLD_SECONDS,
    },
    notifications: order.notifications.map((notification) => ({
      id: notification.id,
      type: notification.type,
      message: notification.message,
      response: notification.response,
      createdAt: notification.createdAt.toISOString(),
    })),
  };
};

const getCourierActiveOrderRecord = async (courierId: string) => {
  const order = await prisma.order.findFirst({
    where: {
      courierId,
      status: {
        in: ['courier_to_shop', 'courier_to_client'] as OrderStatus[],
      },
    },
    include: {
      user: true,
      shop: {
        include: {
          owner: true,
        },
      },
      items: {
        include: {
          product: true,
        },
      },
      notifications: {
        orderBy: {
          createdAt: 'desc',
        },
      },
      courierOrder: true,
      statusHistory: {
        orderBy: {
          createdAt: 'asc',
        },
      },
      rating: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  return order;
};

const emitCourierOffer = async (orderId: string) => {
  const order = await getOrderRecord(orderId);

  if (!order || order.status !== 'finding_courier' || order.courierId) {
    return;
  }

  const couriers = await prisma.courier.findMany({
    where: {
      isOnline: true,
      isBlocked: false,
    },
    include: {
      location: true,
    },
  });

  await Promise.all(
    couriers.map(async (courier) => {
      if (hasCourierSkippedOffer(order.id, courier.id)) {
        return;
      }

      const activeOrder = await getCourierActiveOrderRecord(courier.id);
      if (activeOrder) {
        return;
      }

      broadcastCourierUpdate(courier.id, {
        kind: 'courier_offer',
        orderId: order.id,
      });
    }),
  );
};

const closeCourierOffer = async (orderId: string, acceptedCourierId?: string | null) => {
  resetCourierOfferState(orderId);

  const couriers = await prisma.courier.findMany({
    where: {
      isOnline: true,
    },
    select: {
      id: true,
    },
  });

  couriers.forEach((courier) => {
    broadcastCourierUpdate(courier.id, {
      kind: 'courier_offer_closed',
      orderId,
      acceptedCourierId: acceptedCourierId ?? null,
    });
  });
};

const assertSellerOrder = async (orderId: string, ownerId: string) => {
  const order = await getOrderRecord(orderId);

  if (!order || order.shop.ownerId !== ownerId) {
    throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }

  return order;
};

const assertCourierOrder = async (orderId: string, courierId: string) => {
  const order = await getOrderRecord(orderId);

  if (!order || order.courierId !== courierId) {
    throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }

  return order;
};

const getPreparationWarning = (deadline: string | null) => {
  if (!deadline) {
    return false;
  }

  const diffSeconds = Math.max(
    0,
    Math.floor((new Date(deadline).getTime() - Date.now()) / 1000),
  );

  return diffSeconds <= WARNING_THRESHOLD_SECONDS;
};

const mapSellerOrder = (
  order: OrderRecordValue,
  courier: CourierProfile | null = getEffectiveLiveState(order).courier,
) => {
  const liveState = getEffectiveLiveState(order);
  const subtotalPrice = order.totalPrice - order.deliveryPrice;
  const distanceMeters =
    order.deliveryLatitude !== null && order.deliveryLongitude !== null
      ? calculateDistanceMeters(
          order.shop.latitude,
          order.shop.longitude,
          order.deliveryLatitude,
          order.deliveryLongitude,
        )
      : null;

  return {
    id: order.id,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    totalPrice: order.totalPrice,
    subtotalPrice,
    deliveryPrice: order.deliveryPrice,
    distanceMeters,
    customer: {
      id: order.user.id,
      name: `${order.user.firstName} ${order.user.lastName}`.trim(),
      phone: order.user.phone,
    },
    shop: {
      id: order.shop.id,
      name: order.shop.name,
      latitude: order.shop.latitude,
      longitude: order.shop.longitude,
      addressText: order.shop.addressText,
      rating: order.shop.rating,
    },
    deliveryAddress: {
      label: order.deliveryAddressLabel,
      addressText: order.deliveryAddress,
      latitude: order.deliveryLatitude,
      longitude: order.deliveryLongitude,
    },
    items: order.items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      price: item.price,
      product: {
        id: item.product.id,
        name: item.product.name,
        imageUrl: item.product.imageUrl,
        weight: item.product.weight,
        unit: item.product.unit,
      },
    })),
    courier,
    live: {
      estimatedWaitMinutes: liveState.estimatedWaitMinutes,
      estimatedArrivalMinutes: liveState.estimatedArrivalMinutes,
      preparationProgress: liveState.preparationProgress,
      courierLatitude: liveState.courierLatitude,
      courierLongitude: liveState.courierLongitude,
      rejectionMessage: liveState.rejectionMessage,
      responseDeadlineAt: liveState.responseDeadlineAt,
      preparationDeadlineAt: liveState.preparationDeadlineAt,
      isWarning: getPreparationWarning(liveState.preparationDeadlineAt),
    },
    notifications: order.notifications.map((notification) => ({
      id: notification.id,
      type: notification.type,
      message: notification.message,
      response: notification.response,
      createdAt: notification.createdAt.toISOString(),
    })),
    rating: order.rating
      ? {
          shopRating: order.rating.shopRating,
          courierRating: order.rating.courierRating,
        }
      : null,
  };
};

const getHistoryRangeDate = (range: SellerHistoryRange) => {
  const now = new Date();

  if (range === 'today') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  if (range === 'week') {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }

  return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
};

const computeAverageRating = (
  orders: Array<{
    rating: {
      shopRating: number | null;
      courierRating: number | null;
    } | null;
  }>,
) => {
  const values = orders.flatMap((order) =>
    [order.rating?.shopRating ?? null, order.rating?.courierRating ?? null].filter(
      (value): value is number => typeof value === 'number',
    ),
  );

  if (!values.length) {
    return null;
  }

  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1));
};

export const orderService = {
  async createOrder(userId: string, input: CreateOrderInput) {
    if (!input.items.length) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Order items are required');
    }

    const customer = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        isBlocked: true,
      },
    });

    if (!customer) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
    }

    if (customer.isBlocked) {
      throw new ApiError(403, 'USER_BLOCKED', 'User account is blocked');
    }

    const shop = await prisma.shop.findUnique({
      where: { id: input.shopId },
      include: {
        products: {
          where: {
            id: {
              in: input.items.map((item) => item.productId),
            },
            isAvailable: true,
          },
        },
      },
    });

    if (!shop || !shop.isOnline || shop.isBlocked) {
      throw new ApiError(404, 'SHOP_NOT_FOUND', 'Shop not found');
    }

    const requestedProducts = new Map(shop.products.map((product) => [product.id, product]));
    const missingProduct = input.items.find((item) => !requestedProducts.has(item.productId));

    if (missingProduct) {
      throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    }

    const subtotal = input.items.reduce((sum, item) => {
      const product = requestedProducts.get(item.productId)!;
      return sum + product.price * item.quantity;
    }, 0);
    const totalPrice = subtotal + input.deliveryPrice;

    const order = await prisma.$transaction(async (transaction) => {
      const createdOrder = await transaction.order.create({
        data: {
          userId,
          shopId: input.shopId,
          status: 'pending',
          totalPrice,
          deliveryPrice: input.deliveryPrice,
          deliveryAddress: input.deliveryAddress.addressText,
          deliveryAddressLabel: input.deliveryAddress.label,
          deliveryLatitude: input.deliveryAddress.latitude,
          deliveryLongitude: input.deliveryAddress.longitude,
        },
      });

      await transaction.orderItem.createMany({
        data: input.items.map((item) => ({
          orderId: createdOrder.id,
          productId: item.productId,
          quantity: item.quantity,
          price: requestedProducts.get(item.productId)!.price,
        })),
      });

      await transaction.orderStatusHistory.create({
        data: {
          orderId: createdOrder.id,
          status: 'pending',
        },
      });

      await transaction.orderNotification.create({
        data: {
          orderId: createdOrder.id,
          type: 'new_order',
          message: 'Yangi buyurtma qabul qilindi',
        },
      });

      return createdOrder;
    });

    liveStates.set(order.id, {
      status: 'pending',
      estimatedWaitMinutes: Math.ceil(ORDER_RESPONSE_LIMIT_SECONDS / 60),
      estimatedArrivalMinutes: null,
      preparationProgress: 0,
      courier: null,
      courierLatitude: null,
      courierLongitude: null,
      rejectionMessage: null,
      shopLatitude: shop.latitude,
      shopLongitude: shop.longitude,
      clientLatitude: input.deliveryAddress.latitude,
      clientLongitude: input.deliveryAddress.longitude,
      responseDeadlineAt: withSeconds(new Date(), ORDER_RESPONSE_LIMIT_SECONDS),
      preparationDeadlineAt: null,
    });

    await broadcastOrderSnapshot(order.id, 'new_order');
    return getOrderTrackingById(order.id);
  },

  async getOrderTrackingForUser(orderId: string, userId: string) {
    const order = await getOrderRecord(orderId);

    if (!order || order.userId !== userId) {
      throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }

    return buildOrderTrackingSnapshot(order);
  },

  async listOrdersForUser(userId: string, filter: 'all' | 'completed' | 'cancelled') {
    const statusFilter =
      filter === 'completed'
        ? { in: ['delivered'] as OrderStatus[] }
        : filter === 'cancelled'
          ? { in: ['cancelled', 'rejected'] as OrderStatus[] }
          : undefined;

    const orders = await prisma.order.findMany({
      where: {
        userId,
        ...(statusFilter ? { status: statusFilter } : {}),
      },
      include: {
        shop: true,
        items: {
          include: {
            product: true,
          },
        },
        rating: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const courierMap = await loadCourierProfilesMap(
      orders.map((order) => order.courierId).filter((value): value is string => Boolean(value)),
    );

    return orders.map((order) => ({
      id: order.id,
      createdAt: order.createdAt.toISOString(),
      status: order.status,
      totalPrice: order.totalPrice,
      deliveryPrice: order.deliveryPrice,
      shop: {
        id: order.shop.id,
        name: order.shop.name,
      },
      items: order.items.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        productName: item.product.name,
      })),
      courier: order.courierId ? courierMap.get(order.courierId) ?? null : null,
      rating: order.rating
        ? {
          shopRating: order.rating.shopRating,
            shopComment: order.rating.shopComment,
            courierRating: order.rating.courierRating,
            courierComment: order.rating.courierComment,
          }
        : null,
    }));
  },

  async submitRating(orderId: string, userId: string, input: SubmitRatingInput) {
    const order = await getOrderRecord(orderId);

    if (!order || order.userId !== userId) {
      throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }

    if (order.status !== 'delivered') {
      throw new ApiError(409, 'ORDER_NOT_DELIVERED', 'Order is not delivered yet');
    }

    await prisma.rating.upsert({
      where: { orderId },
      update: {
        shopRating: input.shopRating ?? null,
        shopComment: input.shopComment?.trim() ?? null,
        courierRating: input.courierRating ?? null,
        courierComment: input.courierComment?.trim() ?? null,
      },
      create: {
        orderId,
        shopRating: input.shopRating ?? null,
        shopComment: input.shopComment?.trim() ?? null,
        courierRating: input.courierRating ?? null,
        courierComment: input.courierComment?.trim() ?? null,
      },
    });

    await syncPersistedCourierMetrics(order.courierId);
    await broadcastOrderSnapshot(orderId);
    return getOrderTrackingById(orderId);
  },

  async getSellerDashboard(ownerId: string, range: SellerHistoryRange) {
    const shop = await prisma.shop.findFirst({
      where: { ownerId },
      select: { id: true },
    });

    if (!shop) {
      throw new ApiError(404, 'SELLER_NOT_FOUND', 'Seller shop not found');
    }

    const historyFrom = getHistoryRangeDate(range);
    const orders = await prisma.order.findMany({
      where: {
        shopId: shop.id,
      },
      include: {
        user: true,
        shop: {
          include: {
            owner: true,
          },
        },
        items: {
          include: {
            product: true,
          },
        },
        statusHistory: {
          orderBy: { createdAt: 'asc' },
        },
        notifications: {
          orderBy: { createdAt: 'desc' },
        },
        courierOrder: true,
        rating: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    const courierMap = await loadCourierProfilesMap(
      orders.map((order) => order.courierId).filter((value): value is string => Boolean(value)),
    );

    const pendingOrders = orders
      .filter((order) => order.status === 'pending')
      .map((order) => mapSellerOrder(order, order.courierId ? courierMap.get(order.courierId) ?? null : null));
    const activeOrders = orders
      .filter((order) =>
        ['confirmed', 'preparing', 'finding_courier', 'courier_to_shop', 'courier_to_client'].includes(
          order.status,
        ),
      )
      .map((order) => mapSellerOrder(order, order.courierId ? courierMap.get(order.courierId) ?? null : null));
    const historyOrders = orders
      .filter(
        (order) =>
          ['delivered', 'rejected', 'cancelled'].includes(order.status) &&
          order.createdAt >= historyFrom,
      )
      .map((order) => mapSellerOrder(order, order.courierId ? courierMap.get(order.courierId) ?? null : null));

    return {
      shopId: shop.id,
      responseLimitSeconds: ORDER_RESPONSE_LIMIT_SECONDS,
      warningThresholdSeconds: WARNING_THRESHOLD_SECONDS,
      pendingOrders,
      activeOrders,
      historyOrders,
      stats: {
        totalOrders: historyOrders.length,
        averageRating: computeAverageRating(historyOrders),
      },
    };
  },

  async confirmOrderForSeller(
    orderId: string,
    ownerId: string,
    estimatedMinutes = DEFAULT_PREPARATION_MINUTES,
  ) {
    const order = await assertSellerOrder(orderId, ownerId);

    if (order.status !== 'pending') {
      throw new ApiError(409, 'ORDER_ALREADY_PROCESSED', 'Order is already processed');
    }

    const preparationDeadlineAt = withMinutes(new Date(), estimatedMinutes);
    liveStates.set(order.id, {
      ...getEffectiveLiveState(order),
      status: 'confirmed',
      estimatedWaitMinutes: estimatedMinutes,
      estimatedArrivalMinutes: null,
      preparationProgress: 0.15,
      rejectionMessage: null,
      responseDeadlineAt: null,
      preparationDeadlineAt,
    });

    await createOrderNotification(
      order.id,
      'accepted',
      `Buyurtma qabul qilindi. Taxminiy tayyorlanish vaqti: ${estimatedMinutes} daqiqa`,
      estimatedMinutes === 5 ? '5_minutes' : '10_minutes',
    );

    await applyStatusUpdate(
      order.id,
      'confirmed',
      {
        estimatedWaitMinutes: estimatedMinutes,
        preparationProgress: 0.15,
        rejectionMessage: null,
        responseDeadlineAt: null,
        preparationDeadlineAt,
      },
      { persist: true },
    );

    return this.getSellerOrderById(orderId, ownerId);
  },

  async rejectOrderForSeller(orderId: string, ownerId: string, message?: string) {
    const order = await assertSellerOrder(orderId, ownerId);

    if (order.status !== 'pending') {
      throw new ApiError(409, 'ORDER_ALREADY_PROCESSED', 'Order is already processed');
    }

    const rejectionMessage = message?.trim() || 'Kechirasiz, mahsulot mavjud emas';
    clearOrderTimers(order.id);
    liveStates.set(order.id, {
      ...getEffectiveLiveState(order),
      status: 'rejected',
      estimatedWaitMinutes: null,
      estimatedArrivalMinutes: null,
      preparationProgress: null,
      rejectionMessage,
      responseDeadlineAt: null,
      preparationDeadlineAt: null,
    });

    await createOrderNotification(order.id, 'rejected', rejectionMessage);
    await applyStatusUpdate(
      order.id,
      'rejected',
      {
        estimatedWaitMinutes: null,
        estimatedArrivalMinutes: null,
        preparationProgress: null,
        rejectionMessage,
        responseDeadlineAt: null,
        preparationDeadlineAt: null,
      },
      { persist: true },
    );

    return this.getSellerOrderById(orderId, ownerId);
  },

  async sendPreparationWarningForSeller(
    orderId: string,
    ownerId: string,
    input: {
      response: SellerDelayResponse;
      message?: string;
    },
  ) {
    const order = await assertSellerOrder(orderId, ownerId);

    if (!['confirmed', 'preparing'].includes(order.status)) {
      throw new ApiError(409, 'ORDER_NOT_ACTIVE', 'Order is not in preparation');
    }

    const message =
      input.response === '5_minutes'
        ? '5 daqiqada tayyor'
        : input.response === '10_minutes'
          ? '10 daqiqada tayyor'
          : input.message?.trim() || 'Boshqa sabab ko‘rsatildi';
    const estimatedMinutes = getPreparationMinutesFromResponse(input.response);
    const preparationDeadlineAt =
      estimatedMinutes !== null ? withMinutes(new Date(), estimatedMinutes) : null;
    const nextStatus = order.status === 'confirmed' ? 'preparing' : order.status;

    await createOrderNotification(order.id, 'preparation_warning', message, input.response);

    if (nextStatus === 'preparing' && order.status !== 'preparing') {
      await applyStatusUpdate(
        order.id,
        'preparing',
        {
          estimatedWaitMinutes: estimatedMinutes,
          preparationProgress: 0.55,
          preparationDeadlineAt,
        },
        { persist: true },
      );
    } else {
      await applyLiveTick(order.id, {
        estimatedWaitMinutes: estimatedMinutes,
        preparationDeadlineAt,
      });
    }

    return this.getSellerOrderById(orderId, ownerId);
  },

  async markOrderReadyForSeller(orderId: string, ownerId: string) {
    const order = await assertSellerOrder(orderId, ownerId);

    if (!['confirmed', 'preparing'].includes(order.status)) {
      throw new ApiError(409, 'ORDER_NOT_ACTIVE', 'Order is not ready for courier flow');
    }

    if (order.deliveryLatitude === null || order.deliveryLongitude === null) {
      throw new ApiError(409, 'ORDER_LOCATION_REQUIRED', 'Delivery location is required');
    }

    await createOrderNotification(order.id, 'ready', 'Buyurtma tayyor. Kuryer qidiruvi boshlandi');
    await applyStatusUpdate(
      order.id,
      'finding_courier',
      {
        estimatedWaitMinutes: null,
        estimatedArrivalMinutes: 8,
        preparationProgress: 1,
        responseDeadlineAt: null,
        preparationDeadlineAt: null,
      },
      { persist: true },
    );

    await beginCourierOfferRound(order.id);

    return this.getSellerOrderById(orderId, ownerId);
  },

  async getSellerOrderById(orderId: string, ownerId: string) {
    const order = await assertSellerOrder(orderId, ownerId);
    const courier = await resolveCourierProfile(order.courierId, getEffectiveLiveState(order).courier);
    return mapSellerOrder(order, courier);
  },

  async getCourierDashboard(courierId: string) {
    const courier = await prisma.courier.findUnique({
      where: { id: courierId },
      include: {
        location: true,
      },
    });

    if (!courier) {
      throw new ApiError(404, 'COURIER_NOT_FOUND', 'Courier account not found');
    }

    const activeOrderRecord = await getCourierActiveOrderRecord(courierId);
    const activeOrder = activeOrderRecord
      ? mapCourierActiveOrder(
          activeOrderRecord,
          await resolveCourierProfile(courierId, mapPersistedCourier(courier)),
        )
      : null;

    let incomingOffer = null;

    if (!activeOrder && courier.isOnline && !courier.isBlocked) {
      const offerOrder = await getCourierOfferOrder(courierId);
      if (offerOrder) {
        incomingOffer = mapCourierOffer(offerOrder, courier);
      }
    }

    return {
      responseLimitSeconds: COURIER_RESPONSE_LIMIT_SECONDS,
      warningThresholdSeconds: WARNING_THRESHOLD_SECONDS,
      incomingOffer,
      activeOrder,
    };
  },

  async acceptOrderForCourier(orderId: string, courierId: string) {
    const courier = await prisma.courier.findUnique({
      where: { id: courierId },
      include: {
        location: true,
      },
    });

    if (!courier) {
      throw new ApiError(404, 'COURIER_NOT_FOUND', 'Courier account not found');
    }

    if (!courier.isOnline || courier.isBlocked) {
      throw new ApiError(409, 'COURIER_OFFLINE', 'Courier cannot accept orders right now');
    }

    const existingActiveOrder = await getCourierActiveOrderRecord(courierId);
    if (existingActiveOrder && existingActiveOrder.id !== orderId) {
      throw new ApiError(409, 'COURIER_HAS_ACTIVE_ORDER', 'Courier already has an active order');
    }

    const order = await getOrderRecord(orderId);

    if (!order || order.status !== 'finding_courier' || order.courierId) {
      throw new ApiError(409, 'ORDER_ALREADY_ASSIGNED', 'Order is no longer available');
    }

    await prisma.order.update({
      where: { id: orderId },
      data: {
        courierOrder: {
          upsert: {
            update: {
              courierId,
              acceptedAt: new Date(),
              deliveredAt: null,
            },
            create: {
              courierId,
            },
          },
        },
      },
    });

    await createOrderNotification(order.id, 'courier_accepted', 'Kuryer zakazni qabul qildi');

    await applyStatusUpdate(
      order.id,
      'courier_to_shop',
      {
        courier: mapPersistedCourier(courier),
        courierLatitude: courier.location?.latitude ?? null,
        courierLongitude: courier.location?.longitude ?? null,
        estimatedArrivalMinutes: estimateArrivalMinutes(
          courier.location?.latitude ?? null,
          courier.location?.longitude ?? null,
          order.shop.latitude,
          order.shop.longitude,
        ),
        responseDeadlineAt: null,
        preparationDeadlineAt: null,
      },
      {
        persist: true,
        courierId,
      },
    );

    await closeCourierOffer(order.id, courierId);
    return this.getCourierOrderById(order.id, courierId);
  },

  async skipOrderForCourier(orderId: string, courierId: string, reason?: string) {
    const order = await getOrderRecord(orderId);

    if (!order || order.status !== 'finding_courier' || order.courierId) {
      return this.getCourierDashboard(courierId);
    }

    markCourierOfferSkipped(order.id, courierId);
    await createOrderNotification(
      order.id,
      'courier_offer_skipped',
      reason?.trim() || 'Kuryer zakazni o‘tkazib yubordi',
    );

    const restarted = await restartCourierOfferRoundIfExhausted(order.id);

    if (restarted) {
      return this.getCourierDashboard(courierId);
    }

    await emitCourierOffer(order.id);
    return this.getCourierDashboard(courierId);
  },

  async markCourierArrivedAtShop(orderId: string, courierId: string) {
    const order = await assertCourierOrder(orderId, courierId);

    if (order.status !== 'courier_to_shop') {
      throw new ApiError(409, 'ORDER_NOT_ACTIVE', 'Courier has not reached the shop stage');
    }

    await createOrderNotification(order.id, 'courier_arrived_shop', 'Kuryer dokonga yetib keldi');
    await applyLiveTick(order.id, {
      estimatedArrivalMinutes: 0,
    });

    return this.getCourierOrderById(order.id, courierId);
  },

  async markCourierPickedUpOrder(orderId: string, courierId: string) {
    const order = await assertCourierOrder(orderId, courierId);

    if (order.status !== 'courier_to_shop') {
      throw new ApiError(409, 'ORDER_NOT_ACTIVE', 'Order is not ready for pickup');
    }

    await createOrderNotification(order.id, 'courier_picked_up', 'Kuryer mahsulotni oldi va yo‘lga chiqdi');
    await applyStatusUpdate(
      order.id,
      'courier_to_client',
      {
        estimatedArrivalMinutes: estimateArrivalMinutes(
          getEffectiveLiveState(order).courierLatitude,
          getEffectiveLiveState(order).courierLongitude,
          order.deliveryLatitude,
          order.deliveryLongitude,
        ),
      },
      {
        persist: true,
        courierId,
      },
    );

    return this.getCourierOrderById(order.id, courierId);
  },

  async markOrderDeliveredByCourier(orderId: string, courierId: string) {
    const order = await assertCourierOrder(orderId, courierId);

    if (order.status !== 'courier_to_client') {
      throw new ApiError(409, 'ORDER_NOT_ACTIVE', 'Order is not in client delivery stage');
    }

    await createOrderNotification(order.id, 'courier_delivered', 'Kuryer buyurtmani yetkazib berdi');
    await applyStatusUpdate(
      order.id,
      'delivered',
      {
        estimatedArrivalMinutes: 0,
      },
      {
        persist: true,
        courierId,
      },
    );

    await prisma.order.update({
      where: {
        id: orderId,
      },
      data: {
        courierOrder: {
          update: {
            deliveredAt: new Date(),
          },
        },
      },
    });

    await syncPersistedCourierMetrics(courierId);
    return this.getCourierDashboard(courierId);
  },

  async sendDelayWarningForCourier(
    orderId: string,
    courierId: string,
    input: {
      response: CourierDelayResponse;
      message?: string;
    },
  ) {
    const order = await assertCourierOrder(orderId, courierId);

    if (!['courier_to_shop', 'courier_to_client'].includes(order.status)) {
      throw new ApiError(409, 'ORDER_NOT_ACTIVE', 'Order is not active');
    }

    const message =
      input.response === 'traffic'
        ? 'Tiqilinchda qoldim'
        : input.response === '5_minutes'
          ? '5 daqiqada yetaman'
          : input.message?.trim() || 'Boshqa sabab ko‘rsatildi';

    await createOrderNotification(order.id, 'courier_delay', message, input.response);
    return this.getCourierOrderById(order.id, courierId);
  },

  async getCourierOrderById(orderId: string, courierId: string) {
    const order = await assertCourierOrder(orderId, courierId);
    const courier = await resolveCourierProfile(courierId, getEffectiveLiveState(order).courier);
    return mapCourierActiveOrder(order, courier);
  },

  async syncCourierLiveLocation(courierId: string, latitude: number, longitude: number) {
    const activeOrder = await getCourierActiveOrderRecord(courierId);

    if (!activeOrder) {
      return;
    }

    const targetLatitude =
      activeOrder.status === 'courier_to_client'
        ? activeOrder.deliveryLatitude
        : activeOrder.shop.latitude;
    const targetLongitude =
      activeOrder.status === 'courier_to_client'
        ? activeOrder.deliveryLongitude
        : activeOrder.shop.longitude;

    await applyLiveTick(activeOrder.id, {
      courierLatitude: latitude,
      courierLongitude: longitude,
      estimatedArrivalMinutes: estimateArrivalMinutes(
        latitude,
        longitude,
        targetLatitude,
        targetLongitude,
      ),
    });
  },
};
