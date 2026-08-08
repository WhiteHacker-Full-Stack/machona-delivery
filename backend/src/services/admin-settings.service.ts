import { BalanceTopupStatus, Prisma } from '@prisma/client';

import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';
import { broadcastAdminRefresh } from './realtime.service';

const DEFAULT_ACTOR = 'superadmin@machona.local';

const SETTING_KEYS = {
  pricing: 'pricing',
  commissions: 'commissions',
  limits: 'limits',
  paymentMethods: 'payment_methods',
} as const;

type SettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS];

export type PricingSettings = {
  pricePerKm: number;
  minimumDeliveryPrice: number;
};

export type CommissionSettings = {
  shopCommissionPercent: number;
  courierCommissionPercent: number;
};

export type LimitSettings = {
  shopNegativeBalanceLimit: number;
  courierNegativeBalanceLimit: number;
  warningThresholdType: 'percent' | 'amount';
  warningThresholdValue: number;
  shopResponseMinutes: number;
  productPreparationMinutes: number;
  courierAcceptSeconds: number;
  maxDeliveryMinutes: number;
};

export type PaymentMethodSettings = {
  methods: string[];
};

const DEFAULT_PAYMENT_METHODS: PaymentMethodSettings = {
  methods: ['Payme', 'Click'],
};

type HistoryEntry<T> = {
  id: string;
  changedBy: string;
  createdAt: string;
  oldValue: T | null;
  newValue: T;
};

type FinanceBucket = {
  label: string;
  totalRevenue: number;
  sellerCommissionRevenue: number;
  courierCommissionRevenue: number;
};

const DEFAULT_PRICING: PricingSettings = {
  pricePerKm: 3500,
  minimumDeliveryPrice: 12000,
};

const DEFAULT_COMMISSIONS: CommissionSettings = {
  shopCommissionPercent: 12,
  courierCommissionPercent: 10,
};

const DEFAULT_LIMITS: LimitSettings = {
  shopNegativeBalanceLimit: 200000,
  courierNegativeBalanceLimit: 120000,
  warningThresholdType: 'percent',
  warningThresholdValue: 20,
  shopResponseMinutes: 3,
  productPreparationMinutes: 20,
  courierAcceptSeconds: 30,
  maxDeliveryMinutes: 50,
};

const isSameJson = (left: unknown, right: unknown) =>
  JSON.stringify(left) === JSON.stringify(right);

const mapHistory = <T>(
  entries: Array<{
    id: string;
    changedBy: string;
    createdAt: Date;
    oldValue: unknown;
    newValue: unknown;
  }>,
): HistoryEntry<T>[] =>
  entries.map((entry) => ({
    id: entry.id,
    changedBy: entry.changedBy,
    createdAt: entry.createdAt.toISOString(),
    oldValue: (entry.oldValue as T | null) ?? null,
    newValue: entry.newValue as T,
  }));

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const addDays = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
};

const startOfWeek = (date: Date) => {
  const base = startOfDay(date);
  const weekDay = base.getDay() || 7;
  base.setDate(base.getDate() - weekDay + 1);
  return base;
};

const addWeeks = (date: Date, amount: number) => addDays(date, amount * 7);

const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);

const addMonths = (date: Date, amount: number) =>
  new Date(date.getFullYear(), date.getMonth() + amount, 1);

const formatDayLabel = (date: Date) =>
  date.toLocaleDateString('uz-UZ', {
    day: '2-digit',
    month: 'short',
  });

const formatWeekLabel = (date: Date) => {
  const end = addDays(date, 6);
  return `${formatDayLabel(date)} - ${formatDayLabel(end)}`;
};

const formatMonthLabel = (date: Date) =>
  date.toLocaleDateString('uz-UZ', {
    month: 'short',
    year: 'numeric',
  });

const buildFinanceBuckets = (
  orders: Array<{
    createdAt: Date;
    totalPrice: number;
    deliveryPrice: number;
  }>,
  commissions: CommissionSettings,
  type: 'daily' | 'weekly' | 'monthly',
): FinanceBucket[] => {
  const now = new Date();

  const config =
    type === 'daily'
      ? {
          count: 14,
          start: startOfDay(now),
          startOf: startOfDay,
          add: addDays,
          format: formatDayLabel,
        }
      : type === 'weekly'
        ? {
            count: 12,
            start: startOfWeek(now),
            startOf: startOfWeek,
            add: addWeeks,
            format: formatWeekLabel,
          }
        : {
            count: 12,
            start: startOfMonth(now),
            startOf: startOfMonth,
            add: addMonths,
            format: formatMonthLabel,
          };

  const buckets = Array.from({ length: config.count }, (_, index) => {
    const bucketStart = config.add(config.start, index - config.count + 1);

    return {
      key: bucketStart.toISOString(),
      date: bucketStart,
      label: config.format(bucketStart),
      totalRevenue: 0,
      sellerCommissionRevenue: 0,
      courierCommissionRevenue: 0,
    };
  });

  const bucketMap = new Map(buckets.map((bucket) => [bucket.key, bucket]));

  for (const order of orders) {
    const bucketDate = config.startOf(order.createdAt);
    const bucket = bucketMap.get(bucketDate.toISOString());

    if (!bucket) {
      continue;
    }

    const sellerCommission = Math.round(
      (order.totalPrice * commissions.shopCommissionPercent) / 100,
    );
    const courierCommission = Math.round(
      (order.deliveryPrice * commissions.courierCommissionPercent) / 100,
    );

    bucket.sellerCommissionRevenue += sellerCommission;
    bucket.courierCommissionRevenue += courierCommission;
    bucket.totalRevenue += sellerCommission + courierCommission;
  }

  return buckets.map(({ label, totalRevenue, sellerCommissionRevenue, courierCommissionRevenue }) => ({
    label,
    totalRevenue,
    sellerCommissionRevenue,
    courierCommissionRevenue,
  }));
};

const getSettingWithHistory = async <T extends Prisma.InputJsonValue>(key: SettingKey, fallback: T) => {
  await prisma.adminSetting.upsert({
    where: { key },
    update: {},
    create: {
      key,
      value: fallback,
    },
  });

  const record = await prisma.adminSetting.findUniqueOrThrow({
    where: { key },
    include: {
      changes: {
        orderBy: {
          createdAt: 'desc',
        },
        take: 20,
      },
    },
  });

  return {
    current: record.value as T,
    history: mapHistory<T>(record.changes),
  };
};

const updateSettingWithHistory = async <T extends Prisma.InputJsonValue>(
  key: SettingKey,
  nextValue: T,
  actor = DEFAULT_ACTOR,
) => {
  const current = await prisma.adminSetting.findUnique({
    where: { key },
  });

  if (current && isSameJson(current.value, nextValue)) {
    return getSettingWithHistory<T>(key, nextValue);
  }

  await prisma.$transaction(async (tx) => {
    await tx.adminSetting.upsert({
      where: { key },
      update: {
        value: nextValue,
      },
      create: {
        key,
        value: nextValue,
      },
    });

    await tx.adminSettingChange.create({
      data: {
        settingKey: key,
        changedBy: actor,
        oldValue: current?.value ?? Prisma.JsonNull,
        newValue: nextValue,
      },
    });
  });

  broadcastAdminRefresh({
    kind: 'settings_updated',
    section: key,
    at: new Date().toISOString(),
  });

  return getSettingWithHistory<T>(key, nextValue);
};

export const adminSettingsService = {
  async getPricingSettings() {
    return getSettingWithHistory<PricingSettings>(SETTING_KEYS.pricing, DEFAULT_PRICING);
  },

  async updatePricingSettings(input: PricingSettings) {
    return updateSettingWithHistory<PricingSettings>(SETTING_KEYS.pricing, input);
  },

  async getCommissionSettings() {
    return getSettingWithHistory<CommissionSettings>(
      SETTING_KEYS.commissions,
      DEFAULT_COMMISSIONS,
    );
  },

  async updateCommissionSettings(input: CommissionSettings) {
    return updateSettingWithHistory<CommissionSettings>(SETTING_KEYS.commissions, input);
  },

  async getLimitSettings() {
    return getSettingWithHistory<LimitSettings>(SETTING_KEYS.limits, DEFAULT_LIMITS);
  },

  async updateLimitSettings(input: LimitSettings) {
    return updateSettingWithHistory<LimitSettings>(SETTING_KEYS.limits, input);
  },

  async getPaymentMethodSettings() {
    return getSettingWithHistory<PaymentMethodSettings>(
      SETTING_KEYS.paymentMethods,
      DEFAULT_PAYMENT_METHODS,
    );
  },

  async updatePaymentMethodSettings(input: PaymentMethodSettings) {
    return updateSettingWithHistory<PaymentMethodSettings>(
      SETTING_KEYS.paymentMethods,
      input,
    );
  },

  async listCategories() {
    const categories = await prisma.category.findMany({
      include: {
        _count: {
          select: {
            products: true,
            shops: true,
          },
        },
      },
      orderBy: {
        nameUz: 'asc',
      },
    });

    return categories.map((category) => ({
      id: category.id,
      nameUz: category.nameUz,
      nameRu: category.nameRu,
      nameEn: category.nameEn,
      icon: category.icon,
      productsCount: category._count.products,
      shopsCount: category._count.shops,
    }));
  },

  async createCategory(input: {
    nameUz: string;
    nameRu: string;
    nameEn: string;
    icon: string;
  }) {
    const category = await prisma.category.create({
      data: input,
    });

    broadcastAdminRefresh({
      kind: 'category_created',
      categoryId: category.id,
      at: new Date().toISOString(),
    });

    return category;
  },

  async updateCategory(
    categoryId: string,
    input: {
      nameUz: string;
      nameRu: string;
      nameEn: string;
      icon: string;
    },
  ) {
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });

    if (!category) {
      throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }

    const updated = await prisma.category.update({
      where: { id: categoryId },
      data: input,
    });

    broadcastAdminRefresh({
      kind: 'category_updated',
      categoryId,
      at: new Date().toISOString(),
    });

    return updated;
  },

  async deleteCategory(categoryId: string) {
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
      include: {
        _count: {
          select: {
            products: true,
            shops: true,
          },
        },
      },
    });

    if (!category) {
      throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }

    if (category._count.products > 0 || category._count.shops > 0) {
      throw new ApiError(
        409,
        'CATEGORY_IN_USE',
        `Kategoriya o'chirilmadi. Bog'liq mahsulotlar: ${category._count.products}, bog'liq dokonlar: ${category._count.shops}`,
      );
    }

    await prisma.category.delete({
      where: { id: categoryId },
    });

    broadcastAdminRefresh({
      kind: 'category_deleted',
      categoryId,
      at: new Date().toISOString(),
    });

    return { success: true };
  },

  async getFinanceReport() {
    const commissions = (
      await getSettingWithHistory<CommissionSettings>(
        SETTING_KEYS.commissions,
        DEFAULT_COMMISSIONS,
      )
    ).current;

    const [deliveredOrders, pendingTopupsCount, paymentJournal] = await Promise.all([
      prisma.order.findMany({
        where: {
          status: 'delivered',
        },
        select: {
          id: true,
          createdAt: true,
          totalPrice: true,
          deliveryPrice: true,
        },
        orderBy: {
          createdAt: 'asc',
        },
      }),
      prisma.balanceTopup.count({
        where: {
          status: BalanceTopupStatus.pending,
        },
      }),
      prisma.balanceTopup.findMany({
        include: {
          shop: {
            include: {
              owner: true,
            },
          },
          courier: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 50,
      }),
    ]);

    const sellerCommissions = deliveredOrders.reduce(
      (sum, order) => sum + Math.round((order.totalPrice * commissions.shopCommissionPercent) / 100),
      0,
    );
    const courierCommissions = deliveredOrders.reduce(
      (sum, order) =>
        sum + Math.round((order.deliveryPrice * commissions.courierCommissionPercent) / 100),
      0,
    );

    return {
      summary: {
        totalPlatformRevenue: sellerCommissions + courierCommissions,
        sellerCommissionRevenue: sellerCommissions,
        courierCommissionRevenue: courierCommissions,
        pendingTopupsCount,
      },
      charts: {
        daily: buildFinanceBuckets(deliveredOrders, commissions, 'daily'),
        weekly: buildFinanceBuckets(deliveredOrders, commissions, 'weekly'),
        monthly: buildFinanceBuckets(deliveredOrders, commissions, 'monthly'),
      },
      paymentJournal: paymentJournal.map((entry) => ({
        id: entry.id,
        amount: entry.amount,
        status: entry.status,
        createdAt: entry.createdAt.toISOString(),
        receiptUrl: entry.receiptUrl,
        actorType: entry.shopId ? 'shop' : 'courier',
        actorName: entry.shopId
          ? entry.shop
            ? `${entry.shop.name} • ${entry.shop.owner.firstName} ${entry.shop.owner.lastName}`.trim()
            : 'Dokon'
          : entry.courier
            ? `${entry.courier.firstName} ${entry.courier.lastName}`.trim()
            : 'Kuryer',
      })),
    };
  },

  async broadcastNotification(input: {
    audience: 'all' | 'couriers' | 'shops';
    title: string;
    message: string;
  }) {
    const recipientCount =
      input.audience === 'all'
        ? (
            await Promise.all([
              prisma.user.count(),
              prisma.shop.count(),
              prisma.courier.count(),
            ])
          ).reduce((sum, count) => sum + count, 0)
        : input.audience === 'shops'
          ? await prisma.shop.count()
          : await prisma.courier.count();

    const notification = await prisma.adminBroadcastNotification.create({
      data: {
        audience: input.audience,
        title: input.title,
        message: input.message,
        createdBy: DEFAULT_ACTOR,
      },
    });

    broadcastAdminRefresh({
      kind: 'broadcast_notification',
      audience: input.audience,
      at: notification.createdAt.toISOString(),
    });

    return {
      id: notification.id,
      audience: notification.audience,
      title: notification.title,
      message: notification.message,
      createdBy: notification.createdBy,
      createdAt: notification.createdAt.toISOString(),
      recipientCount,
    };
  },
};
