# Machona Project Handoff

 Oxirgi yangilanish: `2026-06-04`

Bu fayl yangi chatda loyihani shu holatidan davom ettirish uchun tayyorlangan to'liq kontekst faylidir.
Yangi chatda shunchaki shu faylni o'qitib, davom ettirishni so'rash kifoya.

## 1. Loyiha nima?

`Machona` ko'p tomonli delivery platformasi.
Hozir repo ichida 5 ta asosiy qism bor:

- `backend/` — Express + TypeScript + Prisma + PostgreSQL
- `mobile/` — mijoz ilovasi, Expo React Native
- `seller-mobile/` — dokonchi ilovasi, Expo React Native
- `courier-mobile/` — kuryer ilovasi, Expo React Native
- `admin-web/` — superadmin paneli, React + TypeScript + Tailwind + Recharts

## 2. Texnologiyalar

### Backend

- Node.js
- Express
- TypeScript
- Prisma
- PostgreSQL
- WebSocket (`ws`)
- JWT auth

### Mobile apps

- Expo
- React Native
- React Navigation
- i18n
- `react-native-maps`
- `react-native-chart-kit`

### Admin web

- React.js
- TypeScript
- Vite
- Tailwind CSS
- Recharts
- Leaflet / React Leaflet
- React Table (`@tanstack/react-table`)
- `xlsx` export

## 3. Hozirgi umumiy holat

Platformaning asosiy vertikalari qurilgan:

- mijoz auth, home, search, cart, order, tracking, profile, addresses, order history
- dokonchi auth, profile, balance, products, orders, stats
- kuryer auth, profile, online/offline, map, order accept flow, history, stats
- superadmin dashboard va users management

Asosiy oqimlar ishlaydi, lekin ba'zi joylari hali demo yoki infra darajada to'liq production emas.

## 4. Mijoz ilovasi (`mobile/`)

### Qilinganlar

- Login:
  - `+998` telefon format
  - kirish validatsiyasi
  - 3 til: uz/ru/en
- Register:
  - ism, familiya, telefon
  - manzil qo'shish
  - xaritada pin qo'yish
  - qo'lda manzil yozish
- Home:
  - joriy manzil
  - category filter
  - GPS asosida nearby shops
  - radius bo'yicha qidiruv
- Shop details:
  - category bo'yicha mahsulotlar
  - qidiruv
  - cart ga qo'shish
- Cart:
  - itemlar
  - total
  - delivery price
  - order creation
- Order tracking:
  - `pending`
  - `confirmed`
  - `preparing`
  - `finding_courier`
  - `courier_to_shop`
  - `courier_to_client`
  - `delivered`
  - `rejected`
- Delivered'dan keyin:
  - shop rating
  - courier rating
  - comment
- Profile:
  - user info
  - logout
  - language switch
- Addresses management:
  - list
  - map pins
  - add/edit/delete
  - default address
- Order history:
  - all/completed/cancelled filter
  - order detail

### Muhim izoh

- Push hozir local notification darajasida.
- Real remote push hali yo'q.
- Auth hozir OTP emas, soddalashtirilgan login.

## 5. Dokonchi ilovasi (`seller-mobile/`)

### Qilinganlar

- Registration:
  - phone
  - ism/familiya
  - shop name
  - category
  - map address
- Profile:
  - shop info
  - image
  - online/offline
  - settings
- Balance:
  - total earned
  - balance
  - topup request
  - receipt upload URI
- Products management:
  - products list
  - category filter
  - search
  - grouped by category
  - availability toggle
  - add/edit/delete
  - bulk unavailable
  - bulk delete
- Orders management:
  - incoming full-screen order
  - `BOR / YO'Q`
  - timer
  - active orders
  - `TAYYOR`
  - preparation warning
  - history
- Stats:
  - summary
  - charts
  - finance report
  - comments / rating analysis

### Muhim izoh

- Product image upload hozir real Firebase/S3 emas.
- Local URI / URL flow ishlatilgan.
- Push fully remote emas.

## 6. Kuryer ilovasi (`courier-mobile/`)

### Qilinganlar

- Registration/login
- Profile
- Rating va total deliveries ko'rsatish
- Big online/offline toggle
- Balance + warning + block state
- Topup request
- GPS sending:
  - online bo'lsa location update
  - foreground oqim ishlaydi
- Order accept flow:
  - realtime incoming order overlay
  - accept / skip
  - countdown
  - active order stages:
    - to shop
    - pickup
    - to client
    - delivered
- Delay warning responses
- Map screen:
  - self location
  - nearby shops
  - route
  - navigation launch
  - background-style tracking logic
- History:
  - today/week/month
  - deliveries list
- Stats:
  - total deliveries
  - earned
  - rating
  - avg delivery time
  - charts
  - finance
- Balance history:
  - order fee operations
  - topups

### Muhim izoh

- Background tracking Expo production/dev build uchun yaxshiroq.
- Expo Go ichida cheklanish bo'lishi mumkin.
- Remote push hali yo'q.

## 7. Superadmin web paneli (`admin-web/`)

### Dashboard qilingan

- Stat cards:
  - today orders
  - today gross volume
  - today platform revenue
  - active users
- Realtime map:
  - online shops
  - online couriers
  - active order routes
- Active orders panel
- Alerts panel
- Charts:
  - daily orders
  - hourly distribution
  - platform revenue
- Quick actions:
  - user search
  - courier block/unblock
  - topup confirm

### Users management qilingan

3 bo'lim:

- `Mijozlar`
- `Dokonchilar`
- `Kuryerlar`

Har biri uchun:

- table
- search
- filter
- pagination
- page size selector
- CSV export
- Excel export
- detail panel
- map auto-center on selected record change
- block reason required in management panel
- finance/topup history sections expanded

### Settings & finance qilingan

- pricing settings
- commissions settings
- balance/time limits
- settings change history
- category CRUD with icon
- finance report charts
- payment journal
- broadcast notification form

### Orders control & reports qilingan

- full orders list with filters
- order detail modal
- route map + timeline + notification responses
- problematic cases journal
- summary report cards
- shops/couriers ranking
- geographic activity map
- xlsx export payload + frontend export
- admin realtime refresh for reports panel

### Landing page qilingan

- alohida `landing.html` entry
- 3 ilova showcase
- har biri uchun `Windows`, `Mac`, `Android` preview
- admin paneldan mustaqil sahifa
- har bir ilova uchun lokal download tugmalari ishlaydi
- download fayllar `admin-web/public/downloads/` ichida servis qilinadi
- zip bundle generator script:
  - `admin-web/scripts/generate-download-bundles.sh`
- hozirgi downloadlar real installer emas:
  - source/demo zip bundle
  - keyin Electron/Tauri yoki store build orqali haqiqiy distributive qilish mumkin

#### Mijoz detail

- personal info
- addresses list
- map
- full orders history
- block/unblock
- block reason

#### Dokonchi detail

- shop info
- map
- products list
- sales history
- finance
- topups
- confirm/reject topup
- block/unblock with reason

#### Kuryer detail

- profile
- current location map
- delivery history
- finance
- topups
- confirm/reject topup
- block/unblock with reason

### Muhim izoh

- Admin route'lar hozir auth bilan yopilmagan.
- Hozir open admin API.
- Bundle hajmi katta, Vite warning chiqadi.

## 8. Backend API holati

### Mijoz uchun

- `POST /api/auth/login`
- `POST /api/auth/register`
- `GET /api/users/me`
- `PUT /api/users/me`
- address CRUD
- catalog endpoints
- order create
- order tracking
- rating submit
- order history

### Dokonchi uchun

- seller auth/register/login/me/update
- seller products CRUD
- bulk update/delete
- seller orders management
- seller stats summary/report

### Kuryer uchun

- courier auth/register/login/me/update
- courier status update
- courier location update
- courier map overview
- courier order accept/skip
- courier stage updates
- courier history/stats/balance history

### Admin uchun

#### Dashboard

- `GET /api/admin/dashboard/stats`
- `GET /api/admin/orders/active`
- `GET /api/admin/alerts`
- `GET /api/admin/users/search`
- `POST /api/admin/couriers/:courierId/toggle-block`
- `POST /api/admin/balance-topups/:topupId/confirm`

#### Users management

- `GET /api/admin/users`
- `GET /api/admin/users/:id`
- `POST /api/admin/users/:id/block`
- `POST /api/admin/users/:id/unblock`
- `GET /api/admin/shops`
- `GET /api/admin/shops/:id`
- `POST /api/admin/shops/:id/block`
- `POST /api/admin/shops/:id/unblock`
- `GET /api/admin/couriers`
- `GET /api/admin/couriers/:id`
- `POST /api/admin/couriers/:id/block`
- `POST /api/admin/couriers/:id/unblock`
- `POST /api/admin/balance-topups/:id/reject`

#### Settings / finance

- `GET /api/admin/settings/pricing`
- `PUT /api/admin/settings/pricing`
- `GET /api/admin/settings/commissions`
- `PUT /api/admin/settings/commissions`
- `GET /api/admin/settings/limits`
- `PUT /api/admin/settings/limits`
- `GET /api/admin/categories`
- `POST /api/admin/categories`
- `PUT /api/admin/categories/:id`
- `DELETE /api/admin/categories/:id`
- `GET /api/admin/finance/report`
- `POST /api/admin/notifications/broadcast`

#### Orders / reports

- `GET /api/admin/orders`
- `GET /api/admin/orders/:id`
- `GET /api/admin/reports/summary`
- `GET /api/admin/reports/shops`
- `GET /api/admin/reports/couriers`
- `GET /api/admin/alerts/history`
- `GET /api/admin/reports/export`

## 9. Realtime arxitektura

Backend `ws` server ishlatadi.

Realtime kanallar:

- `/ws`
  - order subscription
  - shop subscription
  - courier subscription
- `/admin/realtime`
  - admin refresh events

Realtime eventlar order flow markaziy nuqtalaridan yuboriladi.

Hozir admin panel event olganda to'liq snapshot qayta fetch qiladi.

## 10. Prisma / Database holati

### Jadvallar

- `users`
- `addresses`
- `categories`
- `admin_settings`
- `admin_setting_changes`
- `admin_broadcast_notifications`
- `shops`
- `products`
- `orders`
- `order_notifications`
- `order_items`
- `order_status_history`
- `ratings`
- `shop_balance`
- `balance_topups`
- `couriers`
- `courier_location`
- `courier_balance`
- `courier_orders`
- `route_history`

### Yangi qo'shilgan muhim maydonlar

- `users.is_blocked`
- `users.block_reason`
- `categories.icon`
- `shops.is_blocked`
- `shops.block_reason`
- `couriers.block_reason`
- `balance_topups.status = pending | confirmed | rejected`

### Juda muhim

Schema kodda yangilangan, lekin DB ga migration qo'llash kerak bo'lishi mumkin.

Yangi chatda birinchi tekshiriladigan ish:

```bash
cd backend
npx prisma generate
npx prisma validate
npx prisma migrate dev
```

Agar mavjud production-like DB bo'lsa, ehtiyotkorlik bilan migration strategy tanlanadi.

## 11. Hozirgacha build / verification holati

Oxirgi ma'lum ishlagan tekshiruvlar:

### Backend

- `npx prisma generate` — OK
- `npx prisma validate` — OK
- `npm run build` — OK

### Mijoz mobil

- `npx tsc --noEmit` — oldingi bosqichlarda OK

### Dokonchi mobil

- `npx tsc --noEmit` — oldingi bosqichlarda OK

### Kuryer mobil

- `npx tsc --noEmit` — oldingi bosqichlarda OK

### Admin web

- `npm install` — OK
- `npm run build` — OK

### Ogohlantirishlar

- `admin-web` buildda bundle size warning bor
- `admin-web npm install` dan keyin `1 high severity vulnerability` audit warning chiqqan

## 12. Hali to'liq bitmagan yoki production emas joylar

### Infra / production gaplar

- SMS OTP auth yo'q
- Remote push notification yo'q
- Firebase Storage / AWS S3 real upload yo'q
- Admin auth yo'q
- Background location full production flow to'liq emas
- Payment integratsiya real emas
- Superadmin "manual intervention" chuqur oqimi hali sodda

### Business/demo oqimlar

- Buyurtma lifecycle'ning bir qismi timer/simulator bilan yuradi
- Ba'zi courier/shop assignment oqimlari demo fallback'larga ega

### DX / code quality

- Admin web bundle katta
- API route'lar role-based auth bilan himoyalanmagan
- Ba'zi list endpointlar DB-level pagination emas, memory-level filter + paginate qilmoqda
- Export client-side ishlaydi

## 13. Yangi chatda qaerdan davom etish mumkin?

Eng mantiqli keyingi yo'nalishlar:

1. `Prisma migrations`ni tozalash va DB ga qo'llash
2. `Admin auth + role-based access control`
3. `Firebase/S3 upload`
4. `Remote push notifications`
5. `Payment gateway (Payme/Click)` real integratsiyasi
6. `DB-level pagination/filter/sort` admin listlarda
7. `Admin manual intervention`ni kengaytirish
8. `Testing`:
   - API integration tests
   - mobile critical flow tests
   - admin web smoke tests

## 14. Ishga tushirish

### Hozirgi lokal URL manzillar

Asosiy servislar odatda shu manzillarda ishlatiladi:

- backend API: `http://127.0.0.1:4000`
- backend health: `http://127.0.0.1:4000/api/health`
- admin web: `http://127.0.0.1:5174/`
- landing page: `http://127.0.0.1:5174/landing.html`
- mijoz web app: `http://127.0.0.1:3011`
- dokonchi web app: `http://127.0.0.1:3012`
- kuryer web app: `http://127.0.0.1:3013`
- PostgreSQL: `127.0.0.1:5433`

Download manzillari:

- client Android APK: `http://127.0.0.1:5174/downloads/machona-client-android.apk`
- seller Android APK: `http://127.0.0.1:5174/downloads/machona-seller-android.apk`
- courier Android APK: `http://127.0.0.1:5174/downloads/machona-courier-android.apk`
- client Windows EXE: `http://127.0.0.1:5174/downloads/machona-client-windows.exe`
- seller Windows EXE: `http://127.0.0.1:5174/downloads/machona-seller-windows.exe`
- courier Windows EXE: `http://127.0.0.1:5174/downloads/machona-courier-windows.exe`
- client Mac DMG: `http://127.0.0.1:5174/downloads/machona-client-mac.dmg`
- seller Mac DMG: `http://127.0.0.1:5174/downloads/machona-seller-mac.dmg`
- courier Mac DMG: `http://127.0.0.1:5174/downloads/machona-courier-mac.dmg`

Izoh:

- agar `admin-web` dev server boshqa portga o'tsa, download va landing URL ham o'sha portga mos ravishda almashadi
- telefon orqali lokal test qilishda `127.0.0.1` o'rniga kompyuterning LAN IP manzili ishlatiladi
- Expo `exp://...` manzili har safar Wi‑Fi va Metro sessioniga qarab o'zgarishi mumkin, shuning uchun uni terminaldan qayta ko'rish kerak

### Backend

```bash
cd backend
npm install
npx prisma generate
npx prisma validate
npm run dev
```

### Mijoz app

```bash
cd mobile
npm install
npm start
```

### Dokonchi app

```bash
cd seller-mobile
npm install
npm start
```

### Kuryer app

```bash
cd courier-mobile
npm install
npm start
```

### Admin web

```bash
cd admin-web
npm install
npm run dev
```

### Landing page

```bash
cd admin-web
npm install
./scripts/generate-download-bundles.sh
npm run dev
```

Lokal ochish:

- odatda landing shu dev server ichida ochiladi:
  - `http://127.0.0.1:5174/landing.html`
- agar admin uchun alohida ikkinchi dev server ko'tarilsa, Vite keyingi portga o'tadi:
  - masalan `http://127.0.0.1:5175/landing.html`

Downloadlar:

- landing ichidagi `Windows`, `Mac`, `Android` tugmalari bosilganda lokal serverdan zip tushadi
- zip fayllar `admin-web/public/downloads/` papkadan servis qilinadi
- misollar:
  - `/downloads/machona-client-android.zip`
  - `/downloads/machona-seller-windows.zip`
  - `/downloads/machona-courier-mac.zip`

## 15. Muhim filelar

### Backend

- `backend/prisma/schema.prisma`
- `backend/src/services/order.service.ts`
- `backend/src/services/admin.service.ts`
- `backend/src/services/admin-management.service.ts`
- `backend/src/services/realtime.service.ts`
- `backend/src/routes/index.ts`

### Admin web

- `admin-web/src/App.tsx`
- `admin-web/src/components/EntityManagementPanel.tsx`
- `admin-web/src/components/OrderControlReportsPanel.tsx`
- `admin-web/src/components/SystemSettingsPanel.tsx`
- `admin-web/src/landing.tsx`
- `admin-web/src/landing.css`
- `admin-web/landing.html`
- `admin-web/scripts/generate-download-bundles.sh`
- `admin-web/src/services/api.ts`
- `admin-web/src/types.ts`

### Mobile apps

- `mobile/src/context/AppContext.tsx`
- `mobile/src/navigation/AppNavigator.tsx`
- `seller-mobile/src/context/AppContext.tsx`
- `courier-mobile/src/context/AppContext.tsx`

## 16. Yangi chat uchun tayyor prompt

Quyidagini yangi chatga yuborish mumkin:

```text
`PROJECT_HANDOFF.md` faylini o'qib chiqing va shu loyihani shu joyidan davom ettiring.
Avval hozirgi holatni qisqa aytib bering, keyin quyidagi ishni bajaring: [bu yerga yangi vazifani yozing]
```

## 17. Qisqa xulosa

Loyiha katta qismi qurilgan.
Asosiy mobil rollar, backend oqimlar va admin panel mavjud.
Hozirgi eng muhim keyingi bosqichlar:

- migrationlarni DB ga o'tkazish
- admin auth
- production infra integratsiyalari
- testing va stabilization
