import { API_BASE_URL } from '../constants/config';
import {
  Category,
  Locale,
  SellerAuthResponse,
  SellerStatsRange,
  SellerStatsReport,
  SellerStatsSummary,
  SellerHistoryRange,
  SellerOrderDetails,
  SellerOrdersDashboard,
  SellerProfilePayload,
  SellerProduct,
  SellerProductPayload,
  SellerProductsResponse,
  SellerSession,
  SellerSnapshot,
  SellerTopupPayload,
} from '../types';

type ApiErrorPayload = {
  code?: string;
  message?: string;
  fields?: Record<string, string[]>;
};

export class ApiRequestError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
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

export const catalogApi = {
  getCategories: (locale: Locale) =>
    request<Category[]>(
      '/catalog/categories',
      {
        method: 'GET',
      },
      locale,
    ),
  getPaymentMethods: (locale: Locale) =>
    request<string[]>(
      '/catalog/payment-methods',
      {
        method: 'GET',
      },
      locale,
    ),
};

export const sellerAuthApi = {
  login: (phone: string, locale: Locale) =>
    request<SellerAuthResponse>(
      '/seller/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ phone }),
      },
      locale,
    ),
  register: (payload: {
    phone: string;
    firstName: string;
    lastName: string;
    shopName: string;
    categoryId: string;
    addressText: string;
    latitude: number;
    longitude: number;
  }, locale: Locale) =>
    request<SellerAuthResponse>(
      '/seller/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
    ),
};

export const sellerApi = {
  getMe: (locale: Locale, token: string) =>
    request<SellerSnapshot>(
      '/seller/me',
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  updateProfile: (payload: SellerProfilePayload, locale: Locale, token: string) =>
    request<SellerSnapshot>(
      '/seller/profile',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  createTopup: (payload: SellerTopupPayload, locale: Locale, token: string) =>
    request<{ id: string }>(
      '/seller/topups',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  listProducts: (
    params: {
      categoryId?: string;
      query?: string;
    },
    locale: Locale,
    token: string,
  ) => {
    const query = new URLSearchParams();

    if (params.categoryId) {
      query.append('categoryId', params.categoryId);
    }

    if (params.query?.trim()) {
      query.append('query', params.query.trim());
    }

    return request<SellerProductsResponse>(
      `/seller/products${query.toString() ? `?${query.toString()}` : ''}`,
      {
        method: 'GET',
      },
      locale,
      token,
    );
  },
  createProduct: (payload: SellerProductPayload, locale: Locale, token: string) =>
    request<SellerProduct>(
      '/seller/products',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  updateProduct: (
    productId: string,
    payload: SellerProductPayload,
    locale: Locale,
    token: string,
  ) =>
    request<SellerProduct>(
      `/seller/products/${productId}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  deleteProduct: (productId: string, locale: Locale, token: string) =>
    request<{ success: true }>(
      `/seller/products/${productId}`,
      {
        method: 'DELETE',
      },
      locale,
      token,
    ),
  setProductAvailability: (
    productId: string,
    isAvailable: boolean,
    locale: Locale,
    token: string,
  ) =>
    request<SellerProduct>(
      `/seller/products/${productId}/availability`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable }),
      },
      locale,
      token,
    ),
  bulkSetAvailability: (
    productIds: string[],
    isAvailable: boolean,
    locale: Locale,
    token: string,
  ) =>
    request<{ success: true; updatedCount: number }>(
      '/seller/products/bulk/availability',
      {
        method: 'PATCH',
        body: JSON.stringify({ productIds, isAvailable }),
      },
      locale,
      token,
    ),
  bulkDeleteProducts: (productIds: string[], locale: Locale, token: string) =>
    request<{ success: true; deletedCount: number }>(
      '/seller/products/bulk-delete',
      {
        method: 'POST',
        body: JSON.stringify({ productIds }),
      },
      locale,
      token,
    ),
  getOrdersDashboard: (range: SellerHistoryRange, locale: Locale, token: string) =>
    request<SellerOrdersDashboard>(
      `/seller/orders/dashboard?range=${range}`,
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  getOrderById: (orderId: string, locale: Locale, token: string) =>
    request<SellerOrderDetails>(
      `/seller/orders/${orderId}`,
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  confirmOrder: (
    orderId: string,
    payload: {
      estimatedMinutes?: number;
    },
    locale: Locale,
    token: string,
  ) =>
    request<SellerOrderDetails>(
      `/seller/orders/${orderId}/confirm`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  rejectOrder: (
    orderId: string,
    payload: {
      message?: string;
    },
    locale: Locale,
    token: string,
  ) =>
    request<SellerOrderDetails>(
      `/seller/orders/${orderId}/reject`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  sendOrderWarning: (
    orderId: string,
    payload: {
      response: '5_minutes' | '10_minutes' | 'other';
      message?: string;
    },
    locale: Locale,
    token: string,
  ) =>
    request<SellerOrderDetails>(
      `/seller/orders/${orderId}/warnings`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  markOrderReady: (orderId: string, locale: Locale, token: string) =>
    request<SellerOrderDetails>(
      `/seller/orders/${orderId}/ready`,
      {
        method: 'POST',
      },
      locale,
      token,
    ),
  getStatsSummary: (locale: Locale, token: string) =>
    request<SellerStatsSummary>(
      '/seller/stats/summary',
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  getStatsReport: (
    params: {
      range: SellerStatsRange;
      from?: string;
      to?: string;
    },
    locale: Locale,
    token: string,
  ) => {
    const query = new URLSearchParams();
    query.append('range', params.range);
    if (params.from) {
      query.append('from', params.from);
    }
    if (params.to) {
      query.append('to', params.to);
    }

    return request<SellerStatsReport>(
      `/seller/stats/report?${query.toString()}`,
      {
        method: 'GET',
      },
      locale,
      token,
    );
  },
};

export const mergeSessionSnapshot = (session: SellerSession, snapshot: SellerSnapshot): SellerSession => ({
  ...session,
  ...snapshot,
});
