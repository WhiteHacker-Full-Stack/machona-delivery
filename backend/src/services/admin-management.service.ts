import { BalanceTopupStatus } from '@prisma/client';

import { prisma } from '../config/prisma';
import { ApiError } from '../utils/api-error';
import { broadcastAdminRefresh } from './realtime.service';

type EntityStatusFilter = 'all' | 'active' | 'blocked';
type BalanceFilter = 'all' | 'negative' | 'positive';

type ListParams = {
  page: number;
  pageSize: number;
  query?: string;
  status?: EntityStatusFilter;
  balance?: BalanceFilter;
  from?: Date | null;
  to?: Date | null;
};

const paginate = <T>(items: T[], page: number, pageSize: number) => {
  const total = items.length;
  const start = (page - 1) * pageSize;

  return {
    items: items.slice(start, start + pageSize),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
};

const normalizeSearch = (value?: string) => value?.trim().toLowerCase() ?? '';

const isWithinRange = (date: Date, from?: Date | null, to?: Date | null) => {
  if (from && date < from) {
    return false;
  }

  if (to && date > to) {
    return false;
  }

  return true;
};

const matchesSearch = (haystack: Array<string | null | undefined>, query: string) =>
  !query || haystack.some((value) => value?.toLowerCase().includes(query));

const mapTopup = (topup: {
  id: string;
  amount: number;
  receiptUrl: string;
  status: BalanceTopupStatus;
  createdAt: Date;
}) => ({
  id: topup.id,
  amount: topup.amount,
  receiptUrl: topup.receiptUrl,
  status: topup.status,
  createdAt: topup.createdAt.toISOString(),
});

const mapOrderSummary = (order: {
  id: string;
  createdAt: Date;
  status: string;
  totalPrice: number;
  deliveryPrice: number;
  deliveryAddress: string;
  shop?: {
    name: string;
  };
  user?: {
    firstName: string;
    lastName: string;
  };
  items: Array<{
    quantity: number;
    price: number;
    product: {
      name: string;
    };
  }>;
}) => ({
  id: order.id,
  createdAt: order.createdAt.toISOString(),
  status: order.status,
  totalPrice: order.totalPrice,
  deliveryPrice: order.deliveryPrice,
  deliveryAddress: order.deliveryAddress,
  shopName: order.shop?.name ?? null,
  customerName: order.user ? `${order.user.firstName} ${order.user.lastName}`.trim() : null,
  items: order.items.map((item) => ({
    name: item.product.name,
    quantity: item.quantity,
    price: item.price,
  })),
});

const getDateBounds = (from?: string, to?: string) => {
  const start = from ? new Date(from) : null;
  const end = to ? new Date(to) : null;

  return {
    from: start && !Number.isNaN(start.getTime()) ? start : null,
    to: end && !Number.isNaN(end.getTime()) ? end : null,
  };
};

const filterBalance = (balance: number, mode: BalanceFilter) => {
  if (mode === 'all') {
    return true;
  }

  if (mode === 'negative') {
    return balance < 0;
  }

  return balance >= 0;
};

export const adminManagementService = {
  getDateBounds,

  async listCustomers(params: ListParams) {
    const query = normalizeSearch(params.query);
    const users = await prisma.user.findMany({
      include: {
        orders: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const filtered = users
      .filter((user) => matchesSearch([user.id, user.firstName, user.lastName, user.phone], query))
      .filter((user) => (params.status === 'blocked' ? user.isBlocked : params.status === 'active' ? !user.isBlocked : true))
      .filter((user) => isWithinRange(user.createdAt, params.from, params.to))
      .map((user) => ({
        id: user.id,
        fullName: `${user.firstName} ${user.lastName}`.trim(),
        phone: user.phone,
        createdAt: user.createdAt.toISOString(),
        totalOrders: user.orders.length,
        cancelledOrders: user.orders.filter((order) => order.status === 'cancelled').length,
        status: user.isBlocked ? 'blocked' : 'active',
      }));

    return paginate(filtered, params.page, params.pageSize);
  },

  async getCustomerDetail(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        addresses: true,
        orders: {
          include: {
            shop: true,
            items: {
              include: {
                product: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    if (!user) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
    }

    return {
      profile: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        createdAt: user.createdAt.toISOString(),
        isBlocked: user.isBlocked,
        blockReason: user.blockReason,
      },
      addresses: user.addresses.map((address) => ({
        id: address.id,
        name: address.name,
        latitude: address.latitude,
        longitude: address.longitude,
        addressText: address.addressText,
        isDefault: address.isDefault,
      })),
      orders: user.orders.map((order) =>
        mapOrderSummary({
          ...order,
          shop: order.shop,
          items: order.items,
        }),
      ),
    };
  },

  async blockCustomer(userId: string, reason: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        isBlocked: true,
        blockReason: reason.trim(),
      },
    });

    broadcastAdminRefresh({
      kind: 'customer_blocked',
      userId,
      at: new Date().toISOString(),
    });
  },

  async unblockCustomer(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        isBlocked: false,
        blockReason: null,
      },
    });

    broadcastAdminRefresh({
      kind: 'customer_unblocked',
      userId,
      at: new Date().toISOString(),
    });
  },

  async listShops(params: ListParams) {
    const query = normalizeSearch(params.query);
    const shops = await prisma.shop.findMany({
      include: {
        owner: true,
        category: true,
        orders: true,
        balance: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const filtered = shops
      .filter((shop) =>
        matchesSearch([shop.id, shop.name, shop.owner.firstName, shop.owner.lastName, shop.owner.phone], query),
      )
      .filter((shop) => (params.status === 'blocked' ? shop.isBlocked : params.status === 'active' ? !shop.isBlocked : true))
      .filter((shop) => isWithinRange(shop.createdAt, params.from, params.to))
      .filter((shop) => filterBalance(shop.balance?.balance ?? 0, params.balance ?? 'all'))
      .map((shop) => ({
        id: shop.id,
        ownerId: shop.ownerId,
        ownerName: `${shop.owner.firstName} ${shop.owner.lastName}`.trim(),
        shopName: shop.name,
        category: shop.category.nameUz,
        phone: shop.owner.phone,
        createdAt: shop.createdAt.toISOString(),
        totalSales: shop.orders
          .filter((order) => order.status === 'delivered')
          .reduce((sum, order) => sum + order.totalPrice, 0),
        averageRating: shop.rating,
        balance: shop.balance?.balance ?? 0,
        status: shop.isBlocked ? 'blocked' : 'active',
      }));

    return paginate(filtered, params.page, params.pageSize);
  },

  async getShopDetail(shopId: string) {
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      include: {
        owner: true,
        category: true,
        products: {
          include: {
            category: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
        orders: {
          include: {
            user: true,
            items: {
              include: {
                product: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
        balance: true,
        topups: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    if (!shop) {
      throw new ApiError(404, 'SHOP_NOT_FOUND', 'Shop not found');
    }

    return {
      profile: {
        id: shop.id,
        shopName: shop.name,
        ownerName: `${shop.owner.firstName} ${shop.owner.lastName}`.trim(),
        phone: shop.owner.phone,
        category: shop.category.nameUz,
        addressText: shop.addressText,
        latitude: shop.latitude,
        longitude: shop.longitude,
        imageUrl: shop.imageUrl,
        createdAt: shop.createdAt.toISOString(),
        isBlocked: shop.isBlocked,
        blockReason: shop.blockReason,
      },
      products: shop.products.map((product) => ({
        id: product.id,
        name: product.name,
        category: product.category.nameUz,
        price: product.price,
        weight: product.weight,
        unit: product.unit,
        isAvailable: product.isAvailable,
        imageUrl: product.imageUrl,
      })),
      salesHistory: shop.orders.map((order) =>
        mapOrderSummary({
          ...order,
          user: order.user,
          items: order.items,
        }),
      ),
      finance: {
        totalEarned: shop.balance?.totalEarned ?? 0,
        balance: shop.balance?.balance ?? 0,
        paymentHistory: shop.topups.map(mapTopup),
      },
      topups: shop.topups.map(mapTopup),
    };
  },

  async blockShop(shopId: string, reason: string) {
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      select: { id: true },
    });

    if (!shop) {
      throw new ApiError(404, 'SHOP_NOT_FOUND', 'Shop not found');
    }

    await prisma.shop.update({
      where: { id: shopId },
      data: {
        isBlocked: true,
        blockReason: reason.trim(),
        isOnline: false,
      },
    });

    broadcastAdminRefresh({
      kind: 'shop_blocked',
      shopId,
      at: new Date().toISOString(),
    });
  },

  async unblockShop(shopId: string) {
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      select: { id: true },
    });

    if (!shop) {
      throw new ApiError(404, 'SHOP_NOT_FOUND', 'Shop not found');
    }

    await prisma.shop.update({
      where: { id: shopId },
      data: {
        isBlocked: false,
        blockReason: null,
      },
    });

    broadcastAdminRefresh({
      kind: 'shop_unblocked',
      shopId,
      at: new Date().toISOString(),
    });
  },

  async listCouriers(params: ListParams) {
    const query = normalizeSearch(params.query);
    const couriers = await prisma.courier.findMany({
      include: {
        balance: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const filtered = couriers
      .filter((courier) =>
        matchesSearch([courier.id, courier.firstName, courier.lastName, courier.phone], query),
      )
      .filter((courier) =>
        params.status === 'blocked'
          ? courier.isBlocked
          : params.status === 'active'
            ? !courier.isBlocked
            : true,
      )
      .filter((courier) => isWithinRange(courier.createdAt, params.from, params.to))
      .filter((courier) => filterBalance(courier.balance?.balance ?? 0, params.balance ?? 'all'))
      .map((courier) => ({
        id: courier.id,
        fullName: `${courier.firstName} ${courier.lastName}`.trim(),
        phone: courier.phone,
        createdAt: courier.createdAt.toISOString(),
        totalDeliveries: courier.totalDeliveries,
        averageRating: courier.rating,
        balance: courier.balance?.balance ?? 0,
        currentStatus: courier.isBlocked ? 'blocked' : courier.isOnline ? 'online' : 'offline',
      }));

    return paginate(filtered, params.page, params.pageSize);
  },

  async getCourierDetail(courierId: string) {
    const courier = await prisma.courier.findUnique({
      where: { id: courierId },
      include: {
        location: true,
        balance: true,
        topups: {
          orderBy: {
            createdAt: 'desc',
          },
        },
        courierOrders: {
          include: {
            order: {
              include: {
                shop: true,
                items: {
                  include: {
                    product: true,
                  },
                },
              },
            },
          },
          orderBy: {
            acceptedAt: 'desc',
          },
        },
      },
    });

    if (!courier) {
      throw new ApiError(404, 'COURIER_NOT_FOUND', 'Courier not found');
    }

    return {
      profile: {
        id: courier.id,
        fullName: `${courier.firstName} ${courier.lastName}`.trim(),
        phone: courier.phone,
        createdAt: courier.createdAt.toISOString(),
        rating: courier.rating,
        totalDeliveries: courier.totalDeliveries,
        isOnline: courier.isOnline,
        isBlocked: courier.isBlocked,
        blockReason: courier.blockReason,
      },
      currentLocation: courier.location
        ? {
            latitude: courier.location.latitude,
            longitude: courier.location.longitude,
            updatedAt: courier.location.updatedAt.toISOString(),
          }
        : null,
      deliveries: courier.courierOrders.map((courierOrder) => ({
        id: courierOrder.order.id,
        acceptedAt: courierOrder.acceptedAt.toISOString(),
        deliveredAt: courierOrder.deliveredAt?.toISOString() ?? null,
        status: courierOrder.order.status,
        shopName: courierOrder.order.shop.name,
        deliveryAddress: courierOrder.order.deliveryAddress,
        deliveryPrice: courierOrder.order.deliveryPrice,
        totalPrice: courierOrder.order.totalPrice,
        items: courierOrder.order.items.map((item) => ({
          name: item.product.name,
          quantity: item.quantity,
          price: item.price,
        })),
      })),
      finance: {
        totalEarned: courier.balance?.totalEarned ?? 0,
        balance: courier.balance?.balance ?? 0,
        paymentHistory: courier.topups.map(mapTopup),
      },
      topups: courier.topups.map(mapTopup),
    };
  },

  async blockCourier(courierId: string, reason: string) {
    const courier = await prisma.courier.findUnique({
      where: { id: courierId },
      select: { id: true },
    });

    if (!courier) {
      throw new ApiError(404, 'COURIER_NOT_FOUND', 'Courier not found');
    }

    await prisma.courier.update({
      where: { id: courierId },
      data: {
        isBlocked: true,
        blockReason: reason.trim(),
        isOnline: false,
      },
    });

    broadcastAdminRefresh({
      kind: 'courier_blocked',
      courierId,
      at: new Date().toISOString(),
    });
  },

  async unblockCourier(courierId: string) {
    const courier = await prisma.courier.findUnique({
      where: { id: courierId },
      select: { id: true },
    });

    if (!courier) {
      throw new ApiError(404, 'COURIER_NOT_FOUND', 'Courier not found');
    }

    await prisma.courier.update({
      where: { id: courierId },
      data: {
        isBlocked: false,
        blockReason: null,
      },
    });

    broadcastAdminRefresh({
      kind: 'courier_unblocked',
      courierId,
      at: new Date().toISOString(),
    });
  },

  async rejectBalanceTopup(topupId: string) {
    const topup = await prisma.balanceTopup.findUnique({
      where: { id: topupId },
    });

    if (!topup) {
      throw new ApiError(404, 'TOPUP_NOT_FOUND', 'Topup request not found');
    }

    await prisma.balanceTopup.update({
      where: { id: topupId },
      data: {
        status: BalanceTopupStatus.rejected,
      },
    });

    broadcastAdminRefresh({
      kind: 'topup_rejected',
      topupId,
      at: new Date().toISOString(),
    });

    return {
      id: topupId,
      status: BalanceTopupStatus.rejected,
    };
  },
};
