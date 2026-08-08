import type {
  ActiveOrdersResponse,
  AdminOrderDetailResponse,
  AdminOrdersResponse,
  AlertsResponse,
  AlertsHistoryResponse,
  AdminCategory,
  BroadcastNotificationPayload,
  BroadcastNotificationResponse,
  CommissionSettings,
  CommissionSettingsResponse,
  CourierReportsResponse,
  CourierDetail,
  CourierListItem,
  CustomerDetail,
  CustomerListItem,
  DashboardStatsResponse,
  FinanceReportResponse,
  LimitSettings,
  LimitSettingsResponse,
  PaginatedResponse,
  PricingSettings,
  PricingSettingsResponse,
  ReportsExportResponse,
  ReportSummaryResponse,
  SearchResult,
  ShopReportsResponse,
  ShopDetail,
  ShopListItem,
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api';

const request = async <T>(path: string, init?: RequestInit) => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let message = `Request failed: ${response.status}`;

    try {
      const errorPayload = (await response.json()) as {
        message?: string;
        fields?: Record<string, string[]>;
      };

      if (errorPayload.message) {
        message = errorPayload.message;
      }

      const firstFieldError = Object.values(errorPayload.fields ?? {})[0]?.[0];
      if (firstFieldError) {
        message = `${message}. ${firstFieldError}`;
      }
    } catch {
      // Ignore malformed error bodies and keep the HTTP fallback message.
    }

    throw new Error(message);
  }

  return (await response.json()) as T;
};

export const api = {
  getDashboardStats: () => request<DashboardStatsResponse>('/admin/dashboard/stats'),
  getActiveOrders: () => request<ActiveOrdersResponse>('/admin/orders/active'),
  getAlerts: () => request<AlertsResponse>('/admin/alerts'),
  searchUsers: (query: string) =>
    request<SearchResult[]>(`/admin/users/search?q=${encodeURIComponent(query)}`),
  toggleCourierBlock: (courierId: string) =>
    request<{ id: string; isBlocked: boolean; isOnline: boolean }>(
      `/admin/couriers/${courierId}/toggle-block`,
      {
        method: 'POST',
      },
    ),
  confirmTopup: (topupId: string, amount: number) =>
    request<{ id: string; status: string }>(`/admin/balance-topups/${topupId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ amount }),
    }),
  rejectTopup: (topupId: string) =>
    request<{ id: string; status: string }>(`/admin/balance-topups/${topupId}/reject`, {
      method: 'POST',
    }),
  getCustomers: (queryString: string) =>
    request<PaginatedResponse<CustomerListItem>>(`/admin/users${queryString}`),
  getCustomerDetail: (id: string) => request<CustomerDetail>(`/admin/users/${id}`),
  blockCustomer: (id: string, reason?: string) =>
    request<{ success: boolean }>(`/admin/users/${id}/block`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  unblockCustomer: (id: string) =>
    request<{ success: boolean }>(`/admin/users/${id}/unblock`, {
      method: 'POST',
    }),
  getShops: (queryString: string) =>
    request<PaginatedResponse<ShopListItem>>(`/admin/shops${queryString}`),
  getShopDetail: (id: string) => request<ShopDetail>(`/admin/shops/${id}`),
  blockShop: (id: string, reason?: string) =>
    request<{ success: boolean }>(`/admin/shops/${id}/block`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  unblockShop: (id: string) =>
    request<{ success: boolean }>(`/admin/shops/${id}/unblock`, {
      method: 'POST',
    }),
  getCouriers: (queryString: string) =>
    request<PaginatedResponse<CourierListItem>>(`/admin/couriers${queryString}`),
  getCourierDetail: (id: string) => request<CourierDetail>(`/admin/couriers/${id}`),
  blockCourier: (id: string, reason?: string) =>
    request<{ success: boolean }>(`/admin/couriers/${id}/block`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  unblockCourier: (id: string) =>
    request<{ success: boolean }>(`/admin/couriers/${id}/unblock`, {
      method: 'POST',
    }),
  getPricingSettings: () => request<PricingSettingsResponse>('/admin/settings/pricing'),
  updatePricingSettings: (payload: PricingSettings) =>
    request<PricingSettingsResponse>('/admin/settings/pricing', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getCommissionSettings: () => request<CommissionSettingsResponse>('/admin/settings/commissions'),
  updateCommissionSettings: (payload: CommissionSettings) =>
    request<CommissionSettingsResponse>('/admin/settings/commissions', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getLimitSettings: () => request<LimitSettingsResponse>('/admin/settings/limits'),
  updateLimitSettings: (payload: LimitSettings) =>
    request<LimitSettingsResponse>('/admin/settings/limits', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getPaymentMethods: () => request<{ current: { methods: string[] }; history: any[] }>('/admin/settings/payment-methods'),
  updatePaymentMethods: (methods: string[]) =>
    request<{ current: { methods: string[] }; history: any[] }>('/admin/settings/payment-methods', {
      method: 'PUT',
      body: JSON.stringify({ methods }),
    }),
  getCategories: () => request<AdminCategory[]>('/admin/categories'),
  createCategory: (payload: Pick<AdminCategory, 'nameUz' | 'nameRu' | 'nameEn' | 'icon'>) =>
    request<AdminCategory>('/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCategory: (
    id: string,
    payload: Pick<AdminCategory, 'nameUz' | 'nameRu' | 'nameEn' | 'icon'>,
  ) =>
    request<AdminCategory>(`/admin/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteCategory: (id: string) =>
    request<{ success: boolean }>(`/admin/categories/${id}`, {
      method: 'DELETE',
    }),
  getFinanceReport: () => request<FinanceReportResponse>('/admin/finance/report'),
  broadcastNotification: (payload: BroadcastNotificationPayload) =>
    request<BroadcastNotificationResponse>('/admin/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAdminOrders: (queryString: string) => request<AdminOrdersResponse>(`/admin/orders${queryString}`),
  getAdminOrderDetail: (id: string) => request<AdminOrderDetailResponse>(`/admin/orders/${id}`),
  getReportSummary: (queryString: string) =>
    request<ReportSummaryResponse>(`/admin/reports/summary${queryString}`),
  getShopReports: (queryString: string) =>
    request<ShopReportsResponse>(`/admin/reports/shops${queryString}`),
  getCourierReports: (queryString: string) =>
    request<CourierReportsResponse>(`/admin/reports/couriers${queryString}`),
  getAlertsHistory: (queryString: string) =>
    request<AlertsHistoryResponse>(`/admin/alerts/history${queryString}`),
  getReportsExport: (queryString: string) =>
    request<ReportsExportResponse>(`/admin/reports/export${queryString}`),
};

export const WS_BASE_URL = API_BASE_URL.replace('/api', '').replace(/^http/, 'ws');
