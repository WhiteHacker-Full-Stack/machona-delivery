# Machona

`Machona` ekotizimi endi to'rtta asosiy klient va bitta backend qatlamidan iborat:

- `mobile/`: Expo asosidagi React Native ilova
- `seller-mobile/`: dokonchi ilovasi
- `courier-mobile/`: kuryer ilovasi
- `admin-web/`: superadmin web paneli
- `backend/`: Express + Prisma + PostgreSQL API

## Frontend imkoniyatlari

- `+998` formatdagi telefon raqami bilan kirish
- Ism, familiya va telefon raqami orqali ro'yxatdan o'tish
- Xarita ustiga pin qo'yib manzil tanlash
- Qo'lda manzil yozish va manzilga nom berish
- O'zbek, Rus, Ingliz tillari uchun i18n
- Validatsiya, loading va kirish animatsiyalari
- Bosh sahifa: joriy manzil, kategoriya filtri, GPS asosida radiusli dokon qidiruvi
- Dokon ichida mahsulotlarni kategoriya bo'yicha ko'rish
- Mahsulot nomi bo'yicha qidiruv va savat
- Buyurtma berish, statuslar bo'yicha live tracking va rating

## Backend imkoniyatlari

- `POST /api/auth/login`
- `POST /api/auth/register`
- `GET /api/admin/dashboard/stats`
- `GET /api/admin/orders/active`
- `GET /api/admin/alerts`
- `GET /api/admin/users/search`
- `POST /api/admin/couriers/:courierId/toggle-block`
- `POST /api/admin/balance-topups/:topupId/confirm`
- `GET /api/catalog/categories`
- `GET /api/catalog/shops/nearby`
- `GET /api/catalog/shops/:shopId`
- `GET /api/catalog/products/search`
- `POST /api/orders`
- `GET /api/orders/:orderId`
- `POST /api/orders/:orderId/ratings`
- `WS /ws` real-time order updates
- `GET /api/health`
- Prisma orqali `users`, `addresses`, `categories`, `shops`, `products`, `orders`, `order_items`, `order_status_history`, `ratings` jadvallari
- JWT token qaytaruvchi auth oqimi
- Demo katalog uchun `npm run seed:demo`

## Ishga tushirish

### 1. PostgreSQL

```bash
docker compose up -d
```

Default local port: `5433`

If you already have another PostgreSQL instance on `5432`, Machona uses `5433` to avoid conflicts.

### 2. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:migrate
npm run seed:demo
npm run dev
```

Ixtiyoriy: `.env` ichida `ORDER_SIMULATION_MODE=accepted|rejected|mixed` bilan demo oqimini boshqarishingiz mumkin.

### 3. Mobile

```bash
cd mobile
npm install
npm start
```

Expo Go ichida fizik qurilmada ishlaganda klientlar avtomatik ravishda dev server host IP manzilini aniqlab,
`http://<sizning-kompyuter-IP>:4000/api` ga ulanadi. Xohlasangiz qo'lda override qilish uchun
`EXPO_PUBLIC_API_BASE_URL` ni ham berishingiz mumkin.

### 4. Superadmin web panel

```bash
cd admin-web
npm install
npm run dev
```

Ixtiyoriy: `VITE_API_BASE_URL=http://localhost:4000/api` orqali admin panelni boshqa backend manziliga ulashingiz mumkin.

## Eslatma

Bu versiyada telefon orqali kirish soddalashtirilgan. Production uchun SMS OTP yoki Firebase Phone Auth ulash tavsiya etiladi.
