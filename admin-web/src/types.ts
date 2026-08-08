export type DashboardStatsResponse = {
  cards: {
    todayOrdersCount: number;
    todayGrossVolume: number;
    todayPlatformRevenue: number;
    activeUsers: number;
  };
  activeBreakdown: {
    clients: number;
    shops: number;
    couriers: number;
  };
  charts: {
    dailyOrders: Array<{
      label: string;
      orders: number;
      revenue: number;
      platformRevenue: number;
    }>;
    hourlyDistribution: Array<{
      label: string;
      orders: number;
    }>;
    categoryDistribution: Array<{
      name: string;
      orders: number;
    }>;
  };
  quickActions: {
    pendingTopupsCount: number;
  };
  generatedAt: string;
};

export type ActiveOrdersResponse = {
  orders: Array<{
    id: string;
    status: string;
    createdAt: string;
    durationMinutes: number;
    countdownSeconds: number;
    isProblematic: boolean;
    totalPrice: number;
    deliveryPrice: number;
    deliveryAddress: string;
    customer: {
      id: string;
      name: string;
      phone: string;
      latitude: number | null;
      longitude: number | null;
    };
    shop: {
      id: string;
      name: string;
      phone: string;
      addressText: string;
      latitude: number;
      longitude: number;
      category: string;
    };
    courier: {
      id: string;
      acceptedAt: string | null;
    } | null;
    items: Array<{
      id: string;
      name: string;
      quantity: number;
      price: number;
    }>;
    latestNotification: {
      type: string;
      message: string;
      createdAt: string;
    } | null;
    routeDistanceMeters: number | null;
    route: Array<{
      latitude: number;
      longitude: number;
    }>;
  }>;
  map: {
    shops: Array<{
      id: string;
      name: string;
      latitude: number;
      longitude: number;
      addressText: string;
      phone: string;
      category: string;
      isOnline: boolean;
    }>;
    couriers: Array<{
      id: string;
      name: string;
      latitude: number;
      longitude: number;
      phone: string;
      rating: number;
      updatedAt: string;
    }>;
  };
};

export type AlertsResponse = {
  alerts: Array<{
    id: string;
    severity: 'high' | 'medium';
    title: string;
    message: string;
    orderId: string | null;
  }>;
  summary: {
    overdueOrders: number;
    unresponsiveShops: number;
    delayedCouriers: number;
    cancelledLastHour: number;
    pendingTopups: number;
  };
  pendingTopups: Array<{
    id: string;
    amount: number;
    receiptUrl: string;
    status: string;
    shopId: string | null;
    courierId: string | null;
    createdAt: string;
  }>;
};

export type SearchResult = {
  id: string;
  entityId: string;
  type: 'client' | 'seller' | 'courier';
  name: string;
  phone: string;
  subtitle: string;
  isBlocked: boolean;
  canToggleBlock: boolean;
};

export type PaginatedResponse<T> = {
  items: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type CustomerListItem = {
  id: string;
  fullName: string;
  phone: string;
  createdAt: string;
  totalOrders: number;
  cancelledOrders: number;
  status: 'active' | 'blocked';
};

export type CustomerDetail = {
  profile: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    createdAt: string;
    isBlocked: boolean;
    blockReason: string | null;
  };
  addresses: Array<{
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    addressText: string;
    isDefault: boolean;
  }>;
  orders: Array<{
    id: string;
    createdAt: string;
    status: string;
    totalPrice: number;
    deliveryPrice: number;
    deliveryAddress: string;
    shopName: string | null;
    customerName: string | null;
    items: Array<{
      name: string;
      quantity: number;
      price: number;
    }>;
  }>;
};

export type ShopListItem = {
  id: string;
  ownerId: string;
  ownerName: string;
  shopName: string;
  category: string;
  phone: string;
  createdAt: string;
  totalSales: number;
  averageRating: number;
  balance: number;
  status: 'active' | 'blocked';
};

export type ShopDetail = {
  profile: {
    id: string;
    shopName: string;
    ownerName: string;
    phone: string;
    category: string;
    addressText: string;
    latitude: number;
    longitude: number;
    imageUrl: string | null;
    createdAt: string;
    isBlocked: boolean;
    blockReason: string | null;
  };
  products: Array<{
    id: string;
    name: string;
    category: string;
    price: number;
    weight: number;
    unit: string;
    isAvailable: boolean;
    imageUrl: string;
  }>;
  salesHistory: CustomerDetail['orders'];
  finance: {
    totalEarned: number;
    balance: number;
    paymentHistory: TopupRecord[];
  };
  topups: TopupRecord[];
};

export type CourierListItem = {
  id: string;
  fullName: string;
  phone: string;
  createdAt: string;
  totalDeliveries: number;
  averageRating: number;
  balance: number;
  currentStatus: 'online' | 'offline' | 'blocked';
};

export type CourierDetail = {
  profile: {
    id: string;
    fullName: string;
    phone: string;
    createdAt: string;
    rating: number;
    totalDeliveries: number;
    isOnline: boolean;
    isBlocked: boolean;
    blockReason: string | null;
  };
  currentLocation: {
    latitude: number;
    longitude: number;
    updatedAt: string;
  } | null;
  deliveries: Array<{
    id: string;
    acceptedAt: string;
    deliveredAt: string | null;
    status: string;
    shopName: string;
    deliveryAddress: string;
    deliveryPrice: number;
    totalPrice: number;
    items: Array<{
      name: string;
      quantity: number;
      price: number;
    }>;
  }>;
  finance: {
    totalEarned: number;
    balance: number;
    paymentHistory: TopupRecord[];
  };
  topups: TopupRecord[];
};

export type TopupRecord = {
  id: string;
  amount: number;
  receiptUrl: string;
  status: string;
  createdAt: string;
};

export type SettingsHistoryEntry<T> = {
  id: string;
  changedBy: string;
  createdAt: string;
  oldValue: T | null;
  newValue: T;
};

export type PricingSettings = {
  pricePerKm: number;
  minimumDeliveryPrice: number;
};

export type PricingSettingsResponse = {
  current: PricingSettings;
  history: SettingsHistoryEntry<PricingSettings>[];
};

export type CommissionSettings = {
  shopCommissionPercent: number;
  courierCommissionPercent: number;
};

export type CommissionSettingsResponse = {
  current: CommissionSettings;
  history: SettingsHistoryEntry<CommissionSettings>[];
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

export type LimitSettingsResponse = {
  current: LimitSettings;
  history: SettingsHistoryEntry<LimitSettings>[];
};

export type AdminCategory = {
  id: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  icon: string;
  productsCount: number;
  shopsCount: number;
};

export type FinanceChartPoint = {
  label: string;
  totalRevenue: number;
  sellerCommissionRevenue: number;
  courierCommissionRevenue: number;
};

export type FinanceReportResponse = {
  summary: {
    totalPlatformRevenue: number;
    sellerCommissionRevenue: number;
    courierCommissionRevenue: number;
    pendingTopupsCount: number;
  };
  charts: {
    daily: FinanceChartPoint[];
    weekly: FinanceChartPoint[];
    monthly: FinanceChartPoint[];
  };
  paymentJournal: Array<{
    id: string;
    amount: number;
    status: string;
    createdAt: string;
    receiptUrl: string;
    actorType: 'shop' | 'courier';
    actorName: string;
  }>;
};

export type BroadcastNotificationPayload = {
  audience: 'all' | 'couriers' | 'shops';
  title: string;
  message: string;
};

export type BroadcastNotificationResponse = {
  id: string;
  audience: 'all' | 'couriers' | 'shops';
  title: string;
  message: string;
  createdBy: string;
  createdAt: string;
  recipientCount: number;
};

export type AdminOrderListItem = {
  id: string;
  createdAt: string;
  customerName: string;
  shopName: string;
  courierName: string;
  itemsPreview: string;
  totalPrice: number;
  deliveryPrice: number;
  platformCommission: number;
  shopCommission: number;
  courierCommission: number;
  status: string;
  completedInMinutes: number | null;
  isProblematic: boolean;
};

export type AdminOrdersResponse = {
  items: AdminOrderListItem[];
  pagination: PaginatedResponse<unknown>['pagination'];
  filters: {
    shops: Array<{
      id: string;
      name: string;
    }>;
    couriers: Array<{
      id: string;
      name: string;
    }>;
  };
};

export type AdminOrderDetailResponse = {
  id: string;
  createdAt: string;
  status: string;
  statusLabel: string;
  totalPrice: number;
  deliveryPrice: number;
  platformCommission: {
    shopCommission: number;
    courierCommission: number;
    totalCommission: number;
  };
  completedInMinutes: number | null;
  isProblematic: boolean;
  customer: {
    id: string;
    fullName: string;
    phone: string;
    addressText: string;
    latitude: number | null;
    longitude: number | null;
  };
  shop: {
    id: string;
    name: string;
    ownerName: string;
    phone: string;
    category: string;
    addressText: string;
    latitude: number;
    longitude: number;
  };
  courier: {
    id: string;
    fullName: string;
    phone: string;
    rating: number;
    acceptedAt: string | null;
    deliveredAt: string | null;
    currentLocation: {
      latitude: number;
      longitude: number;
      updatedAt: string;
    } | null;
  } | null;
  items: Array<{
    id: string;
    productName: string;
    quantity: number;
    price: number;
    total: number;
  }>;
  route: {
    points: Array<{
      latitude: number;
      longitude: number;
    }>;
    distanceMeters: number | null;
  };
  timeline: Array<{
    id: string;
    status: string;
    label: string;
    createdAt: string;
    durationFromPreviousMinutes: number;
  }>;
  notificationResponses: Array<{
    id: string;
    type: string;
    message: string;
    response: string | null;
    createdAt: string;
  }>;
  rating: {
    shopRating: number | null;
    shopComment: string | null;
    courierRating: number | null;
    courierComment: string | null;
  } | null;
  issues: Array<{
    kind: string;
    severity: 'high' | 'medium';
    actor: string;
    happenedAt: string;
    whatHappened: string;
    resolution: string;
    resolvedAt: string | null;
  }>;
};

export type AlertsHistoryResponse = {
  items: Array<{
    id: string;
    orderId: string;
    type: string;
    severity: 'high' | 'medium';
    who: string;
    happenedAt: string;
    whatHappened: string;
    resolution: string;
    resolvedAt: string | null;
    shopName: string;
    courierName: string;
    customerName: string;
    status: string;
  }>;
  pagination: PaginatedResponse<unknown>['pagination'];
};

export type ReportSummaryResponse = {
  summary: {
    totalOrders: number;
    successfulOrders: number;
    cancelledOrders: number;
    successRate: number;
    cancelledRate: number;
    totalTurnover: number;
    platformRevenue: number;
    averageDeliveryMinutes: number;
    problematicOrders: number;
  };
  chart: Array<{
    label: string;
    orders: number;
    successful: number;
    cancelled: number;
    turnover: number;
    platformRevenue: number;
  }>;
  geography: {
    points: Array<{
      latitude: number;
      longitude: number;
      weight: number;
      label: string;
      ordersCount: number;
      turnover: number;
    }>;
    topAreas: Array<{
      label: string;
      ordersCount: number;
      turnover: number;
    }>;
  };
};

export type ShopReportsResponse = {
  best: Array<{
    id: string;
    shopName: string;
    ownerName: string;
    rating: number;
    ordersCount: number;
    deliveredOrders: number;
    cancelledOrders: number;
    turnover: number;
  }>;
  problematic: Array<{
    id: string;
    shopName: string;
    ownerName: string;
    rating: number;
    ordersCount: number;
    deliveredOrders: number;
    cancelledOrders: number;
    turnover: number;
  }>;
};

export type CourierReportsResponse = {
  best: Array<{
    id: string;
    fullName: string;
    deliveriesCount: number;
    assignedOrders: number;
    completedDurations: number[];
    delayWarnings: number;
    cancelledOrUndelivered: number;
    rating: number;
    earned: number;
    averageDeliveryMinutes: number;
  }>;
  problematic: Array<{
    id: string;
    fullName: string;
    deliveriesCount: number;
    assignedOrders: number;
    completedDurations: number[];
    delayWarnings: number;
    cancelledOrUndelivered: number;
    rating: number;
    earned: number;
    averageDeliveryMinutes: number;
  }>;
};

export type ReportsExportResponse = {
  generatedAt: string;
  sheets: Record<string, Record<string, unknown>[]>;
};
