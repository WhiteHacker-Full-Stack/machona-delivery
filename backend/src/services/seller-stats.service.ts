import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';

type StatsRange = 'today' | 'week' | 'month' | 'year' | 'custom';

type StatsParams = {
  range: StatsRange;
  from?: string;
  to?: string;
};

type OrderWithRelations = Awaited<ReturnType<typeof loadOrders>>[number];

const REPORT_CACHE_TTL_MS = 2 * 60 * 1000;

const reportCache = new Map<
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

const formatBucketLabel = (date: Date, range: StatsRange) => {
  if (range === 'year') {
    return date.toLocaleDateString('en-US', { month: 'short' });
  }

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  });
};

const getDateRange = (params: StatsParams) => {
  const now = new Date();
  const end = endOfDay(now);

  if (params.range === 'today') {
    return {
      start: startOfDay(now),
      end,
    };
  }

  if (params.range === 'week') {
    return {
      start: startOfDay(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000)),
      end,
    };
  }

  if (params.range === 'month') {
    return {
      start: startOfDay(new Date(now.getFullYear(), now.getMonth(), 1)),
      end,
    };
  }

  if (params.range === 'year') {
    return {
      start: startOfDay(new Date(now.getFullYear(), 0, 1)),
      end,
    };
  }

  if (!params.from || !params.to) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Custom date range requires from and to');
  }

  const start = startOfDay(new Date(params.from));
  const customEnd = endOfDay(new Date(params.to));

  if (Number.isNaN(start.getTime()) || Number.isNaN(customEnd.getTime())) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid date range');
  }

  if (start > customEnd) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Start date cannot be after end date');
  }

  return {
    start,
    end: customEnd,
  };
};

const getCacheKey = (shopId: string, params: StatsParams) =>
  JSON.stringify({
    shopId,
    range: params.range,
    from: params.from ?? null,
    to: params.to ?? null,
  });

const getFromCache = <T>(key: string) => {
  const cached = reportCache.get(key);

  if (!cached) {
    return null;
  }

  if (cached.expiresAt < Date.now()) {
    reportCache.delete(key);
    return null;
  }

  return cached.payload as T;
};

const setCache = (key: string, payload: unknown) => {
  reportCache.set(key, {
    expiresAt: Date.now() + REPORT_CACHE_TTL_MS,
    payload,
  });
};

const loadOrders = (shopId: string, start: Date, end: Date) =>
  prisma.order.findMany({
    where: {
      shopId,
      createdAt: {
        gte: start,
        lte: end,
      },
    },
    include: {
      user: true,
      items: {
        include: {
          product: {
            include: {
              category: true,
            },
          },
        },
      },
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

const getDeliveredAt = (order: OrderWithRelations) =>
  order.statusHistory.find((entry) => entry.status === 'delivered')?.createdAt ?? null;

const getAverageFulfillmentMinutes = (orders: OrderWithRelations[]) => {
  const deliveredOrders = orders
    .map((order) => {
      const deliveredAt = getDeliveredAt(order);

      if (!deliveredAt) {
        return null;
      }

      return (deliveredAt.getTime() - order.createdAt.getTime()) / 60000;
    })
    .filter((value): value is number => typeof value === 'number' && value >= 0);

  if (!deliveredOrders.length) {
    return null;
  }

  return Number(
    (
      deliveredOrders.reduce((sum, value) => sum + value, 0) / deliveredOrders.length
    ).toFixed(1),
  );
};

const buildSalesSeries = (orders: OrderWithRelations[], range: StatsRange) => {
  const buckets = new Map<string, number>();

  orders.forEach((order) => {
    if (order.status !== 'delivered') {
      return;
    }

    const label = formatBucketLabel(order.createdAt, range);
    buckets.set(label, (buckets.get(label) ?? 0) + order.totalPrice);
  });

  return Array.from(buckets.entries()).map(([label, total]) => ({
    label,
    total,
  }));
};

const buildCategorySeries = (orders: OrderWithRelations[]) => {
  const totals = new Map<string, number>();

  orders.forEach((order) => {
    if (order.status !== 'delivered') {
      return;
    }

    order.items.forEach((item) => {
      const categoryName = item.product.category.nameUz;
      totals.set(categoryName, (totals.get(categoryName) ?? 0) + item.price * item.quantity);
    });
  });

  return Array.from(totals.entries())
    .map(([label, total]) => ({
      label,
      total,
    }))
    .sort((left, right) => right.total - left.total);
};

const buildProductStats = (orders: OrderWithRelations[]) => {
  const products = new Map<
    string,
    {
      productId: string;
      name: string;
      quantity: number;
      revenue: number;
    }
  >();

  orders.forEach((order) => {
    if (order.status !== 'delivered') {
      return;
    }

    order.items.forEach((item) => {
      const current = products.get(item.productId) ?? {
        productId: item.productId,
        name: item.product.name,
        quantity: 0,
        revenue: 0,
      };

      current.quantity += item.quantity;
      current.revenue += item.price * item.quantity;
      products.set(item.productId, current);
    });
  });

  const sorted = Array.from(products.values()).sort((left, right) => right.quantity - left.quantity);

  return {
    top: sorted.slice(0, 5),
    low: [...sorted].reverse().slice(0, 5),
  };
};

const buildRatingTrend = (orders: OrderWithRelations[], range: StatsRange) => {
  const buckets = new Map<
    string,
    {
      sum: number;
      count: number;
    }
  >();

  orders.forEach((order) => {
    if (!order.rating?.shopRating) {
      return;
    }

    const label = formatBucketLabel(order.createdAt, range);
    const current = buckets.get(label) ?? { sum: 0, count: 0 };
    current.sum += order.rating.shopRating;
    current.count += 1;
    buckets.set(label, current);
  });

  return Array.from(buckets.entries()).map(([label, value]) => ({
    label,
    average: Number((value.sum / value.count).toFixed(1)),
  }));
};

const buildComments = (orders: OrderWithRelations[]) =>
  orders
    .filter((order) => order.rating?.shopComment)
    .map((order) => ({
      orderId: order.id,
      createdAt: order.rating!.createdAt.toISOString(),
      customerName: `${order.user.firstName} ${order.user.lastName}`.trim(),
      rating: order.rating!.shopRating,
      comment: order.rating!.shopComment,
    }))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

const getAverageRating = (orders: OrderWithRelations[]) => {
  const ratings = orders
    .map((order) => order.rating?.shopRating ?? null)
    .filter((value): value is number => typeof value === 'number');

  if (!ratings.length) {
    return null;
  }

  return Number((ratings.reduce((sum, value) => sum + value, 0) / ratings.length).toFixed(1));
};

const buildOrderStats = (orders: OrderWithRelations[]) => ({
  total: orders.length,
  successful: orders.filter((order) => order.status === 'delivered').length,
  cancelled: orders.filter((order) => order.status === 'cancelled').length,
  rejected: orders.filter((order) => order.status === 'rejected').length,
  averageFulfillmentMinutes: getAverageFulfillmentMinutes(orders),
});

const buildFinance = async (shopId: string, start: Date, end: Date) => {
  const [balance, topups] = await Promise.all([
    prisma.shopBalance.findUnique({
      where: {
        shopId,
      },
    }),
    prisma.balanceTopup.findMany({
      where: {
        shopId,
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

  return {
    totalEarned: balance?.totalEarned ?? 0,
    platformFeePaid: topups
      .filter((topup) => topup.status === 'confirmed')
      .reduce((sum, topup) => sum + topup.amount, 0),
    currentBalance: balance?.balance ?? 0,
    paymentHistory: topups.map((topup) => ({
      id: topup.id,
      amount: topup.amount,
      receiptUrl: topup.receiptUrl,
      status: topup.status,
      createdAt: topup.createdAt.toISOString(),
    })),
  };
};

export const sellerStatsService = {
  async getSummary(ownerId: string) {
    const seller = await prisma.shop.findFirst({
      where: { ownerId },
      select: {
        id: true,
      },
    });

    if (!seller) {
      throw new ApiError(404, 'SELLER_NOT_FOUND', 'Seller shop not found');
    }

    const start = startOfDay(new Date());
    const end = endOfDay(new Date());
    const [orders, balance] = await Promise.all([
      loadOrders(seller.id, start, end),
      prisma.shopBalance.findUnique({
        where: {
          shopId: seller.id,
        },
      }),
    ]);

    return {
      todayOrdersCount: orders.length,
      todaySalesTotal: orders
        .filter((order) => order.status === 'delivered')
        .reduce((sum, order) => sum + order.totalPrice, 0),
      averageRating: getAverageRating(orders),
      currentBalance: balance?.balance ?? 0,
    };
  },

  async getReport(ownerId: string, params: StatsParams) {
    const seller = await prisma.shop.findFirst({
      where: { ownerId },
      select: {
        id: true,
        name: true,
      },
    });

    if (!seller) {
      throw new ApiError(404, 'SELLER_NOT_FOUND', 'Seller shop not found');
    }

    const cacheKey = getCacheKey(seller.id, params);
    const cached = getFromCache<unknown>(cacheKey);
    if (cached) {
      return cached;
    }

    const { start, end } = getDateRange(params);
    const [orders, finance] = await Promise.all([
      loadOrders(seller.id, start, end),
      buildFinance(seller.id, start, end),
    ]);

    const report = {
      shopId: seller.id,
      shopName: seller.name,
      filter: {
        range: params.range,
        from: start.toISOString(),
        to: end.toISOString(),
      },
      salesChart: {
        line: buildSalesSeries(orders, params.range),
        bars: buildCategorySeries(orders),
      },
      orders: buildOrderStats(orders),
      products: buildProductStats(orders),
      finance,
      rating: {
        average: getAverageRating(orders),
        trend: buildRatingTrend(orders, params.range),
        comments: buildComments(orders),
      },
    };

    setCache(cacheKey, report);
    return report;
  },
};
