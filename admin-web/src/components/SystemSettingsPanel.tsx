import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Apple,
  BadgePercent,
  Beef,
  BellRing,
  Bike,
  Coffee,
  Croissant,
  Package,
  Pill,
  Plus,
  Save,
  ShoppingBasket,
  Store,
  Trash2,
  X,
} from 'lucide-react';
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

import { api } from '../services/api';
import type {
  AdminCategory,
  BroadcastNotificationResponse,
  CommissionSettingsResponse,
  FinanceReportResponse,
  LimitSettingsResponse,
  PricingSettings,
  PricingSettingsResponse,
  SettingsHistoryEntry,
} from '../types';

const money = new Intl.NumberFormat('uz-UZ');
const dateTime = new Intl.DateTimeFormat('uz-UZ', {
  dateStyle: 'short',
  timeStyle: 'short',
});

const formatMoney = (value: number) => `${money.format(value)} so'm`;
const formatDateTime = (value: string) => dateTime.format(new Date(value));
const formatPercent = (value: number) => `${value}%`;

const pricingSchema = z.object({
  pricePerKm: z.number().min(0, 'Kilometr narxi manfiy bo‘lmasligi kerak'),
  minimumDeliveryPrice: z.number().min(0, 'Minimal yetkazib berish narxi manfiy bo‘lmasligi kerak'),
});

const commissionsSchema = z.object({
  shopCommissionPercent: z.number().min(0, 'Foiz manfiy bo‘lmasligi kerak').max(100, 'Foiz 100 dan oshmasligi kerak'),
  courierCommissionPercent: z.number().min(0, 'Foiz manfiy bo‘lmasligi kerak').max(100, 'Foiz 100 dan oshmasligi kerak'),
});

const limitsSchema = z.object({
  shopNegativeBalanceLimit: z.number().min(0),
  courierNegativeBalanceLimit: z.number().min(0),
  warningThresholdType: z.enum(['percent', 'amount']),
  warningThresholdValue: z.number().min(0),
  shopResponseMinutes: z.number().min(1),
  productPreparationMinutes: z.number().min(1),
  courierAcceptSeconds: z.number().min(1),
  maxDeliveryMinutes: z.number().min(1),
});

const categorySchema = z.object({
  nameUz: z.string().trim().min(2, 'O‘zbekcha nom kamida 2 belgi bo‘lsin'),
  nameRu: z.string().trim().min(2, 'Ruscha nom kamida 2 belgi bo‘lsin'),
  nameEn: z.string().trim().min(2, 'Inglizcha nom kamida 2 belgi bo‘lsin'),
  icon: z.string().trim().min(1, 'Ikonka tanlang'),
});

const broadcastSchema = z.object({
  audience: z.enum(['all', 'couriers', 'shops']),
  title: z.string().trim().min(3, 'Sarlavha kamida 3 belgi bo‘lsin'),
  message: z.string().trim().min(5, 'Xabar kamida 5 belgi bo‘lsin'),
});

type PricingFormValues = z.infer<typeof pricingSchema>;
type CommissionsFormValues = z.infer<typeof commissionsSchema>;
type LimitsFormValues = z.infer<typeof limitsSchema>;
type CategoryFormValues = z.infer<typeof categorySchema>;
type BroadcastFormValues = z.infer<typeof broadcastSchema>;

type FinanceRange = 'daily' | 'weekly' | 'monthly';

const iconOptions = [
  { value: 'Store', label: 'Store', icon: Store },
  { value: 'ShoppingBasket', label: 'Basket', icon: ShoppingBasket },
  { value: 'Pill', label: 'Pill', icon: Pill },
  { value: 'Croissant', label: 'Croissant', icon: Croissant },
  { value: 'Apple', label: 'Apple', icon: Apple },
  { value: 'Coffee', label: 'Coffee', icon: Coffee },
  { value: 'Beef', label: 'Beef', icon: Beef },
  { value: 'Bike', label: 'Bike', icon: Bike },
  { value: 'Package', label: 'Package', icon: Package },
] as const;

const iconMap = Object.fromEntries(iconOptions.map((item) => [item.value, item.icon])) as Record<
  string,
  ComponentType<{ className?: string }>
>;

const SettingCard = ({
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
  <section className="rounded-[30px] border border-white/10 bg-slate-900/80 p-6 shadow-panel backdrop-blur">
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="text-xl font-semibold text-white">{title}</h3>
        {subtitle ? <p className="mt-1 text-sm text-slate-400">{subtitle}</p> : null}
      </div>
      {action}
    </div>
    {children}
  </section>
);

const Field = ({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) => (
  <label className="block">
    <span className="mb-2 block text-sm text-slate-300">{label}</span>
    {children}
    {error ? <span className="mt-2 block text-xs text-brand-100">{error}</span> : null}
  </label>
);

const MetricCard = ({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'danger';
}) => (
  <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
    <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
    <p
      className={`mt-2 text-3xl font-semibold ${
        tone === 'danger' ? 'text-brand-100' : tone === 'success' ? 'text-emerald-100' : 'text-white'
      }`}
    >
      {value}
    </p>
  </div>
);

const HistoryList = <T,>({
  items,
  renderSummary,
}: {
  items: SettingsHistoryEntry<T>[];
  renderSummary: (value: T | null) => string;
}) => (
  <div className="space-y-2">
    {items.length ? (
      items.map((item) => (
        <div key={item.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-white">{item.changedBy}</p>
            <p className="text-xs text-slate-400">{formatDateTime(item.createdAt)}</p>
          </div>
          <p className="mt-2 text-xs text-slate-500">Eski: {renderSummary(item.oldValue)}</p>
          <p className="mt-1 text-xs text-slate-300">Yangi: {renderSummary(item.newValue)}</p>
        </div>
      ))
    ) : (
      <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
        O‘zgarishlar tarixi hali yo‘q.
      </div>
    )}
  </div>
);

export function SystemSettingsPanel() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingSection, setSavingSection] = useState<string | null>(null);
  const [pricingData, setPricingData] = useState<PricingSettingsResponse | null>(null);
  const [commissionsData, setCommissionsData] = useState<CommissionSettingsResponse | null>(null);
  const [limitsData, setLimitsData] = useState<LimitSettingsResponse | null>(null);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [financeReport, setFinanceReport] = useState<FinanceReportResponse | null>(null);
  const [financeRange, setFinanceRange] = useState<FinanceRange>('daily');
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(null);
  const [pendingPricingValues, setPendingPricingValues] = useState<PricingSettings | null>(null);
  const [notificationResult, setNotificationResult] = useState<BroadcastNotificationResponse | null>(
    null,
  );
  const [paymentMethods, setPaymentMethods] = useState<string[]>(['Payme', 'Click']);
  const [paymentMethodsHistory, setPaymentMethodsHistory] = useState<SettingsHistoryEntry<{ methods: string[] }>[]>([]);
  const [newPaymentMethod, setNewPaymentMethod] = useState('');

  const pricingForm = useForm<PricingFormValues>({
    resolver: zodResolver(pricingSchema),
    defaultValues: {
      pricePerKm: 0,
      minimumDeliveryPrice: 0,
    },
  });

  const commissionsForm = useForm<CommissionsFormValues>({
    resolver: zodResolver(commissionsSchema),
    defaultValues: {
      shopCommissionPercent: 0,
      courierCommissionPercent: 0,
    },
  });

  const limitsForm = useForm<LimitsFormValues>({
    resolver: zodResolver(limitsSchema),
    defaultValues: {
      shopNegativeBalanceLimit: 0,
      courierNegativeBalanceLimit: 0,
      warningThresholdType: 'percent',
      warningThresholdValue: 0,
      shopResponseMinutes: 1,
      productPreparationMinutes: 1,
      courierAcceptSeconds: 1,
      maxDeliveryMinutes: 1,
    },
  });

  const categoryForm = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      nameUz: '',
      nameRu: '',
      nameEn: '',
      icon: 'Store',
    },
  });

  const broadcastForm = useForm<BroadcastFormValues>({
    resolver: zodResolver(broadcastSchema),
    defaultValues: {
      audience: 'all',
      title: '',
      message: '',
    },
  });

  const loadSettings = async () => {
    try {
      setLoading(true);
      setError(null);
      const [pricing, commissions, limits, categoriesList, finance, paymentData] = await Promise.all([
        api.getPricingSettings(),
        api.getCommissionSettings(),
        api.getLimitSettings(),
        api.getCategories(),
        api.getFinanceReport(),
        api.getPaymentMethods().catch(() => ({ current: { methods: ['Payme', 'Click'] }, history: [] })),
      ]);

      setPricingData(pricing);
      setCommissionsData(commissions);
      setLimitsData(limits);
      setCategories(categoriesList);
      setFinanceReport(finance);
      setPaymentMethods(paymentData.current?.methods || ['Payme', 'Click']);
      setPaymentMethodsHistory(paymentData.history || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Sozlamalar yuklanmadi');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  useEffect(() => {
    if (pricingData) {
      pricingForm.reset(pricingData.current);
    }
  }, [pricingData, pricingForm]);

  useEffect(() => {
    if (commissionsData) {
      commissionsForm.reset(commissionsData.current);
    }
  }, [commissionsData, commissionsForm]);

  useEffect(() => {
    if (limitsData) {
      limitsForm.reset(limitsData.current);
    }
  }, [limitsData, limitsForm]);

  useEffect(() => {
    if (editingCategory) {
      categoryForm.reset({
        nameUz: editingCategory.nameUz,
        nameRu: editingCategory.nameRu,
        nameEn: editingCategory.nameEn,
        icon: editingCategory.icon,
      });
      return;
    }

    categoryForm.reset({
      nameUz: '',
      nameRu: '',
      nameEn: '',
      icon: 'Store',
    });
  }, [editingCategory, categoryForm]);

  const financeChartData = useMemo(() => {
    if (!financeReport) {
      return [];
    }

    return financeReport.charts[financeRange];
  }, [financeRange, financeReport]);

  const handleConfirmPricing = async () => {
    if (!pendingPricingValues) {
      return;
    }

    try {
      setSavingSection('pricing');
      const response = await api.updatePricingSettings(pendingPricingValues);
      setPricingData(response);
      setPendingPricingValues(null);
    } finally {
      setSavingSection(null);
    }
  };

  const handleSaveCommissions = commissionsForm.handleSubmit(async (values) => {
    try {
      setSavingSection('commissions');
      const response = await api.updateCommissionSettings(values);
      setCommissionsData(response);
      const finance = await api.getFinanceReport();
      setFinanceReport(finance);
    } finally {
      setSavingSection(null);
    }
  });

  const handleSaveLimits = limitsForm.handleSubmit(async (values) => {
    try {
      setSavingSection('limits');
      const response = await api.updateLimitSettings(values);
      setLimitsData(response);
    } finally {
      setSavingSection(null);
    }
  });

  const handleUpdatePaymentMethods = async (nextMethods: string[]) => {
    try {
      setSavingSection('paymentMethods');
      const response = await api.updatePaymentMethods(nextMethods);
      setPaymentMethods(response.current.methods);
      setPaymentMethodsHistory(response.history || []);
    } catch (saveError) {
      alert(saveError instanceof Error ? saveError.message : "To'lov usullarini saqlab bo'lmadi");
    } finally {
      setSavingSection(null);
    }
  };

  const handleAddPaymentMethod = () => {
    if (!newPaymentMethod.trim()) return;
    const next = [...paymentMethods, newPaymentMethod.trim()];
    setNewPaymentMethod('');
    void handleUpdatePaymentMethods(next);
  };

  const handleRemovePaymentMethod = (method: string) => {
    const next = paymentMethods.filter((m) => m !== method);
    void handleUpdatePaymentMethods(next);
  };

  const handleSaveCategory = categoryForm.handleSubmit(async (values) => {
    try {
      setSavingSection('categories');
      if (editingCategory) {
        await api.updateCategory(editingCategory.id, values);
      } else {
        await api.createCategory(values);
      }
      setEditingCategory(null);
      setCategories(await api.getCategories());
    } finally {
      setSavingSection(null);
    }
  });

  const handleDeleteCategory = async (category: AdminCategory) => {
    const confirmed = window.confirm(
      `${category.nameUz} kategoriyasini o‘chirmoqchimisiz? Bog‘liq mahsulot yoki dokon bo‘lsa, tizim ogohlantiradi.`,
    );

    if (!confirmed) {
      return;
    }

    try {
      setSavingSection(`delete-${category.id}`);
      await api.deleteCategory(category.id);
      setCategories(await api.getCategories());
      if (editingCategory?.id === category.id) {
        setEditingCategory(null);
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Kategoriya o‘chirilmadi');
    } finally {
      setSavingSection(null);
    }
  };

  const handleBroadcast = broadcastForm.handleSubmit(async (values) => {
    try {
      setSavingSection('broadcast');
      const response = await api.broadcastNotification(values);
      setNotificationResult(response);
      broadcastForm.reset({
        audience: values.audience,
        title: '',
        message: '',
      });
    } finally {
      setSavingSection(null);
    }
  });

  if (loading && !pricingData && !commissionsData && !limitsData && !financeReport) {
    return (
      <section className="rounded-[32px] border border-white/10 bg-slate-900/80 p-6 shadow-panel backdrop-blur">
        <div className="rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-slate-400">
          Tizim sozlamalari yuklanmoqda...
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="rounded-[32px] border border-white/10 bg-slate-900/80 p-6 shadow-panel backdrop-blur">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-brand-200/80">Tizim sozlamalari</p>
            <h2 className="mt-3 text-2xl font-semibold text-white">Sozlamalar va moliyaviy boshqaruv</h2>
            <p className="mt-2 max-w-3xl text-sm text-slate-400">
              Yetkazib berish narxlari, platforma foizi, limitlar, kategoriyalar, moliyaviy hisobot
              va broadcast xabarlar bir joyda boshqariladi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadSettings()}
            className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm text-white"
          >
            Qayta yuklash
          </button>
        </div>
        {error ? (
          <div className="mt-4 rounded-2xl border border-brand-500/30 bg-brand-500/10 px-4 py-3 text-sm text-brand-100">
            {error}
          </div>
        ) : null}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <SettingCard title="Narx sozlamalari" subtitle="Kilometr va minimal yetkazib berish narxi">
          <form
            className="space-y-4"
            onSubmit={pricingForm.handleSubmit((values) => setPendingPricingValues(values))}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Kilometr narxi (so'm/km)" error={pricingForm.formState.errors.pricePerKm?.message}>
                <input
                  type="number"
                  {...pricingForm.register('pricePerKm', { valueAsNumber: true })}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                />
              </Field>
              <Field
                label="Minimal yetkazib berish narxi"
                error={pricingForm.formState.errors.minimumDeliveryPrice?.message}
              >
                <input
                  type="number"
                  {...pricingForm.register('minimumDeliveryPrice', { valueAsNumber: true })}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                />
              </Field>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <MetricCard
                label="Joriy km narxi"
                value={formatMoney(pricingData?.current.pricePerKm ?? 0)}
              />
              <MetricCard
                label="Joriy minimal narx"
                value={formatMoney(pricingData?.current.minimumDeliveryPrice ?? 0)}
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm text-white"
            >
              <Save className="h-4 w-4" />
              O‘zgarishni ko‘rib chiqish
            </button>
          </form>
        </SettingCard>

        <SettingCard title="Narx o‘zgarishlari tarixi" subtitle="Kim, qachon va nima o‘zgartirgan">
          <HistoryList
            items={pricingData?.history ?? []}
            renderSummary={(value) =>
              value
                ? `${formatMoney(value.pricePerKm)}/km • min ${formatMoney(value.minimumDeliveryPrice)}`
                : 'Bosh qiymat'
            }
          />
        </SettingCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <SettingCard title="Platforma foizi" subtitle="Dokonchi va kuryer uchun alohida foiz">
          <div className="grid gap-3 md:grid-cols-2">
            <MetricCard
              label="Dokonchi foizi"
              value={formatPercent(commissionsData?.current.shopCommissionPercent ?? 0)}
            />
            <MetricCard
              label="Kuryer foizi"
              value={formatPercent(commissionsData?.current.courierCommissionPercent ?? 0)}
            />
          </div>

          <form className="mt-5 space-y-4" onSubmit={(event) => void handleSaveCommissions(event)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="Dokonchilar uchun foiz (%)"
                error={commissionsForm.formState.errors.shopCommissionPercent?.message}
              >
                <input
                  type="number"
                  step="0.1"
                  {...commissionsForm.register('shopCommissionPercent', { valueAsNumber: true })}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                />
              </Field>
              <Field
                label="Kuryerlar uchun foiz (%)"
                error={commissionsForm.formState.errors.courierCommissionPercent?.message}
              >
                <input
                  type="number"
                  step="0.1"
                  {...commissionsForm.register('courierCommissionPercent', { valueAsNumber: true })}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                />
              </Field>
            </div>

            <button
              type="submit"
              disabled={savingSection === 'commissions'}
              className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              <BadgePercent className="h-4 w-4" />
              {savingSection === 'commissions' ? 'Saqlanmoqda...' : 'Foizlarni saqlash'}
            </button>
          </form>
        </SettingCard>

        <SettingCard title="Foiz o‘zgarishlari tarixi">
          <HistoryList
            items={commissionsData?.history ?? []}
            renderSummary={(value) =>
              value
                ? `Dokonchi ${formatPercent(value.shopCommissionPercent)} • Kuryer ${formatPercent(
                    value.courierCommissionPercent,
                  )}`
                : 'Bosh qiymat'
            }
          />
        </SettingCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <SettingCard title="Balans va vaqt limitlari" subtitle="Limitlar, warning va SLA parametrlar">
          <form className="space-y-5" onSubmit={(event) => void handleSaveLimits(event)}>
            <div>
              <p className="mb-3 text-sm font-medium text-white">Balans limit sozlamalari</p>
              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  label="Dokonchi manfiy balans limiti"
                  error={limitsForm.formState.errors.shopNegativeBalanceLimit?.message}
                >
                  <input
                    type="number"
                    {...limitsForm.register('shopNegativeBalanceLimit', { valueAsNumber: true })}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                  />
                </Field>
                <Field
                  label="Kuryer manfiy balans limiti"
                  error={limitsForm.formState.errors.courierNegativeBalanceLimit?.message}
                >
                  <input
                    type="number"
                    {...limitsForm.register('courierNegativeBalanceLimit', { valueAsNumber: true })}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                  />
                </Field>
                <Field label="Ogohlantirish turi">
                  <select
                    {...limitsForm.register('warningThresholdType')}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                  >
                    <option value="percent">Foiz</option>
                    <option value="amount">So'm</option>
                  </select>
                </Field>
                <Field
                  label="Ogohlantirish chegarasi"
                  error={limitsForm.formState.errors.warningThresholdValue?.message}
                >
                  <input
                    type="number"
                    {...limitsForm.register('warningThresholdValue', { valueAsNumber: true })}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                  />
                </Field>
              </div>
            </div>

            <div>
              <p className="mb-3 text-sm font-medium text-white">Vaqt limit sozlamalari</p>
              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  label="Dokonchi javob vaqti (daqiqa)"
                  error={limitsForm.formState.errors.shopResponseMinutes?.message}
                >
                  <input
                    type="number"
                    {...limitsForm.register('shopResponseMinutes', { valueAsNumber: true })}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                  />
                </Field>
                <Field
                  label="Mahsulot tayyorlash vaqti (daqiqa)"
                  error={limitsForm.formState.errors.productPreparationMinutes?.message}
                >
                  <input
                    type="number"
                    {...limitsForm.register('productPreparationMinutes', { valueAsNumber: true })}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                  />
                </Field>
                <Field
                  label="Kuryer qabul vaqti (soniya)"
                  error={limitsForm.formState.errors.courierAcceptSeconds?.message}
                >
                  <input
                    type="number"
                    {...limitsForm.register('courierAcceptSeconds', { valueAsNumber: true })}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                  />
                </Field>
                <Field
                  label="Yetkazib berish maksimal vaqti (daqiqa)"
                  error={limitsForm.formState.errors.maxDeliveryMinutes?.message}
                >
                  <input
                    type="number"
                    {...limitsForm.register('maxDeliveryMinutes', { valueAsNumber: true })}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                  />
                </Field>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSection === 'limits'}
              className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {savingSection === 'limits' ? 'Saqlanmoqda...' : 'Limitlarni saqlash'}
            </button>
          </form>
        </SettingCard>

        <SettingCard title="Limit o‘zgarishlari tarixi">
          <HistoryList
            items={limitsData?.history ?? []}
            renderSummary={(value) =>
              value
                ? `Dokon limit ${formatMoney(value.shopNegativeBalanceLimit)} • Kuryer limit ${formatMoney(
                    value.courierNegativeBalanceLimit,
                  )} • Warning ${value.warningThresholdValue} ${
                    value.warningThresholdType === 'percent' ? '%' : "so'm"
                  } • SLA ${value.shopResponseMinutes}/${value.productPreparationMinutes}/${value.courierAcceptSeconds}/${value.maxDeliveryMinutes}`
                : 'Bosh qiymat'
            }
          />
        </SettingCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr] mt-6">
        <SettingCard title="To'lov usullari sozlamalari" subtitle="Qaysi to'lov ilovalaridan foydalanishni boshqarish">
          <div className="space-y-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={newPaymentMethod}
                onChange={(e) => setNewPaymentMethod(e.target.value)}
                placeholder="Yangi to'lov usuli (masalan: Apelsin)"
                className="flex-1 rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none text-sm"
              />
              <button
                type="button"
                onClick={handleAddPaymentMethod}
                disabled={savingSection === 'paymentMethods'}
                className="rounded-2xl bg-brand-500 px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
              >
                Qo'shish
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400">Joriy to'lov usullari:</p>
              <div className="flex flex-wrap gap-2">
                {paymentMethods.map((method) => (
                  <div
                    key={method}
                    className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] pl-3 pr-2 py-1"
                  >
                    <span className="text-xs text-white">{method}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePaymentMethod(method)}
                      disabled={savingSection === 'paymentMethods'}
                      className="rounded-full p-0.5 text-brand-100 hover:bg-white/10"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {!paymentMethods.length && (
                  <p className="text-xs text-slate-500">To'lov usullari mavjud emas</p>
                )}
              </div>
            </div>
          </div>
        </SettingCard>

        <SettingCard title="To'lov usullari o'zgarishlari tarixi">
          <HistoryList
            items={paymentMethodsHistory}
            renderSummary={(value) =>
              value && Array.isArray(value.methods)
                ? `Usullar: ${value.methods.join(', ')}`
                : 'Bosh qiymat'
            }
          />
        </SettingCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr] mt-6">
        <SettingCard
          title="Kategoriyalar boshqaruvi"
          subtitle="3 tilda nom, ikonka tanlash, tahrirlash va o‘chirish"
        >
          <form className="space-y-4" onSubmit={(event) => void handleSaveCategory(event)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="O'zbek nomi" error={categoryForm.formState.errors.nameUz?.message}>
                <input
                  {...categoryForm.register('nameUz')}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                />
              </Field>
              <Field label="Rus nomi" error={categoryForm.formState.errors.nameRu?.message}>
                <input
                  {...categoryForm.register('nameRu')}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                />
              </Field>
              <Field label="Ingliz nomi" error={categoryForm.formState.errors.nameEn?.message}>
                <input
                  {...categoryForm.register('nameEn')}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                />
              </Field>
              <Field label="Ikonka tanlash" error={categoryForm.formState.errors.icon?.message}>
                <select
                  {...categoryForm.register('icon')}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
                >
                  {iconOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={savingSection === 'categories'}
                className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm text-white disabled:opacity-50"
              >
                {editingCategory ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {savingSection === 'categories'
                  ? 'Saqlanmoqda...'
                  : editingCategory
                    ? 'Kategoriyani saqlash'
                    : "Yangi kategoriya qo'shish"}
              </button>
              {editingCategory ? (
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-white"
                >
                  <X className="h-4 w-4" />
                  Bekor qilish
                </button>
              ) : null}
            </div>
          </form>
        </SettingCard>

        <SettingCard title="Kategoriyalar ro‘yxati">
          <div className="space-y-2">
            {categories.length ? (
              categories.map((category) => {
                const Icon = iconMap[category.icon] ?? Store;

                return (
                  <div key={category.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="rounded-2xl bg-brand-500/15 p-3 text-brand-100">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">{category.nameUz}</p>
                          <p className="mt-1 text-xs text-slate-400">
                            {category.nameRu} • {category.nameEn}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {category.productsCount} mahsulot • {category.shopsCount} dokon
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingCategory(category)}
                          className="rounded-full border border-white/10 px-3 py-2 text-xs text-white"
                        >
                          Tahrirlash
                        </button>
                        <button
                          type="button"
                          disabled={savingSection === `delete-${category.id}`}
                          onClick={() => void handleDeleteCategory(category)}
                          className="inline-flex items-center gap-2 rounded-full bg-brand-500/20 px-3 py-2 text-xs text-brand-100 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          O‘chirish
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
                Kategoriyalar topilmadi.
              </div>
            )}
          </div>
        </SettingCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <SettingCard title="Moliyaviy hisobot" subtitle="Platforma daromadi, foizlar va jurnal">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Jami platforma daromadi"
              value={formatMoney(financeReport?.summary.totalPlatformRevenue ?? 0)}
              tone="success"
            />
            <MetricCard
              label="Dokonchilardan foiz"
              value={formatMoney(financeReport?.summary.sellerCommissionRevenue ?? 0)}
            />
            <MetricCard
              label="Kuryerlardan foiz"
              value={formatMoney(financeReport?.summary.courierCommissionRevenue ?? 0)}
            />
            <MetricCard
              label="Kutilayotgan topup"
              value={`${financeReport?.summary.pendingTopupsCount ?? 0} ta`}
              tone={
                (financeReport?.summary.pendingTopupsCount ?? 0) > 0 ? 'danger' : 'success'
              }
            />
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {(['daily', 'weekly', 'monthly'] as FinanceRange[]).map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => setFinanceRange(range)}
                className={`rounded-full px-4 py-2 text-sm ${
                  financeRange === range
                    ? 'bg-brand-500 text-white'
                    : 'border border-white/10 bg-white/[0.03] text-slate-300'
                }`}
              >
                {range === 'daily' ? 'Kunlik' : range === 'weekly' ? 'Haftalik' : 'Oylik'}
              </button>
            ))}
          </div>

          <div className="mt-5 h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={financeChartData}>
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
                <Line type="monotone" dataKey="totalRevenue" stroke="#34d399" strokeWidth={3} dot={false} />
                <Line
                  type="monotone"
                  dataKey="sellerCommissionRevenue"
                  stroke="#f87171"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="courierCommissionRevenue"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SettingCard>

        <SettingCard title="To‘lovlar jurnali" subtitle="Oxirgi balans operatsiyalari">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financeChartData}>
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
                <Bar dataKey="sellerCommissionRevenue" fill="#fb7185" radius={[8, 8, 0, 0]} />
                <Bar dataKey="courierCommissionRevenue" fill="#38bdf8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-5 space-y-2">
            {financeReport?.paymentJournal.length ? (
              financeReport.paymentJournal.slice(0, 8).map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-white">{entry.actorName}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        {entry.actorType === 'shop' ? 'Dokonchi to‘lovi' : 'Kuryer to‘lovi'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">{formatDateTime(entry.createdAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-white">{formatMoney(entry.amount)}</p>
                      <p className="mt-1 text-xs text-slate-400">{entry.status}</p>
                      <a
                        href={entry.receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex text-xs text-brand-100 underline decoration-dotted"
                      >
                        Chek
                      </a>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
                To‘lovlar jurnali bo‘sh.
              </div>
            )}
          </div>
        </SettingCard>
      </div>

      <SettingCard
        title="Tizim xabarlari"
        subtitle="Barcha foydalanuvchilar, faqat kuryerlar yoki faqat dokonchilarga xabar yuborish"
      >
        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <form className="space-y-4" onSubmit={(event) => void handleBroadcast(event)}>
            <Field label="Qabul qiluvchilar">
              <select
                {...broadcastForm.register('audience')}
                className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
              >
                <option value="all">Barcha foydalanuvchilar</option>
                <option value="couriers">Faqat kuryerlar</option>
                <option value="shops">Faqat dokonchilar</option>
              </select>
            </Field>
            <Field label="Sarlavha" error={broadcastForm.formState.errors.title?.message}>
              <input
                {...broadcastForm.register('title')}
                className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
              />
            </Field>
            <Field label="Xabar matni" error={broadcastForm.formState.errors.message?.message}>
              <textarea
                {...broadcastForm.register('message')}
                className="min-h-[140px] w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none"
              />
            </Field>
            <button
              type="submit"
              disabled={savingSection === 'broadcast'}
              className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              <BellRing className="h-4 w-4" />
              {savingSection === 'broadcast' ? 'Yuborilmoqda...' : 'Push notification yuborish'}
            </button>
          </form>

          <div className="space-y-4">
            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-4">
              <p className="text-sm text-slate-300">Target qoidalari</p>
              <ul className="mt-3 space-y-2 text-sm text-slate-400">
                <li>`Barcha foydalanuvchilar` mijoz, dokonchi va kuryer qatlamlarini qamrab oladi.</li>
                <li>`Faqat kuryerlar` yetkazib berish tarmog‘i uchun operativ ogohlantirishlar uchun.</li>
                <li>`Faqat dokonchilar` aksiya, vaqt limiti yoki balans ogohlantirishlari uchun.</li>
              </ul>
            </div>

            {notificationResult ? (
              <div className="rounded-[24px] border border-emerald-500/20 bg-emerald-500/10 p-4">
                <p className="text-sm font-medium text-emerald-100">Xabar yuborildi</p>
                <p className="mt-2 text-sm text-slate-100">{notificationResult.title}</p>
                <p className="mt-1 text-sm text-slate-300">{notificationResult.message}</p>
                <p className="mt-3 text-xs text-emerald-100">
                  {notificationResult.recipientCount} ta qabul qiluvchiga yo‘naltirildi •{' '}
                  {formatDateTime(notificationResult.createdAt)}
                </p>
              </div>
            ) : (
              <div className="rounded-[24px] border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
                Yuborilgan oxirgi tizim xabari shu yerda ko‘rinadi.
              </div>
            )}
          </div>
        </div>
      </SettingCard>

      {pendingPricingValues ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4">
          <div className="w-full max-w-lg rounded-[28px] border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-xl font-semibold text-white">Narx o‘zgarishini tasdiqlash</h3>
            <p className="mt-2 text-sm text-slate-400">
              Kilometr narxi va minimal yetkazib berish narxi yangilanadi. Tasdiqlaysizmi?
            </p>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <MetricCard label="Yangi km narxi" value={formatMoney(pendingPricingValues.pricePerKm)} />
              <MetricCard
                label="Yangi minimal narx"
                value={formatMoney(pendingPricingValues.minimumDeliveryPrice)}
              />
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingPricingValues(null)}
                className="rounded-full border border-white/10 px-4 py-2 text-sm text-white"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={savingSection === 'pricing'}
                onClick={() => void handleConfirmPricing()}
                className="rounded-full bg-brand-500 px-4 py-2 text-sm text-white disabled:opacity-50"
              >
                {savingSection === 'pricing' ? 'Saqlanmoqda...' : 'Tasdiqlash'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
