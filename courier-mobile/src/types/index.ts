export type Locale = 'uz' | 'ru' | 'en';
export type BalanceTopupStatus = 'pending' | 'confirmed';

export interface CourierProfile {
  id: string;
  phone: string;
  firstName: string;
  lastName: string;
  rating: number;
  totalDeliveries: number;
  isOnline: boolean;
  isBlocked: boolean;
  createdAt: string;
}

export interface CourierBalance {
  id: string;
  totalEarned: number;
  balance: number;
  updatedAt: string;
}

export interface CourierTopup {
  id: string;
  amount: number;
  receiptUrl: string;
  status: BalanceTopupStatus;
  createdAt: string;
}

export interface CourierLocationSnapshot {
  latitude: number;
  longitude: number;
  updatedAt: string;
}

export interface MapPoint {
  latitude: number;
  longitude: number;
}

export interface CourierLimitState {
  isWarning: boolean;
  isBlocked: boolean;
  warningLimit: number;
  blockLimit: number;
}

export interface CourierSnapshot {
  courier: CourierProfile;
  balance: CourierBalance;
  location: CourierLocationSnapshot | null;
  topups: CourierTopup[];
  limitState: CourierLimitState;
}

export interface CourierAuthResponse extends CourierSnapshot {
  token: string;
}

export interface CourierSession extends CourierAuthResponse {}

export interface CourierRegisterPayload {
  phone: string;
  firstName: string;
  lastName: string;
}

export interface CourierProfilePayload {
  firstName: string;
  lastName: string;
}

export interface CourierTopupPayload {
  amount: number;
  receiptUrl: string;
}

export type CourierWarningResponse = 'traffic' | '5_minutes' | 'other';
export type CourierOrderStatus =
  | 'finding_courier'
  | 'courier_to_shop'
  | 'courier_to_client'
  | 'delivered';
export type CourierOrderStage = 'to_shop' | 'pickup' | 'to_client' | 'delivered';

export interface CourierOrderItem {
  id: string;
  quantity: number;
  price: number;
  product: {
    id: string;
    name: string;
    imageUrl: string;
    weight: number;
    unit: string;
  };
}

export interface CourierOrderParty {
  id: string;
  name: string;
  phone: string;
}

export interface CourierOrderAddress {
  label?: string | null;
  addressText: string;
  latitude: number | null;
  longitude: number | null;
}

export interface CourierOffer {
  id: string;
  status: CourierOrderStatus;
  responseDeadlineAt: string;
  shop: {
    id: string;
    name: string;
    addressText: string;
    latitude: number;
    longitude: number;
    phone: string;
  };
  customer: CourierOrderParty;
  deliveryAddress: CourierOrderAddress;
  items: CourierOrderItem[];
  payout: {
    deliveryPrice: number;
    courierShare: number;
    platformFee: number;
  };
  distances: {
    courierToShopMeters: number | null;
    shopToClientMeters: number | null;
  };
}

export interface CourierOrderNotification {
  id: string;
  type: string;
  message: string;
  response: string | null;
  createdAt: string;
}

export interface CourierActiveOrder {
  id: string;
  status: CourierOrderStatus;
  stage: CourierOrderStage;
  createdAt: string;
  acceptedAt: string | null;
  deliveredAt: string | null;
  shop: {
    id: string;
    name: string;
    addressText: string;
    latitude: number;
    longitude: number;
    phone: string;
  };
  customer: CourierOrderParty;
  deliveryAddress: CourierOrderAddress;
  items: CourierOrderItem[];
  courier: {
    id: string;
    name: string;
    rating: number;
    phone: string;
  } | null;
  payout: {
    deliveryPrice: number;
    courierShare: number;
    platformFee: number;
  };
  distances: {
    courierToShopMeters: number | null;
    shopToClientMeters: number | null;
  };
  live: {
    courierLatitude: number | null;
    courierLongitude: number | null;
    estimatedArrivalMinutes: number | null;
    warningThresholdSeconds: number;
  };
  notifications: CourierOrderNotification[];
}

export interface CourierOrdersDashboard {
  responseLimitSeconds: number;
  warningThresholdSeconds: number;
  incomingOffer: CourierOffer | null;
  activeOrder: CourierActiveOrder | null;
}

export interface NearbyShopMarker {
  id: string;
  name: string;
  addressText: string;
  categoryName: string;
  latitude: number;
  longitude: number;
  rating: number;
  distanceMeters: number;
}

export interface CourierMapRoute {
  orderId: string;
  stage: CourierOrderStage;
  destinationType: 'shop' | 'customer';
  shop: CourierActiveOrder['shop'];
  customer: CourierActiveOrder['customer'];
  destination: {
    name: string;
    addressText: string;
    latitude: number | null;
    longitude: number | null;
    phone: string;
  };
  estimatedArrivalMinutes: number | null;
  distanceMeters: number | null;
  trail: MapPoint[];
}

export interface CourierMapSnapshot {
  backgroundTrackingActive: boolean;
  location: CourierLocationSnapshot | null;
  nearbyShops: NearbyShopMarker[];
  activeRoute: CourierMapRoute | null;
}

export type CourierReportRange = 'today' | 'week' | 'month';

export interface CourierDeliveryHistoryItem {
  id: string;
  dateTime: string;
  shopName: string;
  customerAddress: string;
  distanceMeters: number | null;
  deliveryPrice: number;
  courierShare: number;
  platformFee: number;
  status: 'delivered' | 'cancelled';
  customerRating: number | null;
  durationMinutes: number | null;
}

export interface CourierDeliveryHistoryResponse {
  range: CourierReportRange;
  deliveries: CourierDeliveryHistoryItem[];
}

export interface CourierStatsDailyBucket {
  label: string;
  deliveries: number;
  earned: number;
}

export interface CourierStatsResponse {
  range: CourierReportRange;
  summary: {
    totalDeliveries: number;
    totalEarned: number;
    averageRating: number;
    averageDeliveryMinutes: number | null;
  };
  daily: CourierStatsDailyBucket[];
  finance: {
    totalEarned: number;
    totalPlatformFee: number;
    currentBalance: number;
    paymentHistory: Array<{
      id: string;
      amount: number;
      status: BalanceTopupStatus;
      receiptUrl: string;
      createdAt: string;
    }>;
  };
}

export interface CourierBalanceHistoryResponse {
  range: CourierReportRange;
  currentBalance: number;
  operations: Array<{
    id: string;
    dateTime: string;
    type: 'platform_fee' | 'topup';
    amount: number;
    status: BalanceTopupStatus | 'confirmed';
    title: string;
  }>;
}

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Dashboard: undefined;
  ActiveOrder: undefined;
  Map: undefined;
  History: undefined;
  Stats: undefined;
  BalanceHistory: undefined;
};
