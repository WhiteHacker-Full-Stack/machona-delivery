import React from 'react';
import ReactDOM from 'react-dom/client';
import {
  ArrowRight,
  Bike,
  ChartColumnBig,
  Clock3,
  Download,
  MapPinned,
  Monitor,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
} from 'lucide-react';

import './index.css';
import './landing.css';

type DeviceView = 'windows' | 'mac' | 'android';

type AppShowcase = {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  accent: string;
  metrics: string[];
  views: Record<
    DeviceView,
    {
      title: string;
      subtitle: string;
      chips: string[];
      statLabel: string;
      statValue: string;
    }
  >;
};

const appShowcases: AppShowcase[] = [
  {
    id: 'client',
    eyebrow: 'Mijoz Ilovasi',
    title: 'Buyurtma berish jarayonini iliq va tez ko‘rinishga olib kiradi.',
    description:
      'Mijozlar uchun yaratilgan tajriba katalogdan checkout va trackinggacha silliq, tushunarli va yuqori ishonch hissini beradi.',
    accent: 'from-[#ff6b4a]/25 via-[#ff9a3c]/10 to-transparent',
    metrics: ['Live tracking', 'Nearby shops', 'Smart cart'],
    views: {
      windows: {
        title: 'Windows preview',
        subtitle: 'Order flow dashboard',
        chips: ['Address switcher', 'Dynamic promos', 'Fast reorder'],
        statLabel: 'Daily orders',
        statValue: '2,480',
      },
      mac: {
        title: 'Mac preview',
        subtitle: 'Premium browsing layout',
        chips: ['Category rails', 'Smooth search', 'Map focus'],
        statLabel: 'Avg. basket',
        statValue: '84,000 so\'m',
      },
      android: {
        title: 'Android preview',
        subtitle: 'One-hand mobile flow',
        chips: ['GPS address', 'Instant pay', 'Courier ETA'],
        statLabel: 'ETA',
        statValue: '18 min',
      },
    },
  },
  {
    id: 'seller',
    eyebrow: 'Dokonchi Ilovasi',
    title: 'Dokon boshqaruvini savdo, tayyorlash va balans atrofida jamlaydi.',
    description:
      'Mahsulotlar, incoming orderlar va moliya hisobi bir joyga yig‘ilgan. Tayyorlash tempi va daromad holati bir qarashda bilinadi.',
    accent: 'from-[#3bd2c4]/25 via-[#3bd2c4]/10 to-transparent',
    metrics: ['Product control', 'Kitchen pace', 'Balance topups'],
    views: {
      windows: {
        title: 'Windows preview',
        subtitle: 'Ops-focused workspace',
        chips: ['Bulk actions', 'Live queue', 'Top sellers'],
        statLabel: 'Today sales',
        statValue: '14.2M',
      },
      mac: {
        title: 'Mac preview',
        subtitle: 'Calm merchant cockpit',
        chips: ['Margin snapshot', 'Rating pulse', 'Inventory health'],
        statLabel: 'Prep score',
        statValue: '92%',
      },
      android: {
        title: 'Android preview',
        subtitle: 'Fast back-office mobile',
        chips: ['Accept / reject', 'Ready state', 'Proof upload'],
        statLabel: 'Incoming',
        statValue: '7 active',
      },
    },
  },
  {
    id: 'courier',
    eyebrow: 'Kuryer Ilovasi',
    title: 'Kuryerlar uchun harakat, yo‘nalish va pul oqimini bir ritmga soladi.',
    description:
      'Online/offline status, incoming offerlar, pickup bosqichlari va balance nazorati bir ekranli qarorlarni tezlashtiradi.',
    accent: 'from-[#ffc35c]/25 via-[#ff6b4a]/10 to-transparent',
    metrics: ['Offer timer', 'Route focus', 'Payout visibility'],
    views: {
      windows: {
        title: 'Windows preview',
        subtitle: 'Dispatch wall',
        chips: ['Fleet pulse', 'Zone load', 'Delay flags'],
        statLabel: 'Active couriers',
        statValue: '184',
      },
      mac: {
        title: 'Mac preview',
        subtitle: 'Navigation intelligence',
        chips: ['Route density', 'Drop batches', 'Live notes'],
        statLabel: 'Avg. speed',
        statValue: '21 km/h',
      },
      android: {
        title: 'Android preview',
        subtitle: 'Pocket delivery control',
        chips: ['Accept offer', 'Arrived at shop', 'Delivered'],
        statLabel: 'Today earned',
        statValue: '186,000',
      },
    },
  },
];

const deviceLabels: Record<DeviceView, string> = {
  windows: 'Windows package',
  mac: 'Mac dmg',
  android: 'Android apk',
};

const deviceExtensions: Record<DeviceView, string> = {
  windows: 'exe',
  mac: 'dmg',
  android: 'apk',
};

const getDownloadPath = (appId: string, device: DeviceView) =>
  `/downloads/machona-${appId}-${device}.${deviceExtensions[device]}`;

const StatPill = ({ value }: { value: string }) => (
  <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-200">
    {value}
  </span>
);

const SectionLabel = ({ value }: { value: string }) => (
  <p className="text-xs uppercase tracking-[0.28em] text-[#c9c2b6]">{value}</p>
);

const PreviewScaffold = ({
  app,
  view,
}: {
  app: AppShowcase;
  view: DeviceView;
}) => {
  const data = app.views[view];

  if (view === 'android') {
    return (
      <div className="preview-phone h-[420px] p-3">
        <div className="phone-notch" />
        <div className="mt-3 h-full rounded-[28px] bg-[#0d1218] p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>9:41</span>
            <span>Machona Live</span>
            <span>100%</span>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">{data.subtitle}</p>
              <p className="mt-1 text-base font-semibold text-white">{app.eyebrow}</p>
            </div>
            <div className="rounded-2xl bg-white/5 p-3 text-white">
              <Smartphone className="h-4 w-4" />
            </div>
          </div>
          <div className="mini-map relative mt-4 h-40 overflow-hidden rounded-[24px] border border-white/10">
            <span className="road-line road-a" />
            <span className="road-line road-b" />
            <span className="road-line road-c" />
            <span className="absolute left-[18%] top-[28%] h-3 w-3 rounded-full bg-[#ff9a3c]" />
            <span className="absolute right-[20%] top-[58%] h-3 w-3 rounded-full bg-[#3bd2c4]" />
            <span className="absolute bottom-[18%] left-[46%] h-3 w-3 rounded-full bg-[#ff6b4a]" />
          </div>
          <div className="mt-4 grid gap-3">
            <div className="rounded-[22px] border border-white/10 bg-white/[0.04] p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-white">{data.statLabel}</p>
                <p className="text-sm font-semibold text-[#ffc35c]">{data.statValue}</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {data.chips.map((chip) => (
                  <StatPill key={chip} value={chip} />
                ))}
              </div>
            </div>
            <div className="flex gap-3">
              <div className="flex-1 rounded-[20px] bg-[#1b232d] px-4 py-3 text-center text-sm text-white">
                Primary
              </div>
              <div className="rounded-[20px] border border-white/10 px-4 py-3 text-sm text-slate-300">
                ETA
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="preview-window h-[420px]">
      <div className="window-topline flex items-center justify-between px-5 py-4">
        <div className="flex items-center gap-2">
          {view === 'mac' ? (
            <>
              <span className="traffic dot-red" />
              <span className="traffic dot-gold" />
              <span className="traffic dot-green" />
            </>
          ) : (
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <span className="h-2 w-2 rounded-full bg-white/20" />
              <span className="h-2 w-2 rounded-full bg-white/20" />
              <span className="h-2 w-2 rounded-full bg-white/20" />
            </div>
          )}
        </div>
        <span className="text-xs text-slate-400">{data.title}</span>
        <span className="rounded-full border border-white/10 px-2 py-1 text-[10px] text-slate-400">
          {view === 'mac' ? 'Mac' : 'Windows'}
        </span>
      </div>
      <div className="grid h-[calc(100%-57px)] grid-cols-[88px_1fr]">
        <div className="sidebar-strip border-r border-white/10 px-3 py-4">
          <div className="flex h-full flex-col justify-between">
            <div className="space-y-3">
              <div className="rounded-2xl bg-white/[0.06] p-3 text-white">
                {view === 'mac' ? <ChartColumnBig className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
              </div>
              <div className="rounded-2xl border border-white/10 p-3 text-slate-400">
                <MapPinned className="h-4 w-4" />
              </div>
              <div className="rounded-2xl border border-white/10 p-3 text-slate-400">
                <Clock3 className="h-4 w-4" />
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 p-3 text-slate-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">{data.subtitle}</p>
              <p className="mt-1 text-lg font-semibold text-white">{app.eyebrow}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-right">
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">{data.statLabel}</p>
              <p className="mt-1 text-lg font-semibold text-[#ffc35c]">{data.statValue}</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-[1.2fr_0.8fr] gap-4">
            <div className="mini-map relative h-52 overflow-hidden rounded-[24px] border border-white/10">
              <span className="road-line road-a" />
              <span className="road-line road-b" />
              <span className="road-line road-c" />
              <span className="absolute left-[16%] top-[22%] h-3 w-3 rounded-full bg-[#ff6b4a]" />
              <span className="absolute left-[54%] top-[38%] h-3 w-3 rounded-full bg-[#3bd2c4]" />
              <span className="absolute right-[18%] bottom-[20%] h-3 w-3 rounded-full bg-[#ffc35c]" />
            </div>
            <div className="space-y-3">
              {data.chips.map((chip) => (
                <div
                  key={chip}
                  className="rounded-[22px] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-200"
                >
                  {chip}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-[20px] bg-white/[0.05] p-3">
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">Velocity</p>
              <p className="mt-2 text-lg font-semibold text-white">Fast</p>
            </div>
            <div className="rounded-[20px] bg-white/[0.05] p-3">
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">Mood</p>
              <p className="mt-2 text-lg font-semibold text-white">Clear</p>
            </div>
            <div className="rounded-[20px] bg-white/[0.05] p-3">
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">Focus</p>
              <p className="mt-2 text-lg font-semibold text-white">Live</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

function LandingPage() {
  return (
    <div className="landing-shell landing-grid">
      <div className="mx-auto max-w-[1500px] px-4 py-6 md:px-8">
        <header className="landing-glass relative overflow-hidden rounded-[34px] px-6 py-7 md:px-8">
          <span className="hero-orb hero-orb-a" />
          <span className="hero-orb hero-orb-b" />
          <div className="relative z-10 flex flex-col gap-8 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-4xl">
              <SectionLabel value="Machona Ecosystem Showcase" />
              <h1 className="landing-title mt-4 max-w-4xl text-4xl font-semibold text-white md:text-6xl">
                Bir landing page ichida barcha ilovalar uchun
                <span className="block bg-gradient-to-r from-[#ff6b4a] via-[#ffc35c] to-[#3bd2c4] bg-clip-text text-transparent">
                  Windows, Mac va Android ko‘rinishlari.
                </span>
              </h1>
              <p className="mt-5 max-w-3xl text-base leading-7 text-slate-300 md:text-lg">
                Machona platformasining mijoz, dokonchi va kuryer tajribalarini bitta premium
                sahifada ko‘rsatadigan showcase. Har rol uchun desktop va mobile ko‘rinishlar
                vizual hikoya sifatida joylashtirilgan.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <StatPill value="3 ilova" />
                <StatPill value="9 showcase preview" />
                <StatPill value="React + TypeScript" />
                <StatPill value="Intentional visual language" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 xl:w-[420px]">
              <div className="landing-glass rounded-[26px] p-4">
                <div className="rounded-2xl bg-[#ff6b4a]/14 p-3 text-[#ff9a3c]">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <p className="mt-4 text-sm text-slate-400">Client flow</p>
                <p className="mt-1 text-2xl font-semibold text-white">Fast cart</p>
              </div>
              <div className="landing-glass rounded-[26px] p-4">
                <div className="rounded-2xl bg-[#3bd2c4]/14 p-3 text-[#3bd2c4]">
                  <Store className="h-5 w-5" />
                </div>
                <p className="mt-4 text-sm text-slate-400">Seller ops</p>
                <p className="mt-1 text-2xl font-semibold text-white">Live queue</p>
              </div>
              <div className="landing-glass rounded-[26px] p-4">
                <div className="rounded-2xl bg-[#ffc35c]/14 p-3 text-[#ffc35c]">
                  <Bike className="h-5 w-5" />
                </div>
                <p className="mt-4 text-sm text-slate-400">Courier pace</p>
                <p className="mt-1 text-2xl font-semibold text-white">Route pulse</p>
              </div>
            </div>
          </div>
        </header>

        <section className="mt-6 flex flex-wrap gap-3">
          {appShowcases.map((app) => (
            <a
              key={app.id}
              href={`#${app.id}`}
              className="landing-glass rounded-full px-5 py-3 text-sm text-slate-200 transition hover:bg-white/[0.08]"
            >
              {app.eyebrow}
            </a>
          ))}
        </section>

        <main className="mt-6 space-y-6">
          {appShowcases.map((app) => (
            <section
              key={app.id}
              id={app.id}
              className={`landing-glass overflow-hidden rounded-[34px] bg-gradient-to-br ${app.accent} p-5 md:p-6`}
            >
              <div className="grid gap-6 xl:grid-cols-[0.44fr_0.56fr]">
                <div className="rounded-[28px] border border-white/10 bg-[#0e131a]/80 p-5">
                  <SectionLabel value={app.eyebrow} />
                  <h2 className="landing-title mt-4 text-3xl font-semibold text-white md:text-4xl">
                    {app.title}
                  </h2>
                  <p className="mt-4 max-w-xl text-base leading-7 text-slate-300">
                    {app.description}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    {app.metrics.map((metric) => (
                      <StatPill key={metric} value={metric} />
                    ))}
                  </div>

                  <div className="mt-8 space-y-4">
                    <div className="rounded-[26px] border border-white/10 bg-white/[0.04] p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm text-slate-400">3 ko‘rinishli taqdimot</p>
                          <p className="mt-1 text-xl font-semibold text-white">
                            Windows + Mac + Android
                          </p>
                        </div>
                        <div className="rounded-2xl bg-white/5 p-3 text-white">
                          <Sparkles className="h-5 w-5" />
                        </div>
                      </div>
                    </div>

                    <div className="rounded-[26px] border border-white/10 bg-[#121821]/90 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm text-slate-300">Lokal download tugmalari</p>
                          <p className="mt-1 text-xs text-slate-500">
                            Fayllar hozir kompyuteringizdan serve qilinadi. Mac uchun `dmg`,
                            Android uchun `apk`, Windows uchun esa portable `.exe` beriladi.
                          </p>
                        </div>
                        <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-100">
                          Local host active
                        </span>
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        {(['windows', 'mac', 'android'] as DeviceView[]).map((device) => (
                          <a
                            key={device}
                            href={getDownloadPath(app.id, device)}
                            download
                            className="inline-flex items-center justify-between rounded-[22px] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white transition hover:bg-white/[0.08]"
                          >
                            <span>{deviceLabels[device]}</span>
                            <Download className="h-4 w-4 text-[#ffc35c]" />
                          </a>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-[24px] border border-white/10 bg-white/[0.04] p-4">
                        <Monitor className="h-5 w-5 text-[#ff9a3c]" />
                        <p className="mt-4 text-sm text-slate-400">Desktop utility</p>
                        <p className="mt-1 text-lg font-semibold text-white">Windows</p>
                      </div>
                      <div className="rounded-[24px] border border-white/10 bg-white/[0.04] p-4">
                        <ChartColumnBig className="h-5 w-5 text-[#3bd2c4]" />
                        <p className="mt-4 text-sm text-slate-400">Premium polish</p>
                        <p className="mt-1 text-lg font-semibold text-white">Mac</p>
                      </div>
                      <div className="rounded-[24px] border border-white/10 bg-white/[0.04] p-4">
                        <Smartphone className="h-5 w-5 text-[#ffc35c]" />
                        <p className="mt-4 text-sm text-slate-400">Pocket-first flow</p>
                        <p className="mt-1 text-lg font-semibold text-white">Android</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 xl:grid-cols-2">
                  <div className="space-y-4 xl:col-span-2 xl:grid xl:grid-cols-2 xl:gap-4 xl:space-y-0">
                    <PreviewScaffold app={app} view="windows" />
                    <PreviewScaffold app={app} view="mac" />
                  </div>
                  <div className="xl:col-span-2 xl:mx-auto xl:w-[320px]">
                    <PreviewScaffold app={app} view="android" />
                  </div>
                </div>
              </div>
            </section>
          ))}
        </main>

        <footer className="landing-glass mt-6 rounded-[34px] px-6 py-7 md:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <SectionLabel value="Landing Ready" />
              <h2 className="landing-title mt-3 text-3xl font-semibold text-white">
                Machona ekotizimi uchun vizual showcase tayyor.
              </h2>
              <p className="mt-3 text-slate-300">
                Bu sahifa mavjud admin panelni buzmaydi va alohida landing sifatida ishlaydi.
                Hozir lokal build artifactlar shu kompyuterdan tarqatiladi. Mac uchun `dmg`,
                Android uchun `apk`, Windows uchun esa portable `exe` beriladi; keyingi
                bosqichda signed installer va store-ready build jarayonini ham qo‘shamiz.
              </p>
            </div>
            <a
              href="/"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-950"
            >
              Admin panelga qaytish
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LandingPage />
  </React.StrictMode>,
);
