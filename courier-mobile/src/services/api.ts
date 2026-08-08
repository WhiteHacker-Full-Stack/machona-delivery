import { API_BASE_URL } from '../constants/config';
import {
  CourierActiveOrder,
  CourierAuthResponse,
  CourierBalanceHistoryResponse,
  CourierDeliveryHistoryResponse,
  CourierMapSnapshot,
  CourierOrdersDashboard,
  CourierProfilePayload,
  CourierReportRange,
  CourierSession,
  CourierSnapshot,
  CourierStatsResponse,
  CourierTopupPayload,
  CourierWarningResponse,
  Locale,
} from '../types';

type ApiErrorPayload = {
  code?: string;
  message?: string;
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

export const courierAuthApi = {
  login: (phone: string, locale: Locale) =>
    request<CourierAuthResponse>(
      '/courier/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ phone }),
      },
      locale,
    ),
  register: (payload: { phone: string; firstName: string; lastName: string }, locale: Locale) =>
    request<CourierAuthResponse>(
      '/courier/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
    ),
};

export const courierApi = {
  getMe: (locale: Locale, token: string) =>
    request<CourierSnapshot>(
      '/courier/me',
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  updateProfile: (payload: CourierProfilePayload, locale: Locale, token: string) =>
    request<CourierSnapshot>(
      '/courier/profile',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  updateStatus: (isOnline: boolean, locale: Locale, token: string) =>
    request<CourierSnapshot>(
      '/courier/status',
      {
        method: 'PATCH',
        body: JSON.stringify({ isOnline }),
      },
      locale,
      token,
    ),
  updateLocation: (
    payload: {
      latitude: number;
      longitude: number;
    },
    locale: Locale,
    token: string,
  ) =>
    request<CourierSnapshot>(
      '/courier/location',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  createTopup: (payload: CourierTopupPayload, locale: Locale, token: string) =>
    request<CourierSnapshot>(
      '/courier/topups',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  getOrdersDashboard: (locale: Locale, token: string) =>
    request<CourierOrdersDashboard>(
      '/courier/orders/dashboard',
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  acceptOrder: (orderId: string, locale: Locale, token: string) =>
    request<CourierActiveOrder>(
      `/courier/orders/${orderId}/accept`,
      {
        method: 'POST',
      },
      locale,
      token,
    ),
  skipOrder: (orderId: string, reason: string | undefined, locale: Locale, token: string) =>
    request<CourierOrdersDashboard>(
      `/courier/orders/${orderId}/skip`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
      locale,
      token,
    ),
  markArrived: (orderId: string, locale: Locale, token: string) =>
    request<CourierActiveOrder>(
      `/courier/orders/${orderId}/arrived`,
      {
        method: 'POST',
      },
      locale,
      token,
    ),
  markPickedUp: (orderId: string, locale: Locale, token: string) =>
    request<CourierActiveOrder>(
      `/courier/orders/${orderId}/picked-up`,
      {
        method: 'POST',
      },
      locale,
      token,
    ),
  markDelivered: (orderId: string, locale: Locale, token: string) =>
    request<CourierOrdersDashboard>(
      `/courier/orders/${orderId}/delivered`,
      {
        method: 'POST',
      },
      locale,
      token,
    ),
  sendWarning: (
    orderId: string,
    payload: {
      response: CourierWarningResponse;
      message?: string;
    },
    locale: Locale,
    token: string,
  ) =>
    request<CourierActiveOrder>(
      `/courier/orders/${orderId}/warnings`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      locale,
      token,
    ),
  getMapOverview: (radiusMeters: number | undefined, locale: Locale, token: string) =>
    request<CourierMapSnapshot>(
      `/courier/map${typeof radiusMeters === 'number' ? `?radiusMeters=${radiusMeters}` : ''}`,
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  getDeliveryHistory: (range: CourierReportRange, locale: Locale, token: string) =>
    request<CourierDeliveryHistoryResponse>(
      `/courier/history?range=${range}`,
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  getStats: (range: CourierReportRange, locale: Locale, token: string) =>
    request<CourierStatsResponse>(
      `/courier/stats?range=${range}`,
      {
        method: 'GET',
      },
      locale,
      token,
    ),
  getBalanceHistory: (range: CourierReportRange, locale: Locale, token: string) =>
    request<CourierBalanceHistoryResponse>(
      `/courier/balance-history?range=${range}`,
      {
        method: 'GET',
      },
      locale,
      token,
    ),
};

export const mergeSessionSnapshot = (
  session: CourierSession,
  snapshot: CourierSnapshot,
): CourierSession => ({
  ...session,
  ...snapshot,
});
