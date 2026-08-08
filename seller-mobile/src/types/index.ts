export type Locale = 'uz' | 'ru' | 'en';

export interface Category {
  id: string;
  name: string;
}

export interface CategoryLocalized {
  id: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
}

export interface SellerOwner {
  id: string;
  phone: string;
  firstName: string;
  lastName: string;
  createdAt: string;
}

export interface SellerShop {
  id: string;
  name: string;
  categoryId: string;
  category: CategoryLocalized;
  latitude: number;
  longitude: number;
  addressText: string;
  imageUrl: string | null;
  isOnline: boolean;
  rating: number;
  createdAt: string;
}

export interface SellerBalance {
  id: string;
  totalEarned: number;
  balance: number;
  updatedAt: string;
}

export type BalanceTopupStatus = 'pending' | 'confirmed';
export type SellerStatsRange = 'today' | 'week' | 'month' | 'year' | 'custom';

export interface BalanceTopup {
  id: string;
  amount: number;
  receiptUrl: string;
  status: BalanceTopupStatus;
  createdAt: string;
}

export interface SellerStatsSummary {
  todayOrdersCount: number;
  todaySalesTotal: number;
  averageRating: number | null;
  currentBalance: number;
}

export interface SellerSalesPoint {
  label: string;
  total: number;
}

export interface SellerCategorySalesPoint {
  label: string;
  total: number;
}

export interface SellerProductStatItem {
  productId: string;
  name: string;
  quantity: number;
  revenue: number;
}

export interface SellerRatingComment {
  orderId: string;
  createdAt: string;
  customerName: string;
  rating: number | null;
  comment: string | null;
}

export interface SellerStatsReport {
  shopId: string;
  shopName: string;
  filter: {
    range: SellerStatsRange;
    from: string;
    to: string;
  };
  salesChart: {
    line: SellerSalesPoint[];
    bars: SellerCategorySalesPoint[];
  };
  orders: {
    total: number;
    successful: number;
    cancelled: number;
    rejected: number;
    averageFulfillmentMinutes: number | null;
  };
  products: {
    top: SellerProductStatItem[];
    low: SellerProductStatItem[];
  };
  finance: {
    totalEarned: number;
    platformFeePaid: number;
    currentBalance: number;
    paymentHistory: BalanceTopup[];
  };
  rating: {
    average: number | null;
    trend: Array<{
      label: string;
      average: number;
    }>;
    comments: SellerRatingComment[];
  };
}

export interface SellerSnapshot {
  owner: SellerOwner;
  shop: SellerShop;
  balance: SellerBalance;
  topups: BalanceTopup[];
}

export interface SellerAuthResponse extends SellerSnapshot {
  token: string;
}

export interface SellerSession extends SellerAuthResponse {}

export interface SellerRegisterPayload {
  phone: string;
  firstName: string;
  lastName: string;
  shopName: string;
  categoryId: string;
  addressText: string;
  latitude: number;
  longitude: number;
}

export interface SellerProfilePayload {
  shopName: string;
  categoryId: string;
  addressText: string;
  latitude: number;
  longitude: number;
  imageUrl?: string | null;
  isOnline: boolean;
}

export interface SellerTopupPayload {
  paymentMethod: string;
  receiptUrl: string;
  amount?: number;
}

export type ProductUnit = 'kg' | 'pcs' | 'liter' | 'gram';
export type SellerOrderStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'preparing'
  | 'finding_courier'
  | 'courier_to_shop'
  | 'courier_to_client'
  | 'delivered'
  | 'cancelled';

export interface SellerProduct {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  imageUrl: string;
  weight: number;
  unit: ProductUnit;
  description: string;
  isAvailable: boolean;
  createdAt: string;
}

export interface SellerProductGroup {
  categoryId: string;
  categoryName: string;
  count: number;
  products: SellerProduct[];
}

export interface SellerProductsResponse {
  shopId: string;
  totalProducts: number;
  groups: SellerProductGroup[];
}

export interface SellerProductPayload {
  imageUrl: string;
  name: string;
  categoryId: string;
  price: number;
  weight: number;
  unit: ProductUnit;
  description?: string;
  isAvailable: boolean;
}

export interface SellerOrderCustomer {
  id: string;
  name: string;
  phone: string;
}

export interface SellerOrderCourier {
  id: string;
  name: string;
  rating: number;
  phone: string;
}

export interface SellerOrderAddress {
  label?: string | null;
  addressText: string;
  latitude: number | null;
  longitude: number | null;
}

export interface SellerOrderLive {
  estimatedWaitMinutes: number | null;
  estimatedArrivalMinutes: number | null;
  preparationProgress: number | null;
  courierLatitude: number | null;
  courierLongitude: number | null;
  rejectionMessage: string | null;
  responseDeadlineAt: string | null;
  preparationDeadlineAt: string | null;
  isWarning: boolean;
}

export interface SellerOrderNotification {
  id: string;
  type: string;
  message: string;
  response: string | null;
  createdAt: string;
}

export interface SellerOrderItem {
  id: string;
  quantity: number;
  price: number;
  product: {
    id: string;
    name: string;
    imageUrl: string;
    weight: number;
    unit: ProductUnit;
  };
}

export interface SellerOrderDetails {
  id: string;
  status: SellerOrderStatus;
  createdAt: string;
  totalPrice: number;
  subtotalPrice: number;
  deliveryPrice: number;
  distanceMeters: number | null;
  customer: SellerOrderCustomer;
  shop: {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    addressText: string;
    rating: number;
  };
  deliveryAddress: SellerOrderAddress;
  items: SellerOrderItem[];
  courier: SellerOrderCourier | null;
  live: SellerOrderLive;
  notifications: SellerOrderNotification[];
  rating: {
    shopRating: number | null;
    courierRating: number | null;
  } | null;
}

export interface SellerOrdersDashboard {
  shopId: string;
  responseLimitSeconds: number;
  warningThresholdSeconds: number;
  pendingOrders: SellerOrderDetails[];
  activeOrders: SellerOrderDetails[];
  historyOrders: SellerOrderDetails[];
  stats: {
    totalOrders: number;
    averageRating: number | null;
  };
}

export type SellerHistoryRange = 'today' | 'week' | 'month';
export type SellerWarningResponse = '5_minutes' | '10_minutes' | 'other';

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Dashboard: undefined;
  Orders: undefined;
  Stats: undefined;
  Products: undefined;
  ProductEditor:
    | {
    productId?: string;
    initialProduct?: SellerProduct;
  }
    | undefined;
};
