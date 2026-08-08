export type Locale = 'uz' | 'ru' | 'en';
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'preparing'
  | 'finding_courier'
  | 'courier_to_shop'
  | 'courier_to_client'
  | 'delivered'
  | 'cancelled';

export interface User {
  id: string;
  phone: string;
  firstName: string;
  lastName: string;
  createdAt: string;
}

export interface Address {
  id: string;
  userId: string;
  name: string;
  latitude: number;
  longitude: number;
  addressText: string;
  isDefault: boolean;
}

export interface AccountSnapshot {
  user: User;
  addresses: Address[];
  defaultAddress: Address | null;
}

export interface AuthResponse extends AccountSnapshot {
  token: string;
}

export interface Category {
  id: string;
  name: string;
}

export interface ShopSummary {
  id: string;
  name: string;
  addressText: string;
  latitude: number;
  longitude: number;
  rating: number;
  isOnline: boolean;
  categoryId: string;
  categoryName: string;
  imageUrl: string | null;
  distanceMeters: number;
  deliveryFee: number;
}

export interface Product {
  id: string;
  shopId: string;
  name: string;
  price: number;
  imageUrl: string;
  categoryId: string;
  categoryName?: string;
  weight: number;
  unit: string;
  description: string;
}

export interface ProductSearchResult extends Product {
  shop: {
    id: string;
    name: string;
    addressText: string;
    rating: number;
    imageUrl: string;
  };
  distanceMeters: number | null;
  deliveryFee: number | null;
}

export interface ProductGroup {
  categoryId: string;
  categoryName: string;
  products: Product[];
}

export interface ShopDetails {
  id: string;
  name: string;
  addressText: string;
  latitude: number;
  longitude: number;
  rating: number;
  categoryId: string;
  categoryName: string;
  imageUrl: string | null;
  distanceMeters: number | null;
  deliveryFee: number | null;
  productGroups: ProductGroup[];
}

export interface DeliveryAddressOption {
  id: string;
  label: string;
  addressText: string;
  latitude: number;
  longitude: number;
  source: 'saved' | 'current';
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface Courier {
  id: string;
  name: string;
  rating: number;
  phone: string;
}

export interface OrderHistoryEntry {
  id: string;
  status: OrderStatus;
  createdAt: string;
}

export interface OrderTrackingItem {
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

export interface OrderTracking {
  id: string;
  userId: string;
  shopId: string;
  status: OrderStatus;
  totalPrice: number;
  deliveryPrice: number;
  deliveryAddress: {
    label?: string | null;
    addressText: string;
    latitude: number | null;
    longitude: number | null;
  };
  createdAt: string;
  shop: {
    id: string;
    name: string;
    addressText: string;
    latitude: number;
    longitude: number;
    rating: number;
  };
  items: OrderTrackingItem[];
  courier: Courier | null;
  live: {
    estimatedWaitMinutes: number | null;
    estimatedArrivalMinutes: number | null;
    preparationProgress: number | null;
    courierLatitude: number | null;
    courierLongitude: number | null;
    rejectionMessage: string | null;
  };
  history: OrderHistoryEntry[];
  rating: {
    shopRating: number | null;
    shopComment?: string | null;
    courierRating: number | null;
    courierComment?: string | null;
  } | null;
}

export interface CreateOrderPayload {
  shopId: string;
  deliveryPrice: number;
  deliveryAddress: {
    label?: string;
    addressText: string;
    latitude: number;
    longitude: number;
  };
  items: Array<{
    productId: string;
    quantity: number;
  }>;
}

export interface SubmitRatingPayload {
  shopRating?: number;
  shopComment?: string;
  courierRating?: number;
  courierComment?: string;
}

export type OrderHistoryFilter = 'all' | 'completed' | 'cancelled';

export interface OrderHistorySummary {
  id: string;
  createdAt: string;
  status: OrderStatus;
  totalPrice: number;
  deliveryPrice: number;
  shop: {
    id: string;
    name: string;
  };
  items: Array<{
    id: string;
    quantity: number;
    productName: string;
  }>;
  courier: Courier | null;
  rating: {
    shopRating: number | null;
    courierRating: number | null;
  } | null;
}

export interface RegisterPayload {
  phone: string;
  firstName: string;
  lastName: string;
  address: {
    name: string;
    latitude: number;
    longitude: number;
    addressText: string;
    isDefault: boolean;
  };
}

export interface UpdateProfilePayload {
  phone: string;
  firstName: string;
  lastName: string;
}

export interface AddressPayload {
  name: string;
  addressText: string;
  latitude: number;
  longitude: number;
  isDefault?: boolean;
}

export interface AuthSession extends AuthResponse {
}

export type RootStackParamList = {
  Login: undefined;
  Register: { phone?: string } | undefined;
  Address: {
    phone: string;
    firstName: string;
    lastName: string;
  };
  Home: undefined;
  ShopDetails: {
    shopId: string;
  };
  Cart: undefined;
  Profile: undefined;
  Addresses: undefined;
  OrderHistory: undefined;
  OrderTracking: {
    orderId: string;
  };
};
