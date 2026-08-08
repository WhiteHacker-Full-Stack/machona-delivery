import { useEffect, useState } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet';
import { Download, Eye, Lock, LockOpen, MapPinned, RotateCcw } from 'lucide-react';
import * as XLSX from 'xlsx';

import { api } from '../services/api';
import type {
  CourierDetail,
  CourierListItem,
  CustomerDetail,
  CustomerListItem,
  PaginatedResponse,
  ShopDetail,
  ShopListItem,
  TopupRecord,
} from '../types';

type ManagementTab = 'customers' | 'shops' | 'couriers';
type FilterStatus = 'all' | 'active' | 'blocked';
type BalanceFilter = 'all' | 'negative' | 'positive';
type ManagementRow = CustomerListItem | ShopListItem | CourierListItem;

type Filters = {
  query: string;
  status: FilterStatus;
  balance: BalanceFilter;
  from: string;
  to: string;
  page: number;
  pageSize: number;
};

const defaultCenter: [number, number] = [41.3111, 69.2797];
const pageSizeOptions = [10, 20, 50];

const defaultFilters: Filters = {
  query: '',
  status: 'all',
  balance: 'all',
  from: '',
  to: '',
  page: 1,
  pageSize: 10,
};

const columnHelper = createColumnHelper<ManagementRow>();

const tabs: Array<{
  id: ManagementTab;
  label: string;
  description: string;
}> = [
  {
    id: 'customers',
    label: 'Mijozlar',
    description: 'Shaxsiy ma’lumot, manzillar va to‘liq buyurtma tarixi bilan',
  },
  {
    id: 'shops',
    label: 'Dokonchilar',
    description: 'Savdo, mahsulot, balans va topup nazorati bilan',
  },
  {
    id: 'couriers',
    label: 'Kuryerlar',
    description: 'Yetkazib berish, joylashuv va moliyaviy hisobot bilan',
  },
];

const statusLabels: Record<string, string> = {
  active: 'Faol',
  blocked: 'Bloklangan',
  online: 'Online',
  offline: 'Offline',
  pending: 'Kutilmoqda',
  confirmed: 'Tasdiqlangan',
  preparing: 'Tayyorlanmoqda',
  finding_courier: 'Kuryer qidirilmoqda',
  courier_to_shop: 'Dokonga ketmoqda',
  courier_to_client: 'Mijozga ketmoqda',
  delivered: 'Yetkazilgan',
  cancelled: 'Bekor qilingan',
  rejected: 'Rad etilgan',
};

const defaultListState = <T,>(): PaginatedResponse<T> => ({
  items: [],
  pagination: {
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 1,
  },
});

const dateTime = new Intl.DateTimeFormat('uz-UZ', {
  dateStyle: 'short',
  timeStyle: 'short',
});

const money = new Intl.NumberFormat('uz-UZ');

const formatMoney = (value: number) => `${money.format(value)} so'm`;
const formatDateTime = (value: string) => dateTime.format(new Date(value));
const formatStatus = (value: string) => statusLabels[value] ?? value;
const topupActionableStatuses = new Set(['pending']);

const downloadTextFile = (filename: string, content: string, mimeType: string) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const getStatusBadge = (status: string) => {
  if (status === 'blocked' || status === 'rejected' || status === 'cancelled') {
    return 'bg-brand-500/20 text-brand-100 ring-brand-500/30';
  }

  if (status === 'online' || status === 'active' || status === 'confirmed' || status === 'delivered') {
    return 'bg-emerald-500/20 text-emerald-100 ring-emerald-500/30';
  }

  if (status === 'offline') {
    return 'bg-slate-500/20 text-slate-100 ring-slate-400/30';
  }

  return 'bg-amber-500/20 text-amber-100 ring-amber-500/30';
};

const getTopupStatusBadge = (status: string) => {
  if (status === 'confirmed') {
    return 'bg-emerald-500/20 text-emerald-100 ring-emerald-500/30';
  }

  if (status === 'rejected') {
    return 'bg-brand-500/20 text-brand-100 ring-brand-500/30';
  }

  return 'bg-amber-500/20 text-amber-100 ring-amber-500/30';
};

const SectionTitle = ({ title, subtitle }: { title: string; subtitle?: string }) => (
  <div className="mb-3">
    <h4 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-300">{title}</h4>
    {subtitle ? <p className="mt-1 text-xs text-slate-500">{subtitle}</p> : null}
  </div>
);

const InfoTile = ({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'danger' | 'success';
}) => (
  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
    <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">{label}</p>
    <p
      className={`mt-2 text-sm font-medium ${
        tone === 'danger' ? 'text-brand-100' : tone === 'success' ? 'text-emerald-100' : 'text-white'
      }`}
    >
      {value}
    </p>
  </div>
);

const EmptyPanel = ({ text }: { text: string }) => (
  <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
    {text}
  </div>
);

const renderTopupHistory = (records: TopupRecord[]) =>
  records.length ? (
    <div className="space-y-2">
      {records.map((topup) => (
        <div key={topup.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">{formatMoney(topup.amount)}</p>
              <p className="mt-1 text-xs text-slate-400">{formatDateTime(topup.createdAt)}</p>
              <a
                href={topup.receiptUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex text-xs text-brand-100 underline decoration-dotted"
              >
                Chekni ko‘rish
              </a>
            </div>
            <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${getTopupStatusBadge(topup.status)}`}>
              {formatStatus(topup.status)}
            </span>
          </div>
        </div>
      ))}
    </div>
  ) : (
    <EmptyPanel text="To‘lov yozuvlari topilmadi." />
  );

const renderTopupRequests = (
  topups: TopupRecord[],
  busyId: string | null,
  onConfirm: (topupId: string) => Promise<void>,
  onReject: (topupId: string) => Promise<void>,
) =>
  topups.length ? (
    <div className="space-y-2">
      {topups.map((topup) => {
        const isPending = topupActionableStatuses.has(topup.status);

        return (
          <div key={topup.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-white">{formatMoney(topup.amount)}</p>
                <p className="mt-1 text-xs text-slate-400">{formatDateTime(topup.createdAt)}</p>
                <a
                  href={topup.receiptUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex text-xs text-brand-100 underline decoration-dotted"
                >
                  Chekni ko‘rish
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${getTopupStatusBadge(topup.status)}`}>
                  {formatStatus(topup.status)}
                </span>
                {isPending ? (
                  <>
                    <button
                      type="button"
                      disabled={busyId === topup.id}
                      onClick={() => void onConfirm(topup.id)}
                      className="rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] text-emerald-100 disabled:opacity-50"
                    >
                      {busyId === topup.id ? '...' : 'Tasdiqlash'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === topup.id}
                      onClick={() => void onReject(topup.id)}
                      className="rounded-full bg-brand-500/20 px-3 py-1 text-[11px] text-brand-100 disabled:opacity-50"
                    >
                      Rad etish
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  ) : (
    <EmptyPanel text="Balans to‘ldirish so‘rovlari yo‘q." />
  );

export function EntityManagementPanel() {
  const [activeTab, setActiveTab] = useState<ManagementTab>('customers');
  const [filters, setFilters] = useState<Record<ManagementTab, Filters>>({
    customers: { ...defaultFilters },
    shops: { ...defaultFilters },
    couriers: { ...defaultFilters },
  });
  const [customers, setCustomers] = useState<PaginatedResponse<CustomerListItem>>(defaultListState());
  const [shops, setShops] = useState<PaginatedResponse<ShopListItem>>(defaultListState());
  const [couriers, setCouriers] = useState<PaginatedResponse<CourierListItem>>(defaultListState());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [customerDetail, setCustomerDetail] = useState<CustomerDetail | null>(null);
  const [shopDetail, setShopDetail] = useState<ShopDetail | null>(null);
  const [courierDetail, setCourierDetail] = useState<CourierDetail | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [blockReasonError, setBlockReasonError] = useState<string | null>(null);
  const currentFilters = filters[activeTab];

  const buildQueryString = (tab: ManagementTab, value: Filters) => {
    const query = new URLSearchParams();
    query.set('page', String(value.page));
    query.set('pageSize', String(value.pageSize));

    if (value.query.trim()) {
      query.set('query', value.query.trim());
    }

    if (value.status !== 'all') {
      query.set('status', value.status);
    }

    if (tab !== 'customers' && value.balance !== 'all') {
      query.set('balance', value.balance);
    }

    if (value.from) {
      query.set('from', value.from);
    }

    if (value.to) {
      query.set('to', value.to);
    }

    return `?${query.toString()}`;
  };

  const syncSelectedId = (items: Array<{ id: string }>) => {
    setSelectedId((current) => {
      if (current && items.some((item) => item.id === current)) {
        return current;
      }

      return items[0]?.id ?? null;
    });
  };

  const clearDetailForTab = (tab: ManagementTab) => {
    if (tab === 'customers') {
      setCustomerDetail(null);
      return;
    }

    if (tab === 'shops') {
      setShopDetail(null);
      return;
    }

    setCourierDetail(null);
  };

  const loadList = async (tab: ManagementTab) => {
    try {
      setListLoading(true);
      setListError(null);
      const queryString = buildQueryString(tab, filters[tab]);

      if (tab === 'customers') {
        const result = await api.getCustomers(queryString);
        setCustomers(result);
        syncSelectedId(result.items);
        return;
      }

      if (tab === 'shops') {
        const result = await api.getShops(queryString);
        setShops(result);
        syncSelectedId(result.items);
        return;
      }

      const result = await api.getCouriers(queryString);
      setCouriers(result);
      syncSelectedId(result.items);
    } catch (error) {
      setListError(error instanceof Error ? error.message : 'Jadval yuklanmadi');
    } finally {
      setListLoading(false);
    }
  };

  const loadDetail = async (tab: ManagementTab, id: string) => {
    try {
      setDetailLoading(true);
      setDetailError(null);

      if (tab === 'customers') {
        const detail = await api.getCustomerDetail(id);
        setCustomerDetail(detail);
        setBlockReason(detail.profile.blockReason ?? '');
        return;
      }

      if (tab === 'shops') {
        const detail = await api.getShopDetail(id);
        setShopDetail(detail);
        setBlockReason(detail.profile.blockReason ?? '');
        return;
      }

      const detail = await api.getCourierDetail(id);
      setCourierDetail(detail);
      setBlockReason(detail.profile.blockReason ?? '');
    } catch (error) {
      setDetailError(error instanceof Error ? error.message : 'Tafsilot yuklanmadi');
      clearDetailForTab(tab);
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    void loadList(activeTab);
  }, [activeTab, currentFilters]);

  useEffect(() => {
    setBlockReasonError(null);

    if (!selectedId) {
      clearDetailForTab(activeTab);
      setDetailError(null);
      setBlockReason('');
      return;
    }

    void loadDetail(activeTab, selectedId);
  }, [activeTab, selectedId]);

  const currentRows =
    activeTab === 'customers'
      ? customers.items
      : activeTab === 'shops'
        ? shops.items
        : couriers.items;

  const currentPagination =
    activeTab === 'customers'
      ? customers.pagination
      : activeTab === 'shops'
        ? shops.pagination
        : couriers.pagination;

  const detail = activeTab === 'customers' ? customerDetail : activeTab === 'shops' ? shopDetail : courierDetail;

  const isCurrentBlocked =
    activeTab === 'customers'
      ? customerDetail?.profile.isBlocked ?? false
      : activeTab === 'shops'
        ? shopDetail?.profile.isBlocked ?? false
        : courierDetail?.profile.isBlocked ?? false;

  const updateFilters = (patch: Partial<Filters>) => {
    setFilters((current) => ({
      ...current,
      [activeTab]: {
        ...current[activeTab],
        ...patch,
      },
    }));
  };

  const resetFilters = () => {
    setFilters((current) => ({
      ...current,
      [activeTab]: { ...defaultFilters },
    }));
  };

  const reloadActive = async () => {
    await loadList(activeTab);

    if (selectedId) {
      await loadDetail(activeTab, selectedId);
    }
  };

  const handleBlockToggle = async () => {
    if (!detail || !selectedId) {
      return;
    }

    if (!isCurrentBlocked && blockReason.trim().length < 3) {
      setBlockReasonError('Bloklash uchun kamida 3 ta belgidan iborat sabab kiriting.');
      return;
    }

    try {
      setActionBusyId(selectedId);
      setBlockReasonError(null);

      if (activeTab === 'customers' && customerDetail) {
        if (customerDetail.profile.isBlocked) {
          await api.unblockCustomer(customerDetail.profile.id);
        } else {
          await api.blockCustomer(customerDetail.profile.id, blockReason.trim());
        }
      }

      if (activeTab === 'shops' && shopDetail) {
        if (shopDetail.profile.isBlocked) {
          await api.unblockShop(shopDetail.profile.id);
        } else {
          await api.blockShop(shopDetail.profile.id, blockReason.trim());
        }
      }

      if (activeTab === 'couriers' && courierDetail) {
        if (courierDetail.profile.isBlocked) {
          await api.unblockCourier(courierDetail.profile.id);
        } else {
          await api.blockCourier(courierDetail.profile.id, blockReason.trim());
        }
      }

      await reloadActive();
    } catch (error) {
      setBlockReasonError(error instanceof Error ? error.message : 'Bloklash amali bajarilmadi');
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
      await reloadActive();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Tasdiqlash amali bajarilmadi');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRejectTopup = async (topupId: string) => {
    try {
      setActionBusyId(topupId);
      await api.rejectTopup(topupId);
      await reloadActive();
    } finally {
      setActionBusyId(null);
    }
  };

  const exportRows = (kind: 'csv' | 'xlsx') => {
    const rows = currentRows.map((item) => {
      if (activeTab === 'customers') {
        const row = item as CustomerListItem;
        return {
          ID: row.id,
          'Ism-Familiya': row.fullName,
          Telefon: row.phone,
          "Ro'yxatdan o'tgan sana": formatDateTime(row.createdAt),
          'Jami buyurtmalar': row.totalOrders,
          'Bekor qilinganlar': row.cancelledOrders,
          Holati: formatStatus(row.status),
        };
      }

      if (activeTab === 'shops') {
        const row = item as ShopListItem;
        return {
          ID: row.id,
          Ism: row.ownerName,
          'Dokon nomi': row.shopName,
          Kategoriya: row.category,
          Telefon: row.phone,
          "Ro'yxatdan o'tgan sana": formatDateTime(row.createdAt),
          'Jami savdo': formatMoney(row.totalSales),
          "O'rtacha reyting": row.averageRating.toFixed(1),
          Balans: formatMoney(row.balance),
          Holati: formatStatus(row.status),
        };
      }

      const row = item as CourierListItem;
      return {
        ID: row.id,
        'Ism-Familiya': row.fullName,
        Telefon: row.phone,
        "Ro'yxatdan o'tgan sana": formatDateTime(row.createdAt),
        'Jami yetkazib berishlar': row.totalDeliveries,
        "O'rtacha reyting": row.averageRating.toFixed(1),
        Balans: formatMoney(row.balance),
        'Joriy holati': formatStatus(row.currentStatus),
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const filename = `${activeTab}-${new Date().toISOString().slice(0, 10)}`;

    if (kind === 'csv') {
      downloadTextFile(`${filename}.csv`, XLSX.utils.sheet_to_csv(worksheet), 'text/csv');
      return;
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, activeTab);
    XLSX.writeFile(workbook, `${filename}.xlsx`);
  };

  const columns =
    activeTab === 'customers'
      ? [
          columnHelper.accessor('id', {
            header: 'ID',
            cell: (info) => <span className="font-mono text-xs text-slate-300">{info.getValue()}</span>,
          }),
          columnHelper.accessor('fullName', {
            header: 'Ism-Familiya',
          }),
          columnHelper.accessor('phone', {
            header: 'Telefon',
          }),
          columnHelper.accessor('createdAt', {
            header: "Ro'yxatdan o'tgan sana",
            cell: (info) => formatDateTime(String(info.getValue())),
          }),
          columnHelper.accessor('totalOrders', {
            header: 'Jami buyurtmalar',
          }),
          columnHelper.accessor('cancelledOrders', {
            header: 'Bekor qilinganlar',
          }),
          columnHelper.accessor('status', {
            header: 'Holati',
            cell: (info) => (
              <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${getStatusBadge(String(info.getValue()))}`}>
                {formatStatus(String(info.getValue()))}
              </span>
            ),
          }),
          columnHelper.display({
            id: 'actions',
            header: 'Amallar',
            cell: (info) => (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setSelectedId((info.row.original as CustomerListItem).id);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs text-white"
              >
                <Eye className="h-3.5 w-3.5" />
                Ko‘rish
              </button>
            ),
          }),
        ]
      : activeTab === 'shops'
        ? [
            columnHelper.accessor('id', {
              header: 'ID',
              cell: (info) => <span className="font-mono text-xs text-slate-300">{info.getValue()}</span>,
            }),
            columnHelper.accessor('ownerName', {
              header: 'Ism',
            }),
            columnHelper.accessor('shopName', {
              header: 'Dokon nomi',
            }),
            columnHelper.accessor('category', {
              header: 'Kategoriya',
            }),
            columnHelper.accessor('phone', {
              header: 'Telefon',
            }),
            columnHelper.accessor('createdAt', {
              header: "Ro'yxatdan o'tgan sana",
              cell: (info) => formatDateTime(String(info.getValue())),
            }),
            columnHelper.accessor('totalSales', {
              header: 'Jami savdo',
              cell: (info) => formatMoney(Number(info.getValue())),
            }),
            columnHelper.accessor('averageRating', {
              header: "O'rtacha reyting",
              cell: (info) => Number(info.getValue()).toFixed(1),
            }),
            columnHelper.accessor('balance', {
              header: 'Balans holati',
              cell: (info) => (
                <span className={Number(info.getValue()) < 0 ? 'text-brand-200' : 'text-slate-100'}>
                  {formatMoney(Number(info.getValue()))}
                </span>
              ),
            }),
            columnHelper.accessor('status', {
              header: 'Holati',
              cell: (info) => (
                <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${getStatusBadge(String(info.getValue()))}`}>
                  {formatStatus(String(info.getValue()))}
                </span>
              ),
            }),
            columnHelper.display({
              id: 'actions',
              header: 'Amallar',
              cell: (info) => (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelectedId((info.row.original as ShopListItem).id);
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs text-white"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Ko‘rish
                </button>
              ),
            }),
          ]
        : [
            columnHelper.accessor('id', {
              header: 'ID',
              cell: (info) => <span className="font-mono text-xs text-slate-300">{info.getValue()}</span>,
            }),
            columnHelper.accessor('fullName', {
              header: 'Ism-Familiya',
            }),
            columnHelper.accessor('phone', {
              header: 'Telefon',
            }),
            columnHelper.accessor('createdAt', {
              header: "Ro'yxatdan o'tgan sana",
              cell: (info) => formatDateTime(String(info.getValue())),
            }),
            columnHelper.accessor('totalDeliveries', {
              header: 'Jami yetkazib berishlar',
            }),
            columnHelper.accessor('averageRating', {
              header: "O'rtacha reyting",
              cell: (info) => Number(info.getValue()).toFixed(1),
            }),
            columnHelper.accessor('balance', {
              header: 'Balans holati',
              cell: (info) => (
                <span className={Number(info.getValue()) < 0 ? 'text-brand-200' : 'text-slate-100'}>
                  {formatMoney(Number(info.getValue()))}
                </span>
              ),
            }),
            columnHelper.accessor('currentStatus', {
              header: 'Joriy holati',
              cell: (info) => (
                <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${getStatusBadge(String(info.getValue()))}`}>
                  {formatStatus(String(info.getValue()))}
                </span>
              ),
            }),
            columnHelper.display({
              id: 'actions',
              header: 'Amallar',
              cell: (info) => (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelectedId((info.row.original as CourierListItem).id);
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs text-white"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Ko‘rish
                </button>
              ),
            }),
          ];

  const table = useReactTable({
    data: currentRows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const selectedSummary =
    activeTab === 'customers'
      ? customerDetail
        ? `${customerDetail.profile.firstName} ${customerDetail.profile.lastName}`.trim()
        : 'Tanlanmagan'
      : activeTab === 'shops'
        ? shopDetail?.profile.shopName ?? 'Tanlanmagan'
        : courierDetail?.profile.fullName ?? 'Tanlanmagan';

  const negativeBalanceCount =
    activeTab === 'customers'
      ? null
      : currentRows.filter((row) => 'balance' in row && row.balance < 0).length;

  return (
    <section className="rounded-[32px] border border-white/10 bg-slate-900/80 p-6 shadow-panel backdrop-blur">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.24em] text-brand-200/80">Foydalanuvchilar boshqaruvi</p>
          <h2 className="mt-3 text-2xl font-semibold text-white">Mijozlar, dokonchilar va kuryerlar</h2>
          <p className="mt-2 text-sm text-slate-400">
            React Table bilan qidiruv, filter, eksport, pagination va to‘liq tafsilot boshqaruvi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedId(null);
                setListError(null);
                setDetailError(null);
              }}
              className={`rounded-full px-4 py-2 text-sm transition ${
                activeTab === tab.id
                  ? 'bg-brand-500 text-white'
                  : 'border border-white/10 bg-white/[0.03] text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-3">
        <InfoTile label="Filtrlangan jami" value={`${currentPagination.total} ta`} />
        <InfoTile label="Sahifadagi yozuv" value={`${currentRows.length} ta`} />
        <InfoTile
          label={negativeBalanceCount === null ? 'Tanlangan mijoz' : 'Manfiy balanslar'}
          value={negativeBalanceCount === null ? selectedSummary : `${negativeBalanceCount} ta`}
          tone={negativeBalanceCount === null ? 'default' : negativeBalanceCount > 0 ? 'danger' : 'success'}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_0.95fr]">
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
            <input
              value={currentFilters.query}
              onChange={(event) => updateFilters({ query: event.target.value, page: 1 })}
              placeholder="ID, ism yoki telefon bo‘yicha qidirish"
              className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 xl:col-span-2"
            />
            <select
              value={currentFilters.status}
              onChange={(event) => updateFilters({ status: event.target.value as FilterStatus, page: 1 })}
              className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
            >
              <option value="all">Barcha holatlar</option>
              <option value="active">Faol</option>
              <option value="blocked">Bloklangan</option>
            </select>
            {activeTab !== 'customers' ? (
              <select
                value={currentFilters.balance}
                onChange={(event) => updateFilters({ balance: event.target.value as BalanceFilter, page: 1 })}
                className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
              >
                <option value="all">Barcha balanslar</option>
                <option value="negative">Manfiy balans</option>
                <option value="positive">Musbat balans</option>
              </select>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 px-4 py-3 text-sm text-slate-500">
                Mijozlarda balans filteri yo‘q
              </div>
            )}
            <select
              value={String(currentFilters.pageSize)}
              onChange={(event) => updateFilters({ pageSize: Number(event.target.value), page: 1 })}
              className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size} ta / sahifa
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white"
            >
              <RotateCcw className="h-4 w-4" />
              Tozalash
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <input
              type="date"
              value={currentFilters.from}
              onChange={(event) => updateFilters({ from: event.target.value, page: 1 })}
              className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none md:col-span-2"
            />
            <input
              type="date"
              value={currentFilters.to}
              onChange={(event) => updateFilters({ to: event.target.value, page: 1 })}
              className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none md:col-span-2"
            />
          </div>

          {listError ? (
            <div className="rounded-2xl border border-brand-500/30 bg-brand-500/10 px-4 py-3 text-sm text-brand-100">
              {listError}
            </div>
          ) : null}

          <div className="overflow-hidden rounded-[28px] border border-white/10">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-white/10 text-left">
                <thead className="bg-white/[0.03]">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <th key={header.id} className="px-4 py-4 text-xs font-medium uppercase tracking-wide text-slate-400">
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-white/5 bg-slate-950/40">
                  {listLoading ? (
                    <tr>
                      <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-slate-400">
                        Jadval yuklanmoqda...
                      </td>
                    </tr>
                  ) : table.getRowModel().rows.length ? (
                    table.getRowModel().rows.map((row) => (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedId((row.original as ManagementRow).id)}
                        className={`cursor-pointer transition ${
                          selectedId === row.original.id ? 'bg-brand-500/10' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} className="px-4 py-4 align-top text-sm text-slate-200">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-slate-400">
                        Natija topilmadi.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-400">
              Jami {currentPagination.total} ta yozuv • Sahifa {currentPagination.page} / {currentPagination.totalPages}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => exportRows('csv')}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-white"
              >
                <Download className="h-4 w-4" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => exportRows('xlsx')}
                className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm text-white"
              >
                <Download className="h-4 w-4" />
                Excel
              </button>
              <button
                type="button"
                disabled={currentPagination.page <= 1}
                onClick={() => updateFilters({ page: Math.max(1, currentFilters.page - 1) })}
                className="rounded-full border border-white/10 px-4 py-2 text-sm text-white disabled:opacity-40"
              >
                Oldingi
              </button>
              <button
                type="button"
                disabled={currentPagination.page >= currentPagination.totalPages}
                onClick={() =>
                  updateFilters({
                    page: Math.min(currentPagination.totalPages, currentFilters.page + 1),
                  })
                }
                className="rounded-full border border-white/10 px-4 py-2 text-sm text-white disabled:opacity-40"
              >
                Keyingi
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-white">Tafsilot sahifasi</h3>
              <p className="mt-1 text-sm text-slate-400">
                {tabs.find((tab) => tab.id === activeTab)?.description}
              </p>
            </div>
            {detail ? (
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${getStatusBadge(isCurrentBlocked ? 'blocked' : 'active')}`}>
                  {isCurrentBlocked ? 'Bloklangan' : 'Faol'}
                </span>
                <button
                  type="button"
                  disabled={actionBusyId === selectedId}
                  onClick={() => void handleBlockToggle()}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm ${
                    isCurrentBlocked ? 'bg-emerald-500/20 text-emerald-100' : 'bg-brand-500/20 text-brand-100'
                  }`}
                >
                  {isCurrentBlocked ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {actionBusyId === selectedId ? '...' : isCurrentBlocked ? 'Blokdan chiqarish' : 'Bloklash'}
                </button>
              </div>
            ) : null}
          </div>

          {!detail || detailLoading ? (
            <div className="mt-6 rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-slate-400">
              {detailLoading ? 'Tafsilot yuklanmoqda...' : 'Jadvaldan yozuv tanlang.'}
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              {detailError ? (
                <div className="rounded-2xl border border-brand-500/30 bg-brand-500/10 px-4 py-3 text-sm text-brand-100">
                  {detailError}
                </div>
              ) : null}

              <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                <SectionTitle
                  title="Bloklash boshqaruvi"
                  subtitle="Bloklash amali sabab bilan saqlanadi va keyinchalik audit uchun ko‘rinadi."
                />
                <textarea
                  value={blockReason}
                  onChange={(event) => {
                    setBlockReason(event.target.value);
                    setBlockReasonError(null);
                  }}
                  placeholder="Bloklash sababini yozing"
                  className="min-h-[96px] w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500"
                />
                {blockReasonError ? <p className="mt-2 text-sm text-brand-100">{blockReasonError}</p> : null}
              </div>

              {activeTab === 'customers' && customerDetail ? (
                <>
                  <div className="grid gap-3 md:grid-cols-2">
                    <InfoTile label="ID" value={customerDetail.profile.id} />
                    <InfoTile label="Ro‘yxatdan o‘tgan" value={formatDateTime(customerDetail.profile.createdAt)} />
                    <InfoTile
                      label="Ism-Familiya"
                      value={`${customerDetail.profile.firstName} ${customerDetail.profile.lastName}`.trim()}
                    />
                    <InfoTile label="Telefon" value={customerDetail.profile.phone} />
                    <InfoTile label="Jami buyurtmalar" value={`${customerDetail.orders.length} ta`} />
                    <InfoTile
                      label="Bekor qilinganlar"
                      value={`${customerDetail.orders.filter((order) => order.status === 'cancelled').length} ta`}
                      tone={
                        customerDetail.orders.some((order) => order.status === 'cancelled') ? 'danger' : 'success'
                      }
                    />
                  </div>

                  {customerDetail.profile.blockReason ? (
                    <div className="rounded-2xl border border-brand-500/20 bg-brand-500/10 px-4 py-3 text-sm text-brand-100">
                      Joriy bloklash sababi: {customerDetail.profile.blockReason}
                    </div>
                  ) : null}

                  <div>
                    <SectionTitle title="Manzillar xaritada" subtitle="Default manzil qizil marker bilan ko‘rsatiladi." />
                    <div className="h-56 overflow-hidden rounded-2xl border border-white/10">
                      <MapContainer
                        key={`customer-map-${customerDetail.profile.id}`}
                        center={
                          customerDetail.addresses[0]
                            ? [customerDetail.addresses[0].latitude, customerDetail.addresses[0].longitude]
                            : defaultCenter
                        }
                        zoom={12}
                        scrollWheelZoom={false}
                        className="h-full w-full"
                      >
                        <TileLayer
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        {customerDetail.addresses.map((address) => (
                          <CircleMarker
                            key={address.id}
                            center={[address.latitude, address.longitude]}
                            radius={8}
                            pathOptions={{ color: address.isDefault ? '#ef4444' : '#38bdf8', fillOpacity: 0.9 }}
                          >
                            <Popup>{address.addressText}</Popup>
                          </CircleMarker>
                        ))}
                      </MapContainer>
                    </div>
                  </div>

                  <div>
                    <SectionTitle title="Manzillar ro‘yxati" />
                    {customerDetail.addresses.length ? (
                      <div className="space-y-2">
                        {customerDetail.addresses.map((address) => (
                          <div key={address.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                            <div className="flex items-center justify-between gap-3">
                              <p className="text-sm font-medium text-white">{address.name}</p>
                              {address.isDefault ? (
                                <span className="rounded-full bg-brand-500/20 px-3 py-1 text-[11px] text-brand-100">
                                  Default
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1 text-xs text-slate-400">{address.addressText}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyPanel text="Manzillar topilmadi." />
                    )}
                  </div>

                  <div>
                    <SectionTitle title="Buyurtmalar tarixi" subtitle="Mijozning to‘liq buyurtma oqimi va tarkibi." />
                    {customerDetail.orders.length ? (
                      <div className="space-y-2">
                        {customerDetail.orders.map((order) => (
                          <div key={order.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium text-white">{order.shopName ?? 'Dokon topilmadi'}</p>
                                <p className="mt-1 font-mono text-[11px] text-slate-500">{order.id}</p>
                              </div>
                              <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${getStatusBadge(order.status)}`}>
                                {formatStatus(order.status)}
                              </span>
                            </div>
                            <p className="mt-2 text-xs text-slate-400">{formatDateTime(order.createdAt)}</p>
                            <p className="mt-2 text-xs text-slate-400">{order.deliveryAddress}</p>
                            <p className="mt-2 text-xs text-slate-300">
                              {order.items.map((item) => `${item.name} x${item.quantity}`).join(', ')}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                              <span>Buyurtma: {formatMoney(order.totalPrice)}</span>
                              <span>Yetkazib berish: {formatMoney(order.deliveryPrice)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyPanel text="Buyurtmalar topilmadi." />
                    )}
                  </div>
                </>
              ) : null}

              {activeTab === 'shops' && shopDetail ? (
                <>
                  <div className="grid gap-3 md:grid-cols-2">
                    <InfoTile label="Dokon ID" value={shopDetail.profile.id} />
                    <InfoTile label="Ro‘yxatdan o‘tgan" value={formatDateTime(shopDetail.profile.createdAt)} />
                    <InfoTile label="Dokon nomi" value={shopDetail.profile.shopName} />
                    <InfoTile label="Egasi" value={shopDetail.profile.ownerName} />
                    <InfoTile label="Kategoriya" value={shopDetail.profile.category} />
                    <InfoTile label="Telefon" value={shopDetail.profile.phone} />
                    <InfoTile label="Ishlagan pul" value={formatMoney(shopDetail.finance.totalEarned)} tone="success" />
                    <InfoTile
                      label="Balans holati"
                      value={formatMoney(shopDetail.finance.balance)}
                      tone={shopDetail.finance.balance < 0 ? 'danger' : 'success'}
                    />
                  </div>

                  {shopDetail.profile.blockReason ? (
                    <div className="rounded-2xl border border-brand-500/20 bg-brand-500/10 px-4 py-3 text-sm text-brand-100">
                      Joriy bloklash sababi: {shopDetail.profile.blockReason}
                    </div>
                  ) : null}

                  <div>
                    <SectionTitle title="Dokon joylashuvi" subtitle={shopDetail.profile.addressText} />
                    <div className="h-56 overflow-hidden rounded-2xl border border-white/10">
                      <MapContainer
                        key={`shop-map-${shopDetail.profile.id}`}
                        center={[shopDetail.profile.latitude, shopDetail.profile.longitude]}
                        zoom={13}
                        scrollWheelZoom={false}
                        className="h-full w-full"
                      >
                        <TileLayer
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        <CircleMarker
                          center={[shopDetail.profile.latitude, shopDetail.profile.longitude]}
                          radius={9}
                          pathOptions={{ color: '#22c55e', fillColor: '#22c55e', fillOpacity: 0.9 }}
                        >
                          <Popup>{shopDetail.profile.addressText}</Popup>
                        </CircleMarker>
                      </MapContainer>
                    </div>
                  </div>

                  <div>
                    <SectionTitle title="Mahsulotlar ro‘yxati" />
                    {shopDetail.products.length ? (
                      <div className="space-y-2">
                        {shopDetail.products.map((product) => (
                          <div key={product.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium text-white">{product.name}</p>
                                <p className="mt-1 text-xs text-slate-400">
                                  {product.category} • {product.weight} {product.unit}
                                </p>
                              </div>
                              <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${getStatusBadge(product.isAvailable ? 'active' : 'blocked')}`}>
                                {product.isAvailable ? 'Mavjud' : 'Yopiq'}
                              </span>
                            </div>
                            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                              <span>{formatMoney(product.price)}</span>
                              <a
                                href={product.imageUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-brand-100 underline decoration-dotted"
                              >
                                Rasmni ochish
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyPanel text="Mahsulotlar topilmadi." />
                    )}
                  </div>

                  <div>
                    <SectionTitle title="Savdolar tarixi" subtitle="Yetkazilgan va bekor qilingan buyurtmalar ham ko‘rinadi." />
                    {shopDetail.salesHistory.length ? (
                      <div className="space-y-2">
                        {shopDetail.salesHistory.map((sale) => (
                          <div key={sale.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium text-white">{sale.customerName ?? 'Mijoz'}</p>
                                <p className="mt-1 text-xs text-slate-400">{formatDateTime(sale.createdAt)}</p>
                              </div>
                              <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${getStatusBadge(sale.status)}`}>
                                {formatStatus(sale.status)}
                              </span>
                            </div>
                            <p className="mt-2 text-xs text-slate-400">{sale.deliveryAddress}</p>
                            <p className="mt-2 text-xs text-slate-300">
                              {sale.items.map((item) => `${item.name} x${item.quantity}`).join(', ')}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                              <span>Jami: {formatMoney(sale.totalPrice)}</span>
                              <span>Yetkazib berish: {formatMoney(sale.deliveryPrice)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyPanel text="Savdolar topilmadi." />
                    )}
                  </div>

                  <div>
                    <SectionTitle title="Moliyaviy hisobot" subtitle="Topup tarixidagi barcha operatsiyalar." />
                    {renderTopupHistory(shopDetail.finance.paymentHistory)}
                  </div>

                  <div>
                    <SectionTitle title="Balans to‘ldirish so‘rovlari" subtitle="Pending so‘rovlar shu yerdan tasdiqlanadi yoki rad etiladi." />
                    {renderTopupRequests(shopDetail.topups, actionBusyId, handleConfirmTopup, handleRejectTopup)}
                  </div>
                </>
              ) : null}

              {activeTab === 'couriers' && courierDetail ? (
                <>
                  <div className="grid gap-3 md:grid-cols-2">
                    <InfoTile label="Kuryer ID" value={courierDetail.profile.id} />
                    <InfoTile label="Ro‘yxatdan o‘tgan" value={formatDateTime(courierDetail.profile.createdAt)} />
                    <InfoTile label="Ism-Familiya" value={courierDetail.profile.fullName} />
                    <InfoTile label="Telefon" value={courierDetail.profile.phone} />
                    <InfoTile label="Joriy holati" value={formatStatus(courierDetail.profile.isBlocked ? 'blocked' : courierDetail.profile.isOnline ? 'online' : 'offline')} />
                    <InfoTile label="O‘rtacha reyting" value={courierDetail.profile.rating.toFixed(1)} />
                    <InfoTile label="Jami yetkazib berishlar" value={`${courierDetail.profile.totalDeliveries} ta`} />
                    <InfoTile
                      label="Balans holati"
                      value={formatMoney(courierDetail.finance.balance)}
                      tone={courierDetail.finance.balance < 0 ? 'danger' : 'success'}
                    />
                  </div>

                  {courierDetail.profile.blockReason ? (
                    <div className="rounded-2xl border border-brand-500/20 bg-brand-500/10 px-4 py-3 text-sm text-brand-100">
                      Joriy bloklash sababi: {courierDetail.profile.blockReason}
                    </div>
                  ) : null}

                  <div>
                    <SectionTitle
                      title="Joriy joylashuv xaritada"
                      subtitle={
                        courierDetail.currentLocation
                          ? `Oxirgi yangilanish: ${formatDateTime(courierDetail.currentLocation.updatedAt)}`
                          : 'Lokatsiya ma’lumoti hali kelmagan.'
                      }
                    />
                    <div className="h-56 overflow-hidden rounded-2xl border border-white/10">
                      <MapContainer
                        key={`courier-map-${courierDetail.profile.id}`}
                        center={
                          courierDetail.currentLocation
                            ? [courierDetail.currentLocation.latitude, courierDetail.currentLocation.longitude]
                            : defaultCenter
                        }
                        zoom={12}
                        scrollWheelZoom={false}
                        className="h-full w-full"
                      >
                        <TileLayer
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        {courierDetail.currentLocation ? (
                          <CircleMarker
                            center={[courierDetail.currentLocation.latitude, courierDetail.currentLocation.longitude]}
                            radius={9}
                            pathOptions={{ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.9 }}
                          >
                            <Popup>{formatDateTime(courierDetail.currentLocation.updatedAt)}</Popup>
                          </CircleMarker>
                        ) : null}
                      </MapContainer>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <InfoTile label="Ishlagan pul" value={formatMoney(courierDetail.finance.totalEarned)} tone="success" />
                    <InfoTile
                      label="Balans"
                      value={formatMoney(courierDetail.finance.balance)}
                      tone={courierDetail.finance.balance < 0 ? 'danger' : 'success'}
                    />
                  </div>

                  <div>
                    <SectionTitle title="Yetkazib berishlar tarixi" />
                    {courierDetail.deliveries.length ? (
                      <div className="space-y-2">
                        {courierDetail.deliveries.map((delivery) => (
                          <div key={delivery.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium text-white">{delivery.shopName}</p>
                                <p className="mt-1 font-mono text-[11px] text-slate-500">{delivery.id}</p>
                              </div>
                              <span className={`rounded-full px-3 py-1 text-[11px] ring-1 ${getStatusBadge(delivery.status)}`}>
                                {formatStatus(delivery.status)}
                              </span>
                            </div>
                            <p className="mt-2 text-xs text-slate-400">Qabul qilingan: {formatDateTime(delivery.acceptedAt)}</p>
                            <p className="mt-1 text-xs text-slate-400">
                              Yetkazilgan: {delivery.deliveredAt ? formatDateTime(delivery.deliveredAt) : 'Hali yopilmagan'}
                            </p>
                            <p className="mt-2 text-xs text-slate-400">{delivery.deliveryAddress}</p>
                            <p className="mt-2 text-xs text-slate-300">
                              {delivery.items.map((item) => `${item.name} x${item.quantity}`).join(', ')}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                              <span>Yetkazib berish haqi: {formatMoney(delivery.deliveryPrice)}</span>
                              <span>Buyurtma summasi: {formatMoney(delivery.totalPrice)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyPanel text="Yetkazib berishlar tarixi topilmadi." />
                    )}
                  </div>

                  <div>
                    <SectionTitle title="Moliyaviy hisobot" />
                    {renderTopupHistory(courierDetail.finance.paymentHistory)}
                  </div>

                  <div>
                    <SectionTitle title="Balans to‘ldirish so‘rovlari" subtitle="Pending kuryer topuplarini shu yerda boshqarish mumkin." />
                    {renderTopupRequests(courierDetail.topups, actionBusyId, handleConfirmTopup, handleRejectTopup)}
                  </div>
                </>
              ) : null}

              <div className="rounded-2xl border border-dashed border-white/10 px-4 py-3 text-xs text-slate-500">
                <MapPinned className="mr-2 inline h-4 w-4" />
                Xarita paneli tanlangan yozuv o‘zgarganda qayta markazlanadi, bloklash sababi esa backendga alohida saqlanadi.
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
