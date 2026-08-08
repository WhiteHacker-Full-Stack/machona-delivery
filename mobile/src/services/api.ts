import { API_BASE_URL } from '../constants/config';
import {
  AccountSnapshot,
  AddressPayload,
  AuthResponse,
  Category,
  CreateOrderPayload,
  Locale,
  OrderHistoryFilter,
  OrderHistorySummary,
  UpdateProfilePayload,
  ProductSearchResult,
  RegisterPayload,
  ShopDetails,
  ShopSummary,
  OrderTracking,
  SubmitRatingPayload,
} from '../types';

type ApiErrorPayload = {
  code?: string;
  message?: string;
  fields?: Record<string, string[]>;
};

export class ApiRequestError extends Error {
  code: string;
  fields?: Record<string, string[]>;

  constructor(code: string, message: string, fields?: Record<string, string[]>) {
    super(message);
    this.code = code;
    this.fields = fields;
  }
}

const request = async <T>(
  path: string,
  init: RequestInit,
  locale: Locale,
  token?: string,
): Promise<T> => {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Language': locale,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers ?? {}),
      },
    });

    const payload = (await response.json().catch(() => null)) as T & ApiErrorPayload;

    if (!response.ok) {
      throw new ApiRequestError(
        payload?.code ?? 'UNKNOWN_ERROR',
        payload?.message ?? 'Request failed',
        payload?.fields,
      );
    }

    return payload as T;
  } catch (error) {
    if (error instanceof ApiRequestError) {
      throw error;
    }

    throw new ApiRequestError('NETWORK_ERROR', 'Network request failed');
  }
};

const withQuery = (path: string, params: Record<string, string | number | undefined>) => {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (typeof value !== 'undefined' && value !== '') {
      query.append(key, String(value));
    }
  });

  const queryString = query.toString();
  return queryString ? `${path}?${queryString}` : path;
};

export const authApi = {
  login: (phone: string, locale: Locale) =>
    request<AuthResponse>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ phone }),
      },
      locale,
    ),
  register: (payload: RegisterPayload, locale: Locale) =>
    request<AuthResponse>(
      '/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
    ),
};

export const catalogApi = {
  getCategories: (locale: Locale) =>
    request<Category[]>(
      '/catalog/categories',
      { method: 'GET' },
      locale,
    ),
  getNearbyShops: (
    params: {
      latitude: number;
      longitude: number;
      radiusMeters: number;
      categoryId?: string;
    },
    locale: Locale,
  ) =>
    request<ShopSummary[]>(
      withQuery('/catalog/shops/nearby', params),
      { method: 'GET' },
      locale,
    ),
  searchProducts: (
    params: {
      query: string;
      latitude?: number;
      longitude?: number;
      categoryId?: string;
    },
    locale: Locale,
  ) =>
    request<ProductSearchResult[]>(
      withQuery('/catalog/products/search', params),
      { method: 'GET' },
      locale,
    ),
  getShopDetails: (
    shopId: string,
    params: {
      latitude?: number;
      longitude?: number;
    },
    locale: Locale,
  ) =>
    request<ShopDetails>(
      withQuery(`/catalog/shops/${shopId}`, params),
      { method: 'GET' },
      locale,
    ),
};

export const orderApi = {
  create: (payload: CreateOrderPayload, locale: Locale, token: string) =>
    request<OrderTracking>(
      '/orders',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  list: (filter: OrderHistoryFilter, locale: Locale, token: string) =>
    request<OrderHistorySummary[]>(
      withQuery('/orders', { filter }),
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  getById: (orderId: string, locale: Locale, token: string) =>
    request<OrderTracking>(
      `/orders/${orderId}`,
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  submitRating: (
    orderId: string,
    payload: SubmitRatingPayload,
    locale: Locale,
    token: string,
  ) =>
    request<OrderTracking>(
      `/orders/${orderId}/ratings`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
};

export const userApi = {
  getMe: (locale: Locale, token: string) =>
    request<AccountSnapshot>(
      '/users/me',
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  updateMe: (payload: UpdateProfilePayload, locale: Locale, token: string) =>
    request<AuthResponse>(
      '/users/me',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
};

export const addressApi = {
  list: (locale: Locale, token: string) =>
    request<AccountSnapshot>(
      '/addresses',
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  create: (payload: AddressPayload, locale: Locale, token: string) =>
    request<AccountSnapshot>(
      '/addresses',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  update: (addressId: string, payload: AddressPayload, locale: Locale, token: string) =>
    request<AccountSnapshot>(
      `/addresses/${addressId}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  remove: (addressId: string, locale: Locale, token: string) =>
    request<AccountSnapshot>(
      `/addresses/${addressId}`,
      {
        method: 'DELETE',
      },
      locale,
      token,
    ),
  setDefault: (addressId: string, locale: Locale, token: string) =>
    request<AccountSnapshot>(
      `/addresses/${addressId}/default`,
      {
        method: 'PATCH',
      },
      locale,
      token,
    ),
};
