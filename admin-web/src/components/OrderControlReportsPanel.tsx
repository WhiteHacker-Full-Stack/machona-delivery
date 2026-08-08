import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from 'react-leaflet';
import { Download, Eye, RefreshCw, TriangleAlert, X } from 'lucide-react';
import * as XLSX from 'xlsx';

import { api, WS_BASE_URL } from '../services/api';
import type {
  AdminOrderDetailResponse,
  AdminOrdersResponse,
  AlertsHistoryResponse,
  CourierReportsResponse,
  ReportSummaryResponse,
  ReportsExportResponse,
  ShopReportsResponse,
} from '../types';

type OrderFilters = {
  from: string;
  to: string;
  status: string;
  shopId: string;
  courierId: string;
  problematic: boolean;
  page: number;
  pageSize: number;
};

type ReportRange = {
  from: string;
  to: string;
};

type ExportMetric = 'summary' | 'orders' | 'shops' | 'couriers' | 'alerts';

const defaultCenter: [number, number] = [41.3111, 69.2797];
const money = new Intl.NumberFormat('uz-UZ');
const dateTime = new Intl.DateTimeFormat('uz-UZ', {
  dateStyle: 'short',
  timeStyle: 'short',
});

const statusLabels: Record<string, string> = {
  pending: 'Kutilmoqda',
  confirmed: 'Tasdiqlandi',
  preparing: 'Tayyorlanmoqda',
  finding_courier: 'Kuryer qidirilmoqda',
  courier_to_shop: 'Dokonga ketmoqda',
  courier_to_client: 'Mijozga ketmoqda',
  delivered: 'Yetkazildi',
  cancelled: 'Bekor qilingan',
  rejected: 'Rad etilgan',
};

const statusBadge = (status: string) => {
  if (status === 'delivered') {
    return 'bg-emerald-500/20 text-emerald-100 ring-emerald-500/30';
  }

  if (status === 'cancelled' || status === 'rejected') {
    return 'bg-brand-500/20 text-brand-100 ring-brand-500/30';
  }

  return 'bg-amber-500/20 text-amber-100 ring-amber-500/30';
};

const formatMoney = (value: number) => `${money.format(value)} so'm`;
const formatDateTime = (value: string) => dateTime.format(new Date(value));
const formatStatus = (value: string) => statusLabels[value] ?? value;

const toDateInput = (date: Date) => date.toISOString().slice(0, 10);
const getDefaultRange = () => {
  const today = new Date();
  const from = new Date(today);
  from.setDate(from.getDate() - 29);

  return {
    from: toDateInput(from),
    to: toDateInput(today),
  };
};

const createQueryString = (params: Record<string, string | number | boolean | undefined>) => {
  const search = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === '' || typeof value === 'undefined') {
      return;
    }

    search.set(key, String(value));
  });

  const query = search.toString();
  return query ? `?${query}` : '';
};

const createWorkbookFromSheets = (payload: ReportsExportResponse['sheets'], filename: string) => {
  const workbook = XLSX.utils.book_new();

  Object.entries(payload).forEach(([sheetName, rows]) => {
    const worksheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ info: 'Maʼlumot topilmadi' }]);
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  });

  XLSX.writeFile(workbook, filename);
};

const StatCard = ({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: string;
  hint: string;
  tone?: 'default' | 'success' | 'danger';
}) => (
  <div className="rounded-[26px] border border-white/10 bg-white/[0.03] p-4">
    <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
    <p
      className={`mt-2 text-3xl font-semibold ${
        tone === 'success' ? 'text-emerald-100' : tone === 'danger' ? 'text-brand-100' : 'text-white'
      }`}
    >
      {value}
    </p>
    <p className="mt-2 text-xs text-slate-400">{hint}</p>
  </div>
);

const Panel = ({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <section className="rounded-[32px] border border-white/10 bg-slate-900/80 p-6 shadow-panel backdrop-blur">
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold text-white">{title}</h2>
        {subtitle ? <p className="mt-1 text-sm text-slate-400">{subtitle}</p> : null}
      </div>
      {action}
    </div>
    {children}
  </section>
);

export function OrderControlReportsPanel() {
  const defaultRange = useMemo(() => getDefaultRange(), []);
  const [orderFilters, setOrderFilters] = useState<OrderFilters>({
    ...defaultRange,
    status: 'all',
    shopId: '',
    courierId: '',
    problematic: false,
    page: 1,
    pageSize: 15,
  });
  const [reportRange, setReportRange] = useState<ReportRange>(defaultRange);
  const [ordersData, setOrdersData] = useState<AdminOrdersResponse | null>(null);
  const [summary, setSummary] = useState<ReportSummaryResponse | null>(null);
  const [shopReports, setShopReports] = useState<ShopReportsResponse | null>(null);
  const [courierReports, setCourierReports] = useState<CourierReportsResponse | null>(null);
  const [alertsHistory, setAlertsHistory] = useState<AlertsHistoryResponse | null>(null);
  const [alertsPage, setAlertsPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<AdminOrderDetailResponse | null>(null);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingReports, setLoadingReports] = useState(false);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedMetrics, setSelectedMetrics] = useState<Record<ExportMetric, boolean>>({
    summary: true,
    orders: true,
    shops: true,
    couriers: true,
    alerts: true,
  });
  const refreshTimeoutRef = useRef<number | null>(null);

  const loadOrders = async () => {
    try {
      setLoadingOrders(true);
      const queryString = createQueryString({
        page: orderFilters.page,
        pageSize: orderFilters.pageSize,
        from: orderFilters.from,
        to: orderFilters.to,
        status: orderFilters.status !== 'all' ? orderFilters.status : undefined,
        shopId: orderFilters.shopId || undefined,
        courierId: orderFilters.courierId || undefined,
        problematic: orderFilters.problematic ? true : undefined,
      });
      const response = await api.getAdminOrders(queryString);
      setOrdersData(response);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Buyurtmalar yuklanmadi');
    } finally {
      setLoadingOrders(false);
    }
  };

  const loadReports = async () => {
    try {
      setLoadingReports(true);
      const queryString = createQueryString({
        from: reportRange.from,
        to: reportRange.to,
      });
      const [summaryResponse, shopResponse, courierResponse] = await Promise.all([
        api.getReportSummary(queryString),
        api.getShopReports(queryString),
        api.getCourierReports(queryString),
      ]);
      setSummary(summaryResponse);
      setShopReports(shopResponse);
      setCourierReports(courierResponse);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Hisobotlar yuklanmadi');
    } finally {
      setLoadingReports(false);
    }
  };

  const loadAlerts = async () => {
    try {
      setLoadingAlerts(true);
      const queryString = createQueryString({
        page: alertsPage,
        pageSize: 12,
        from: reportRange.from,
        to: reportRange.to,
      });
      const response = await api.getAlertsHistory(queryString);
      setAlertsHistory(response);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Muammolar jurnali yuklanmadi');
    } finally {
      setLoadingAlerts(false);
    }
  };

  const loadOrderDetail = async (orderId: string) => {
    try {
      setLoadingDetail(true);
      const response = await api.getAdminOrderDetail(orderId);
      setSelectedOrderDetail(response);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Buyurtma tafsiloti yuklanmadi');
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, [orderFilters]);

  useEffect(() => {
    void loadReports();
  }, [reportRange]);

  useEffect(() => {
    void loadAlerts();
  }, [reportRange, alertsPage]);

  useEffect(() => {
    if (!selectedOrderId) {
      setSelectedOrderDetail(null);
      return;
    }

    void loadOrderDetail(selectedOrderId);
  }, [selectedOrderId]);

  useEffect(() => {
    const socket = new WebSocket(`${WS_BASE_URL}/admin/realtime`);

    socket.onmessage = () => {
      if (refreshTimeoutRef.current) {
        window.clearTimeout(refreshTimeoutRef.current);
      }

      refreshTimeoutRef.current = window.setTimeout(() => {
        void Promise.all([loadOrders(), loadReports(), loadAlerts()]);
        if (selectedOrderId) {
          void loadOrderDetail(selectedOrderId);
        }
      }, 250);
    };

    return () => {
      socket.close();
      if (refreshTimeoutRef.current) {
        window.clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, [orderFilters, reportRange, alertsPage, selectedOrderId]);

  const handleExport = async () => {
    try {
      setExporting(true);
      const metrics = (Object.entries(selectedMetrics) as Array<[ExportMetric, boolean]>)
        .filter(([, enabled]) => enabled)
        .map(([metric]) => metric)
        .join(',');
      const queryString = createQueryString({
        from: reportRange.from,
        to: reportRange.to,
        metrics: metrics || undefined,
      });
      const response = await api.getReportsExport(queryString);
      createWorkbookFromSheets(
        response.sheets,
        `machona-reports-${reportRange.from}-${reportRange.to}.xlsx`,
      );
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : 'Eksport bajarilmadi');
    } finally {
      setExporting(false);
    }
  };

  const orderMapCenter: [number, number] = selectedOrderDetail
    ? selectedOrderDetail.customer.latitude !== null &&
      selectedOrderDetail.customer.longitude !== null
      ? [selectedOrderDetail.customer.latitude, selectedOrderDetail.customer.longitude]
      : [selectedOrderDetail.shop.latitude, selectedOrderDetail.shop.longitude]
    : defaultCenter;

  return (
    <>
      <section className="rounded-[32px] border border-white/10 bg-slate-900/80 p-6 shadow-panel backdrop-blur">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-brand-200/80">Buyurtmalar nazorati</p>
            <h2 className="mt-3 text-2xl font-semibold text-white">Orders control va to‘liq hisobotlar</h2>
            <p className="mt-2 max-w-3xl text-sm text-slate-400">
              Realtime buyurtmalar ro‘yxati, muammoli holatlar jurnali, rankinglar, geografik
              faollik va `.xlsx` eksport boshqaruvi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void Promise.all([loadOrders(), loadReports(), loadAlerts()]);
              if (selectedOrderId) {
                void loadOrderDetail(selectedOrderId);
              }
            }}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-white"
          >
            <RefreshCw className="h-4 w-4" />
            Yangilash
          </button>
        </div>
        {error ? (
          <div className="mt-4 rounded-2xl border border-brand-500/30 bg-brand-500/10 px-4 py-3 text-sm text-brand-100">
            {error}
          </div>
        ) : null}
      </section>

      <Panel
        title="Buyurtmalar ro'yxati"
        subtitle="Filter, detail modal va joriy ro‘yxat eksporti bilan"
        action={
          <button
            type="button"
            onClick={() => {
              const rows = ordersData?.items.map((item) => ({
                ID: item.id,
                Sana: formatDateTime(item.createdAt),
                Mijoz: item.customerName,
                Dokon: item.shopName,
                Kuryer: item.courierName,
                Mahsulotlar: item.itemsPreview,
                Jami: item.totalPrice,
                YetkazibBerish: item.deliveryPrice,
                PlatformaFoizi: item.platformCommission,
                Holat: formatStatus(item.status),
                YakunVaqtiMin: item.completedInMinutes ?? '',
              })) ?? [];
              createWorkbookFromSheets({ orders: rows }, `machona-orders-${orderFilters.from}-${orderFilters.to}.xlsx`);
            }}
            className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm text-white"
          >
            <Download className="h-4 w-4" />
            Jadvalni eksport qilish
          </button>
        }
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
          <input
            type="date"
            value={orderFilters.from}
            onChange={(event) => setOrderFilters((current) => ({ ...current, from: event.target.value, page: 1 }))}
            className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
          />
          <input
            type="date"
            value={orderFilters.to}
            onChange={(event) => setOrderFilters((current) => ({ ...current, to: event.target.value, page: 1 }))}
            className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
          />
          <select
            value={orderFilters.status}
            onChange={(event) => setOrderFilters((current) => ({ ...current, status: event.target.value, page: 1 }))}
            className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
          >
            <option value="all">Barcha statuslar</option>
            <option value="pending">Kutilmoqda</option>
            <option value="confirmed">Tasdiqlandi</option>
            <option value="preparing">Tayyorlanmoqda</option>
            <option value="finding_courier">Kuryer qidirilmoqda</option>
            <option value="courier_to_shop">Dokonga ketmoqda</option>
            <option value="courier_to_client">Mijozga ketmoqda</option>
            <option value="delivered">Yetkazildi</option>
            <option value="cancelled">Bekor qilingan</option>
            <option value="rejected">Rad etilgan</option>
          </select>
          <select
            value={orderFilters.shopId}
            onChange={(event) => setOrderFilters((current) => ({ ...current, shopId: event.target.value, page: 1 }))}
            className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
          >
            <option value="">Barcha dokonlar</option>
            {ordersData?.filters.shops.map((shop) => (
              <option key={shop.id} value={shop.id}>
                {shop.name}
              </option>
            ))}
          </select>
          <select
            value={orderFilters.courierId}
            onChange={(event) => setOrderFilters((current) => ({ ...current, courierId: event.target.value, page: 1 }))}
            className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
          >
            <option value="">Barcha kuryerlar</option>
            {ordersData?.filters.couriers.map((courier) => (
              <option key={courier.id} value={courier.id}>
                {courier.name}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white">
            <input
              type="checkbox"
              checked={orderFilters.problematic}
              onChange={(event) =>
                setOrderFilters((current) => ({ ...current, problematic: event.target.checked, page: 1 }))
              }
            />
            Faqat muammoli
          </label>
        </div>

        <div className="mt-5 overflow-hidden rounded-[28px] border border-white/10">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-white/10 text-left">
              <thead className="bg-white/[0.03]">
                <tr>
                  {['ID', 'Sana/Vaqt', 'Mijoz', 'Dokon', 'Kuryer', 'Mahsulotlar', 'Jami', 'Yetkazib', 'Platforma foizi', 'Holati', 'Vaqt', 'Amallar'].map((title) => (
                    <th key={title} className="px-4 py-4 text-xs uppercase tracking-wide text-slate-400">
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 bg-slate-950/40">
                {loadingOrders ? (
                  <tr>
                    <td colSpan={12} className="px-4 py-10 text-center text-sm text-slate-400">
                      Buyurtmalar yuklanmoqda...
                    </td>
                  </tr>
                ) : ordersData?.items.length ? (
                  ordersData.items.map((order) => (
                    <tr key={order.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-4 font-mono text-xs text-slate-300">{order.id}</td>
                      <td className="px-4 py-4 text-sm text-slate-200">{formatDateTime(order.createdAt)}</td>
                      <td className="px-4 py-4 text-sm text-slate-200">{order.customerName}</td>
                      <td className="px-4 py-4 text-sm text-slate-200">{order.shopName}</td>
                      <td className="px-4 py-4 text-sm text-slate-200">{order.courierName}</td>
                      <td className="px-4 py-4 text-sm text-slate-400">{order.itemsPreview}</td>
                      <td className="px-4 py-4 text-sm text-slate-100">{formatMoney(order.totalPrice)}</td>
                      <td className="px-4 py-4 text-sm text-slate-100">{formatMoney(order.deliveryPrice)}</td>
                      <td className="px-4 py-4 text-sm text-emerald-100">{formatMoney(order.platformCommission)}</td>
                      <td className="px-4 py-4 text-sm">
                        <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${statusBadge(order.status)}`}>
                          {formatStatus(order.status)}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-300">
                        {order.completedInMinutes !== null ? `${order.completedInMinutes} min` : 'Jarayonda'}
                        {order.isProblematic ? (
                          <span className="ml-2 inline-flex rounded-full bg-brand-500/20 px-2 py-1 text-[10px] text-brand-100">
                            Muammoli
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(order.id)}
                          className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-xs text-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Ko‘rish
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={12} className="px-4 py-10 text-center text-sm text-slate-400">
                      Natija topilmadi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-400">
            Jami {ordersData?.pagination.total ?? 0} ta yozuv • Sahifa {ordersData?.pagination.page ?? 1} / {ordersData?.pagination.totalPages ?? 1}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={(ordersData?.pagination.page ?? 1) <= 1}
              onClick={() => setOrderFilters((current) => ({ ...current, page: Math.max(1, current.page - 1) }))}
              className="rounded-full border border-white/10 px-4 py-2 text-sm text-white disabled:opacity-40"
            >
              Oldingi
            </button>
            <button
              type="button"
              disabled={(ordersData?.pagination.page ?? 1) >= (ordersData?.pagination.totalPages ?? 1)}
              onClick={() =>
                setOrderFilters((current) => ({
                  ...current,
                  page: Math.min(ordersData?.pagination.totalPages ?? current.page, current.page + 1),
                }))
              }
              className="rounded-full border border-white/10 px-4 py-2 text-sm text-white disabled:opacity-40"
            >
              Keyingi
            </button>
          </div>
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Panel title="Muammoli holatlar jurnali" subtitle="Vaqt oshishi, bekorlar, qabul qilinmagan va yetkazilmagan holatlar">
          <div className="space-y-3">
            {loadingAlerts ? (
              <div className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
                Jurnal yuklanmoqda...
              </div>
            ) : alertsHistory?.items.length ? (
              alertsHistory.items.map((item) => (
                <div key={item.id} className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <TriangleAlert
                        className={`mt-0.5 h-4 w-4 ${item.severity === 'high' ? 'text-brand-100' : 'text-amber-200'}`}
                      />
                      <div>
                        <p className="text-sm font-medium text-white">{item.whatHappened}</p>
                        <p className="mt-1 text-xs text-slate-400">
                          {item.customerName} • {item.shopName} • {item.courierName}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.who} • {formatDateTime(item.happenedAt)}
                        </p>
                      </div>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${statusBadge(item.status)}`}>
                      {formatStatus(item.status)}
                    </span>
                  </div>
                  <div className="mt-3 rounded-2xl bg-slate-950/50 px-3 py-2 text-xs text-slate-300">
                    Hal qilinishi: {item.resolution}
                    {item.resolvedAt ? ` • ${formatDateTime(item.resolvedAt)}` : ''}
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
                Muammoli holatlar topilmadi.
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-400">
              Jami {alertsHistory?.pagination.total ?? 0} ta holat • Sahifa {alertsHistory?.pagination.page ?? 1} / {alertsHistory?.pagination.totalPages ?? 1}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={alertsPage <= 1}
                onClick={() => setAlertsPage((current) => Math.max(1, current - 1))}
                className="rounded-full border border-white/10 px-4 py-2 text-sm text-white disabled:opacity-40"
              >
                Oldingi
              </button>
              <button
                type="button"
                disabled={alertsPage >= (alertsHistory?.pagination.totalPages ?? 1)}
                onClick={() => setAlertsPage((current) => current + 1)}
                className="rounded-full border border-white/10 px-4 py-2 text-sm text-white disabled:opacity-40"
              >
                Keyingi
              </button>
            </div>
          </div>
        </Panel>

        <Panel title="Eksport" subtitle="Tanlangan sana oralig‘i va ko‘rsatkichlar bo‘yicha `.xlsx`">
          <div className="grid gap-3 md:grid-cols-2">
            <input
              type="date"
              value={reportRange.from}
              onChange={(event) => setReportRange((current) => ({ ...current, from: event.target.value }))}
              className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
            />
            <input
              type="date"
              value={reportRange.to}
              onChange={(event) => setReportRange((current) => ({ ...current, to: event.target.value }))}
              className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
            />
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {(Object.keys(selectedMetrics) as ExportMetric[]).map((metric) => (
              <label
                key={metric}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white"
              >
                <input
                  type="checkbox"
                  checked={selectedMetrics[metric]}
                  onChange={(event) =>
                    setSelectedMetrics((current) => ({ ...current, [metric]: event.target.checked }))
                  }
                />
                {metric}
              </label>
            ))}
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Eksport qilinmoqda...' : 'To‘liq hisobotni eksport qilish'}
          </button>
        </Panel>
      </div>

      <Panel title="Umumiy hisobot" subtitle="Jami buyurtmalar, aylanma, daromad va geografik faollik">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <StatCard
            label="Jami buyurtmalar"
            value={money.format(summary?.summary.totalOrders ?? 0)}
            hint={`${summary?.summary.problematicOrders ?? 0} ta muammoli`}
          />
          <StatCard
            label="Muvaffaqiyatli"
            value={`${summary?.summary.successRate ?? 0}%`}
            hint={`${summary?.summary.successfulOrders ?? 0} ta yakunlangan`}
            tone="success"
          />
          <StatCard
            label="Bekor qilingan"
            value={`${summary?.summary.cancelledRate ?? 0}%`}
            hint={`${summary?.summary.cancelledOrders ?? 0} ta bekor/rad`}
            tone="danger"
          />
          <StatCard
            label="Jami aylanma"
            value={formatMoney(summary?.summary.totalTurnover ?? 0)}
            hint="Yakunlangan buyurtmalar summasi"
          />
          <StatCard
            label="Platforma daromadi"
            value={formatMoney(summary?.summary.platformRevenue ?? 0)}
            hint={`O‘rtacha ${summary?.summary.averageDeliveryMinutes ?? 0} min`}
          />
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-6">
            <div className="h-80 rounded-[28px] border border-white/10 bg-white/[0.03] p-4">
              {loadingReports ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">Hisobot chizilmoqda...</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={summary?.chart ?? []}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="label" stroke="#94a3b8" tickLine={false} axisLine={false} />
                    <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: 16,
                      }}
                    />
                    <Line type="monotone" dataKey="orders" stroke="#fb7185" strokeWidth={3} dot={false} />
                    <Line type="monotone" dataKey="platformRevenue" stroke="#34d399" strokeWidth={3} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="h-80 rounded-[28px] border border-white/10 bg-white/[0.03] p-4">
              {loadingReports ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">Daromad histogrammasi yuklanmoqda...</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary?.chart ?? []}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="label" stroke="#94a3b8" tickLine={false} axisLine={false} />
                    <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: 16,
                      }}
                    />
                    <Bar dataKey="turnover" fill="#38bdf8" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="platformRevenue" fill="#34d399" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="h-80 overflow-hidden rounded-[28px] border border-white/10">
              <MapContainer center={defaultCenter} zoom={11} scrollWheelZoom className="h-full w-full">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {summary?.geography.points.map((point) => (
                  <CircleMarker
                    key={`${point.latitude}-${point.longitude}`}
                    center={[point.latitude, point.longitude]}
                    radius={8 + point.weight * 3}
                    pathOptions={{
                      color: '#ef4444',
                      fillColor: '#f97316',
                      fillOpacity: 0.18 + Math.min(0.45, point.weight * 0.03),
                    }}
                  >
                    <Popup>
                      <div className="space-y-1 text-sm text-slate-900">
                        <p className="font-semibold">{point.label}</p>
                        <p>{point.ordersCount} ta buyurtma</p>
                        <p>{formatMoney(point.turnover)}</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}
              </MapContainer>
            </div>
            <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-4">
              <h3 className="text-sm font-medium text-white">Eng faol hududlar</h3>
              <div className="mt-3 space-y-2">
                {summary?.geography.topAreas.length ? (
                  summary.geography.topAreas.map((area) => (
                    <div key={area.label} className="rounded-2xl border border-white/10 bg-slate-950/50 p-3">
                      <p className="text-sm text-white">{area.label}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        {area.ordersCount} ta buyurtma • {formatMoney(area.turnover)}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
                    Faol hududlar topilmadi.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Dokonchilar reytingi" subtitle="Eng yaxshi va muammoli dokonchilar">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-white">Eng yaxshi dokonchilar</h3>
              {shopReports?.best.length ? (
                shopReports.best.map((shop) => (
                  <div key={shop.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <p className="text-sm font-medium text-white">{shop.shopName}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {shop.deliveredOrders} ta yetkazilgan • Reyting {shop.rating.toFixed(1)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{formatMoney(shop.turnover)}</p>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
                  Maʼlumot yo‘q.
                </div>
              )}
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-white">Muammoli dokonchilar</h3>
              {shopReports?.problematic.length ? (
                shopReports.problematic.map((shop) => (
                  <div key={shop.id} className="rounded-2xl border border-white/10 bg-brand-500/10 p-3">
                    <p className="text-sm font-medium text-white">{shop.shopName}</p>
                    <p className="mt-1 text-xs text-slate-300">
                      {shop.cancelledOrders} ta bekor/rad • {shop.ordersCount} ta jami
                    </p>
                    <p className="mt-1 text-xs text-slate-500">Reyting {shop.rating.toFixed(1)}</p>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
                  Maʼlumot yo‘q.
                </div>
              )}
            </div>
          </div>
        </Panel>

        <Panel title="Kuryerlar reytingi" subtitle="Eng yaxshi va muammoli kuryerlar">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-white">Eng yaxshi kuryerlar</h3>
              {courierReports?.best.length ? (
                courierReports.best.map((courier) => (
                  <div key={courier.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <p className="text-sm font-medium text-white">{courier.fullName}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {courier.deliveriesCount} ta yetkazish • Reyting {courier.rating.toFixed(1)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      O‘rtacha {courier.averageDeliveryMinutes} min • {formatMoney(courier.earned)}
                    </p>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
                  Maʼlumot yo‘q.
                </div>
              )}
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-white">Muammoli kuryerlar</h3>
              {courierReports?.problematic.length ? (
                courierReports.problematic.map((courier) => (
                  <div key={courier.id} className="rounded-2xl border border-white/10 bg-brand-500/10 p-3">
                    <p className="text-sm font-medium text-white">{courier.fullName}</p>
                    <p className="mt-1 text-xs text-slate-300">
                      {courier.cancelledOrUndelivered} ta muammo • {courier.delayWarnings} ta delay warning
                    </p>
                    <p className="mt-1 text-xs text-slate-500">Reyting {courier.rating.toFixed(1)}</p>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
                  Maʼlumot yo‘q.
                </div>
              )}
            </div>
          </div>
        </Panel>
      </div>

      {selectedOrderId ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 px-4 py-8">
          <div className="mx-auto max-w-6xl rounded-[32px] border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm uppercase tracking-[0.22em] text-brand-200/80">Buyurtma tafsiloti</p>
                <h3 className="mt-2 text-2xl font-semibold text-white">{selectedOrderId}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-white"
              >
                <X className="h-4 w-4" />
                Yopish
              </button>
            </div>

            {loadingDetail || !selectedOrderDetail ? (
              <div className="mt-6 rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-slate-400">
                Tafsilot yuklanmoqda...
              </div>
            ) : (
              <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                <div className="space-y-5">
                  <div className="grid gap-3 md:grid-cols-2">
                    <StatCard
                      label="Holati"
                      value={selectedOrderDetail.statusLabel}
                      hint={formatDateTime(selectedOrderDetail.createdAt)}
                      tone={selectedOrderDetail.isProblematic ? 'danger' : 'default'}
                    />
                    <StatCard
                      label="Yakun vaqti"
                      value={
                        selectedOrderDetail.completedInMinutes !== null
                          ? `${selectedOrderDetail.completedInMinutes} min`
                          : 'Jarayonda'
                      }
                      hint={selectedOrderDetail.isProblematic ? 'Muammoli buyurtma' : 'Normal oqim'}
                      tone={selectedOrderDetail.isProblematic ? 'danger' : 'success'}
                    />
                    <StatCard
                      label="Jami narx"
                      value={formatMoney(selectedOrderDetail.totalPrice)}
                      hint={`Yetkazib berish ${formatMoney(selectedOrderDetail.deliveryPrice)}`}
                    />
                    <StatCard
                      label="Platforma foizi"
                      value={formatMoney(selectedOrderDetail.platformCommission.totalCommission)}
                      hint={`Dokon ${formatMoney(selectedOrderDetail.platformCommission.shopCommission)} • Kuryer ${formatMoney(selectedOrderDetail.platformCommission.courierCommission)}`}
                      tone="success"
                    />
                  </div>

                  <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-4">
                    <h4 className="text-sm font-medium text-white">To‘liq ma’lumotlar</h4>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <div className="rounded-2xl bg-slate-950/50 p-3">
                        <p className="text-xs text-slate-400">Mijoz</p>
                        <p className="mt-1 text-sm text-white">{selectedOrderDetail.customer.fullName}</p>
                        <p className="mt-1 text-xs text-slate-500">{selectedOrderDetail.customer.phone}</p>
                        <p className="mt-1 text-xs text-slate-500">{selectedOrderDetail.customer.addressText}</p>
                      </div>
                      <div className="rounded-2xl bg-slate-950/50 p-3">
                        <p className="text-xs text-slate-400">Dokon</p>
                        <p className="mt-1 text-sm text-white">{selectedOrderDetail.shop.name}</p>
                        <p className="mt-1 text-xs text-slate-500">{selectedOrderDetail.shop.ownerName}</p>
                        <p className="mt-1 text-xs text-slate-500">{selectedOrderDetail.shop.addressText}</p>
                      </div>
                      <div className="rounded-2xl bg-slate-950/50 p-3 md:col-span-2">
                        <p className="text-xs text-slate-400">Kuryer</p>
                        <p className="mt-1 text-sm text-white">
                          {selectedOrderDetail.courier?.fullName ?? 'Tayinlanmagan'}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {selectedOrderDetail.courier
                            ? `${selectedOrderDetail.courier.phone} • Reyting ${selectedOrderDetail.courier.rating.toFixed(1)}`
                            : 'Hali biriktirilmagan'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="h-[360px] overflow-hidden rounded-[28px] border border-white/10">
                    <MapContainer center={orderMapCenter} zoom={12} scrollWheelZoom className="h-full w-full">
                      <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                      <CircleMarker
                        center={[selectedOrderDetail.shop.latitude, selectedOrderDetail.shop.longitude]}
                        radius={9}
                        pathOptions={{ color: '#22c55e', fillColor: '#22c55e', fillOpacity: 0.9 }}
                      >
                        <Popup>{selectedOrderDetail.shop.name}</Popup>
                      </CircleMarker>
                      {selectedOrderDetail.customer.latitude !== null && selectedOrderDetail.customer.longitude !== null ? (
                        <CircleMarker
                          center={[selectedOrderDetail.customer.latitude, selectedOrderDetail.customer.longitude]}
                          radius={9}
                          pathOptions={{ color: '#38bdf8', fillColor: '#38bdf8', fillOpacity: 0.9 }}
                        >
                          <Popup>{selectedOrderDetail.customer.addressText}</Popup>
                        </CircleMarker>
                      ) : null}
                      {selectedOrderDetail.courier?.currentLocation ? (
                        <CircleMarker
                          center={[
                            selectedOrderDetail.courier.currentLocation.latitude,
                            selectedOrderDetail.courier.currentLocation.longitude,
                          ]}
                          radius={8}
                          pathOptions={{ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.9 }}
                        >
                          <Popup>{selectedOrderDetail.courier.fullName}</Popup>
                        </CircleMarker>
                      ) : null}
                      {selectedOrderDetail.route.points.length >= 2 ? (
                        <Polyline
                          positions={selectedOrderDetail.route.points.map((point) => [point.latitude, point.longitude])}
                          pathOptions={{ color: '#38bdf8', weight: 4, opacity: 0.85 }}
                        />
                      ) : null}
                    </MapContainer>
                  </div>

                  <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-4">
                    <h4 className="text-sm font-medium text-white">Mahsulotlar</h4>
                    <div className="mt-3 space-y-2">
                      {selectedOrderDetail.items.map((item) => (
                        <div key={item.id} className="rounded-2xl bg-slate-950/50 p-3">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-sm text-white">{item.productName}</p>
                            <p className="text-sm text-slate-300">{formatMoney(item.total)}</p>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {item.quantity} x {formatMoney(item.price)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-4">
                    <h4 className="text-sm font-medium text-white">Timeline</h4>
                    <div className="mt-3 space-y-3">
                      {selectedOrderDetail.timeline.map((entry) => (
                        <div key={entry.id} className="rounded-2xl bg-slate-950/50 p-3">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-sm text-white">{entry.label}</p>
                            <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${statusBadge(entry.status)}`}>
                              {formatStatus(entry.status)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-400">{formatDateTime(entry.createdAt)}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            Oldingi bosqichdan: {entry.durationFromPreviousMinutes} min
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-4">
                    <h4 className="text-sm font-medium text-white">Foydalanuvchi javoblari</h4>
                    <div className="mt-3 space-y-2">
                      {selectedOrderDetail.notificationResponses.length ? (
                        selectedOrderDetail.notificationResponses.map((notification) => (
                          <div key={notification.id} className="rounded-2xl bg-slate-950/50 p-3">
                            <p className="text-sm text-white">{notification.message}</p>
                            <p className="mt-1 text-xs text-slate-400">
                              {notification.type} • {formatDateTime(notification.createdAt)}
                            </p>
                            {notification.response ? (
                              <p className="mt-1 text-xs text-slate-500">Javob: {notification.response}</p>
                            ) : null}
                          </div>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
                          Javoblar yo‘q.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-4">
                    <h4 className="text-sm font-medium text-white">Muammolar va yechimlar</h4>
                    <div className="mt-3 space-y-2">
                      {selectedOrderDetail.issues.length ? (
                        selectedOrderDetail.issues.map((issue) => (
                          <div key={`${issue.kind}-${issue.happenedAt}`} className="rounded-2xl bg-brand-500/10 p-3">
                            <p className="text-sm text-white">{issue.whatHappened}</p>
                            <p className="mt-1 text-xs text-slate-300">{issue.actor}</p>
                            <p className="mt-1 text-xs text-slate-500">{issue.resolution}</p>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
                          Muammo qayd etilmagan.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
