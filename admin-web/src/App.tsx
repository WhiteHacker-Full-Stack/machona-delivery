import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import {
  AlertTriangle,
  BellRing,
  MapPinned,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRoundX,
  Wallet,
} from 'lucide-react';
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from 'react-leaflet';

import { EntityManagementPanel } from './components/EntityManagementPanel';
import { OrderControlReportsPanel } from './components/OrderControlReportsPanel';
import { SystemSettingsPanel } from './components/SystemSettingsPanel';
import { api, WS_BASE_URL } from './services/api';
import type { ActiveOrdersResponse, AlertsResponse, DashboardStatsResponse, SearchResult } from './types';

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
  courier_to_shop: 'Kuryer dokonga ketmoqda',
  courier_to_client: 'Kuryer mijozga ketmoqda',
  delivered: 'Yetkazildi',
  cancelled: 'Bekor qilingan',
  rejected: 'Rad etilgan',
};

const statusClasses: Record<string, string> = {
  pending: 'bg-amber-500/20 text-amber-100 ring-amber-500/30',
  confirmed: 'bg-emerald-500/20 text-emerald-100 ring-emerald-500/30',
  preparing: 'bg-emerald-500/20 text-emerald-100 ring-emerald-500/30',
  finding_courier: 'bg-sky-500/20 text-sky-100 ring-sky-500/30',
  courier_to_shop: 'bg-brand-500/20 text-rose-100 ring-brand-500/30',
  courier_to_client: 'bg-brand-500/20 text-rose-100 ring-brand-500/30',
  delivered: 'bg-emerald-500/20 text-emerald-100 ring-emerald-500/30',
  cancelled: 'bg-slate-500/20 text-slate-100 ring-slate-400/30',
  rejected: 'bg-brand-500/20 text-rose-100 ring-brand-500/30',
};

const defaultCenter: [number, number] = [41.3111, 69.2797];

const formatMoney = (value: number) => `${money.format(value)} so'm`;
const formatDistance = (value: number | null) => (value ? `${(value / 1000).toFixed(1)} km` : 'Noma’lum');
const formatCountdown = (seconds: number) => {
  const safeValue = Math.abs(seconds);
  const minutes = Math.floor(safeValue / 60);
  const restSeconds = safeValue % 60;
  const prefix = seconds < 0 ? '-' : '';
  return `${prefix}${minutes}:${restSeconds.toString().padStart(2, '0')}`;
};

const StatCard = ({
  title,
  value,
  hint,
  icon,
}: {
  title: string;
  value: string;
  hint: string;
  icon: ReactNode;
}) => (
  <div className="rounded-[28px] border border-white/10 bg-white/10 p-5 shadow-panel backdrop-blur">
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm text-slate-300">{title}</p>
        <p className="mt-3 text-3xl font-semibold tracking-tight text-white">{value}</p>
        <p className="mt-2 text-xs text-slate-400">{hint}</p>
      </div>
      <div className="rounded-2xl bg-brand-500/20 p-3 text-brand-100">{icon}</div>
    </div>
  </div>
);

const SectionCard = ({
  title,
  subtitle,
  children,
  action,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
}) => (
  <section className="rounded-[32px] border border-white/10 bg-slate-900/80 p-6 shadow-panel backdrop-blur">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold text-white">{title}</h2>
        {subtitle ? <p className="mt-1 text-sm text-slate-400">{subtitle}</p> : null}
      </div>
      {action}
    </div>
    {children}
  </section>
);

function App() {
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [activeOrders, setActiveOrders] = useState<ActiveOrdersResponse | null>(null);
  const [alerts, setAlerts] = useState<AlertsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [searchValue, setSearchValue] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [clockTick, setClockTick] = useState(Date.now());
  const [countdownBaseAt, setCountdownBaseAt] = useState(Date.now());
  const refreshTimeoutRef = useRef<number | null>(null);

  const loadDashboard = async (showLoader = false) => {
    try {
      setError(null);
      if (showLoader) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      const [statsData, activeOrdersData, alertsData] = await Promise.all([
        api.getDashboardStats(),
        api.getActiveOrders(),
        api.getAlerts(),
      ]);

      setStats(statsData);
      setActiveOrders(activeOrdersData);
      setAlerts(alertsData);
      setCountdownBaseAt(Date.now());
      if (!selectedOrderId && activeOrdersData.orders[0]) {
        setSelectedOrderId(activeOrdersData.orders[0].id);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Dashboard yuklanmadi');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboard(true);
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setClockTick(Date.now());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const socket = new WebSocket(`${WS_BASE_URL}/admin/realtime`);

    socket.onopen = () => {
      setRealtimeConnected(true);
    };

    socket.onclose = () => {
      setRealtimeConnected(false);
    };

    socket.onerror = () => {
      setRealtimeConnected(false);
    };

    socket.onmessage = () => {
      if (refreshTimeoutRef.current) {
        window.clearTimeout(refreshTimeoutRef.current);
      }

      refreshTimeoutRef.current = window.setTimeout(() => {
        loadDashboard();
      }, 250);
    };

    return () => {
      socket.close();
      if (refreshTimeoutRef.current) {
        window.clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const trimmed = searchValue.trim();

    if (trimmed.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    const timeoutId = window.setTimeout(async () => {
      try {
        setSearchLoading(true);
        const results = await api.searchUsers(trimmed);
        setSearchResults(results);
      } catch {
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [searchValue]);

  const selectedOrder =
    activeOrders?.orders.find((order) => order.id === selectedOrderId) ?? activeOrders?.orders[0] ?? null;

  const mapCenter =
    selectedOrder && selectedOrder.customer.latitude !== null && selectedOrder.customer.longitude !== null
      ? ([selectedOrder.customer.latitude, selectedOrder.customer.longitude] as [number, number])
      : activeOrders?.map.couriers[0]
        ? ([activeOrders.map.couriers[0].latitude, activeOrders.map.couriers[0].longitude] as [number, number])
        : defaultCenter;

  const handleToggleCourierBlock = async (result: SearchResult) => {
    try {
      setActionBusyId(result.id);
      await api.toggleCourierBlock(result.entityId);
      await loadDashboard();
      const updatedResults = await api.searchUsers(searchValue.trim());
      setSearchResults(updatedResults);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmTopup = async (topupId: string) => {
    const amountStr = window.prompt("Tasdiqlanadigan to'lov summasini kiriting (so'mda):");
    if (amountStr === null) return;
    const amount = parseInt(amountStr.replace(/[^\d]/g, ''), 10);
    if (isNaN(amount) || amount <= 0) {
      alert("Noto'g'ri summa kiritildi");
      return;
    }

    try {
      setActionBusyId(topupId);
      await api.confirmTopup(topupId, amount);
      await loadDashboard();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Tasdiqlash amali bajarilmadi');
    } finally {
      setActionBusyId(null);
    }
  };

  if (loading && !stats && !activeOrders && !alerts) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-200">
        <div className="rounded-full border border-brand-500/30 bg-brand-500/10 px-5 py-3 text-sm">
          Dashboard yuklanmoqda...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-grid bg-[size:22px_22px] px-4 py-6 text-slate-100 md:px-8">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <header className="rounded-[36px] border border-white/10 bg-gradient-to-r from-brand-900/80 via-slate-900/90 to-slate-900/90 p-6 shadow-panel">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.24em] text-brand-200/80">Machona Superadmin</p>
              <h1 className="mt-3 text-3xl font-semibold text-white lg:text-4xl">Bosh Dashboard</h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">
                Real vaqt buyurtmalar, online tarmoq, muammoli holatlar va platforma oqimi bitta
                markazda.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`rounded-full px-3 py-2 text-xs font-medium ${
                  realtimeConnected
                    ? 'bg-emerald-500/20 text-emerald-100'
                    : 'bg-amber-500/20 text-amber-100'
                }`}
              >
                {realtimeConnected ? 'Realtime ulangan' : 'Realtime uzilgan'}
              </span>
              <button
                type="button"
                onClick={() => loadDashboard()}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-sm text-white transition hover:bg-white/15"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                Yangilash
              </button>
            </div>
          </div>
          {error ? (
            <div className="mt-4 rounded-2xl border border-brand-500/30 bg-brand-500/10 px-4 py-3 text-sm text-brand-50">
              {error}
            </div>
          ) : null}
        </header>

        {stats ? (
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Bugungi buyurtmalar"
              value={money.format(stats.cards.todayOrdersCount)}
              hint={`${stats.activeBreakdown.clients} faol mijoz`}
              icon={<Package className="h-6 w-6" />}
            />
            <StatCard
              title="Bugungi aylanma"
              value={formatMoney(stats.cards.todayGrossVolume)}
              hint="Yakunlangan savdo summasi"
              icon={<Wallet className="h-6 w-6" />}
            />
            <StatCard
              title="Platforma daromadi"
              value={formatMoney(stats.cards.todayPlatformRevenue)}
              hint={`${stats.quickActions.pendingTopupsCount} ta tasdiq kutilmoqda`}
              icon={<ShieldCheck className="h-6 w-6" />}
            />
            <StatCard
              title="Faol foydalanuvchilar"
              value={money.format(stats.cards.activeUsers)}
              hint={`${stats.activeBreakdown.shops} dokon • ${stats.activeBreakdown.couriers} kuryer`}
              icon={<BellRing className="h-6 w-6" />}
            />
          </section>
        ) : null}

        <section className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
          <SectionCard
            title="Real vaqt xarita"
            subtitle="Online dokonlar, kuryerlar va faol buyurtmalar yo‘li"
            action={
              selectedOrder ? (
                <div className="rounded-full bg-white/10 px-4 py-2 text-xs text-slate-200">
                  Tanlangan buyurtma: {selectedOrder.shop.name}
                </div>
              ) : null
            }
          >
            <div className="h-[520px] overflow-hidden rounded-[28px] border border-white/10">
              <MapContainer center={mapCenter} zoom={12} scrollWheelZoom className="h-full w-full">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {activeOrders?.map.shops.map((shop) => (
                  <CircleMarker
                    key={`shop-${shop.id}`}
                    center={[shop.latitude, shop.longitude]}
                    radius={9}
                    pathOptions={{ color: '#22c55e', fillColor: '#22c55e', fillOpacity: 0.9 }}
                  >
                    <Popup>
                      <div className="space-y-1 text-sm text-slate-900">
                        <p className="font-semibold">{shop.name}</p>
                        <p>{shop.addressText}</p>
                        <p>{shop.phone}</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}
                {activeOrders?.map.couriers.map((courier) => (
                  <CircleMarker
                    key={`courier-${courier.id}`}
                    center={[courier.latitude, courier.longitude]}
                    radius={8}
                    pathOptions={{ color: '#dc2626', fillColor: '#ef4444', fillOpacity: 1 }}
                  >
                    <Popup>
                      <div className="space-y-1 text-sm text-slate-900">
                        <p className="font-semibold">{courier.name}</p>
                        <p>{courier.phone}</p>
                        <p>Reyting {courier.rating.toFixed(1)}</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}
                {activeOrders?.orders.map((order) => {
                  const isSelected = order.id === selectedOrder?.id;
                  return (
                    <Polyline
                      key={order.id}
                      positions={order.route.map((point) => [point.latitude, point.longitude])}
                      pathOptions={{
                        color: order.isProblematic ? '#f97316' : isSelected ? '#f43f5e' : '#38bdf8',
                        weight: isSelected ? 5 : 3,
                        opacity: 0.85,
                      }}
                    />
                  );
                })}
              </MapContainer>
            </div>
          </SectionCard>

          <SectionCard title="Faol buyurtmalar" subtitle="Muammoli timerlar qizilga o‘tadi">
            <div className="space-y-3">
              {activeOrders?.orders.length ? (
                activeOrders.orders.map((order) => {
                  const liveCountdown =
                    order.countdownSeconds - Math.round((clockTick - countdownBaseAt) / 1000);
                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => setSelectedOrderId(order.id)}
                      className={`w-full rounded-[24px] border p-4 text-left transition ${
                        selectedOrder?.id === order.id
                          ? 'border-brand-400/60 bg-brand-500/10'
                          : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-white">{order.shop.name}</p>
                            <span
                              className={`rounded-full px-2.5 py-1 text-[11px] ring-1 ${
                                statusClasses[order.status] ?? 'bg-white/10 text-white ring-white/10'
                              }`}
                            >
                              {statusLabels[order.status] ?? order.status}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-slate-300">{order.customer.name}</p>
                          <p className="mt-2 text-xs text-slate-400">
                            {order.items.map((item) => `${item.name} x${item.quantity}`).join(', ')}
                          </p>
                        </div>
                        <div className="text-right">
                          <p
                            className={`text-sm font-semibold ${
                              liveCountdown <= 0 ? 'text-orange-300' : 'text-slate-100'
                            }`}
                          >
                            {formatCountdown(liveCountdown)}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">{formatMoney(order.totalPrice)}</p>
                          <p className="mt-1 text-xs text-slate-500">{formatDistance(order.routeDistanceMeters)}</p>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between">
                        <p className="text-xs text-slate-500">
                          {order.latestNotification?.message ?? 'Oxirgi status yangilanishi kuzatilmoqda'}
                        </p>
                        <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-200">
                          Aralashuv
                        </span>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="rounded-[24px] border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
                  Hozircha faol buyurtma yo‘q.
                </div>
              )}
            </div>
          </SectionCard>
        </section>

        {stats ? (
          <section className="grid gap-6 xl:grid-cols-3">
            <SectionCard title="Kunlik buyurtmalar" subtitle="Oxirgi 30 kun">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={stats.charts.dailyOrders}>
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
                    <Line type="monotone" dataKey="orders" stroke="#f87171" strokeWidth={3} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
            <SectionCard title="Soatlik taqsimot" subtitle="Bugungi buyurtmalar oqimi">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.charts.hourlyDistribution}>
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
                    <Bar dataKey="orders" fill="#fb7185" radius={[10, 10, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
            <SectionCard title="Platforma daromadi" subtitle="Oxirgi 30 kun">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={stats.charts.dailyOrders}>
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
                    <Line
                      type="monotone"
                      dataKey="platformRevenue"
                      stroke="#34d399"
                      strokeWidth={3}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </section>
        ) : null}

        <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <SectionCard title="Muammoli holatlar paneli" subtitle="Vaqt limiti va bekorlar nazorati">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-[24px] border border-brand-500/20 bg-brand-500/10 p-4">
                <p className="text-sm text-brand-100">Vaqti oshgan buyurtmalar</p>
                <p className="mt-2 text-3xl font-semibold text-white">
                  {alerts?.summary.overdueOrders ?? 0}
                </p>
              </div>
              <div className="rounded-[24px] border border-orange-500/20 bg-orange-500/10 p-4">
                <p className="text-sm text-orange-100">Javob bermagan dokonchilar</p>
                <p className="mt-2 text-3xl font-semibold text-white">
                  {alerts?.summary.unresponsiveShops ?? 0}
                </p>
              </div>
              <div className="rounded-[24px] border border-amber-500/20 bg-amber-500/10 p-4">
                <p className="text-sm text-amber-100">Kechikkan kuryerlar</p>
                <p className="mt-2 text-3xl font-semibold text-white">
                  {alerts?.summary.delayedCouriers ?? 0}
                </p>
              </div>
              <div className="rounded-[24px] border border-slate-500/20 bg-slate-500/10 p-4">
                <p className="text-sm text-slate-100">Oxirgi 1 soat bekorlar</p>
                <p className="mt-2 text-3xl font-semibold text-white">
                  {alerts?.summary.cancelledLastHour ?? 0}
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {alerts?.alerts.length ? (
                alerts.alerts.slice(0, 8).map((alert) => (
                  <div
                    key={alert.id}
                    className={`rounded-[24px] border px-4 py-3 ${
                      alert.severity === 'high'
                        ? 'border-brand-500/20 bg-brand-500/10'
                        : 'border-amber-500/20 bg-amber-500/10'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-white">{alert.title}</p>
                        <p className="mt-1 text-sm text-slate-200">{alert.message}</p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-[24px] border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
                  Hozircha muammoli holat topilmadi.
                </div>
              )}
            </div>
          </SectionCard>

          <SectionCard
            title="Tezkor harakatlar"
            subtitle="Qidiruv, bloklash va balans so‘rovlarini boshqarish"
          >
            <div className="space-y-5">
              <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
                <label className="mb-3 block text-sm text-slate-300">Foydalanuvchi qidirish</label>
                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3">
                  <Search className="h-4 w-4 text-slate-400" />
                  <input
                    value={searchValue}
                    onChange={(event) => setSearchValue(event.target.value)}
                    placeholder="Ism, telefon yoki dokon nomi"
                    className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                  />
                </div>
                <div className="mt-3 space-y-2">
                  {searchLoading ? <p className="text-xs text-slate-400">Qidirilmoqda...</p> : null}
                  {searchResults.map((result) => (
                    <div
                      key={result.id}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-white">{result.name}</p>
                        <p className="text-xs text-slate-400">{result.subtitle}</p>
                        <p className="mt-1 text-xs text-slate-500">{result.phone}</p>
                      </div>
                      {result.canToggleBlock ? (
                        <button
                          type="button"
                          disabled={actionBusyId === result.id}
                          onClick={() => handleToggleCourierBlock(result)}
                          className={`rounded-full px-3 py-2 text-xs font-medium transition ${
                            result.isBlocked
                              ? 'bg-emerald-500/20 text-emerald-100'
                              : 'bg-brand-500/20 text-brand-100'
                          }`}
                        >
                          {actionBusyId === result.id
                            ? '...'
                            : result.isBlocked
                              ? 'Blokdan chiqarish'
                              : 'Bloklash'}
                        </button>
                      ) : (
                        <span className="rounded-full bg-white/10 px-3 py-2 text-xs text-slate-300">
                          Faqat ko‘rish
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-white">Balansni tasdiqlash</p>
                    <p className="mt-1 text-xs text-slate-400">
                      Kutilayotgan so‘rovlar: {alerts?.summary.pendingTopups ?? 0}
                    </p>
                  </div>
                  <span className="rounded-full bg-brand-500/20 px-3 py-1 text-xs text-brand-100">
                    Badge {alerts?.summary.pendingTopups ?? 0}
                  </span>
                </div>
                <div className="mt-4 space-y-2">
                  {alerts?.pendingTopups.length ? (
                    alerts.pendingTopups.slice(0, 6).map((topup) => (
                      <div
                        key={topup.id}
                        className="flex items-center justify-between rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-white">{formatMoney(topup.amount)}</p>
                          <p className="text-xs text-slate-400">
                            {topup.shopId ? 'Dokon balance topup' : 'Kuryer balance topup'}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">{dateTime.format(new Date(topup.createdAt))}</p>
                        </div>
                        <button
                          type="button"
                          disabled={actionBusyId === topup.id}
                          onClick={() => handleConfirmTopup(topup.id)}
                          className="rounded-full bg-emerald-500/20 px-3 py-2 text-xs font-medium text-emerald-100 transition hover:bg-emerald-500/30"
                        >
                          {actionBusyId === topup.id ? '...' : 'Tasdiqlash'}
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
                      Kutilayotgan so‘rov yo‘q.
                    </div>
                  )}
                </div>
              </div>

              {selectedOrder ? (
                <div className="rounded-[24px] border border-white/10 bg-gradient-to-br from-brand-500/15 to-transparent p-4">
                  <div className="flex items-center gap-3">
                    <MapPinned className="h-5 w-5 text-brand-100" />
                    <div>
                      <p className="text-sm font-medium text-white">Tanlangan buyurtma tafsiloti</p>
                      <p className="text-xs text-slate-400">{selectedOrder.shop.name}</p>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl bg-white/5 p-3">
                      <p className="text-xs text-slate-400">Mijoz manzili</p>
                      <p className="mt-1 text-sm text-white">{selectedOrder.deliveryAddress}</p>
                    </div>
                    <div className="rounded-2xl bg-white/5 p-3">
                      <p className="text-xs text-slate-400">Yetkazib berish</p>
                      <p className="mt-1 text-sm text-white">{formatMoney(selectedOrder.deliveryPrice)}</p>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </SectionCard>
        </section>

        <EntityManagementPanel />
        <OrderControlReportsPanel />
        <SystemSettingsPanel />
      </div>
    </div>
  );
}

export default App;
