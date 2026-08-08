require('dotenv/config');

const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');

const adapter = new PrismaPg(process.env.DATABASE_URL);
const prisma = new PrismaClient({ adapter });

const catalog = {
  owners: [
    { id: 'owner-1', phone: '+998901111111', firstName: 'Mir', lastName: 'Market' },
    { id: 'owner-2', phone: '+998902222222', firstName: 'Dori', lastName: 'Plus' },
    { id: 'owner-3', phone: '+998903333333', firstName: 'Breadly', lastName: 'Bakery' },
    { id: 'owner-4', phone: '+998904444444', firstName: 'Fresh', lastName: 'Basket' },
  ],
  categories: [
    { id: 'cat-grocery', nameUz: 'Oziq-ovqat', nameRu: 'Продукты', nameEn: 'Groceries', icon: 'ShoppingBasket' },
    { id: 'cat-pharmacy', nameUz: 'Dorixona', nameRu: 'Аптека', nameEn: 'Pharmacy', icon: 'Pill' },
    { id: 'cat-bakery', nameUz: 'Non va pishiriq', nameRu: 'Выпечка', nameEn: 'Bakery', icon: 'Croissant' },
    { id: 'cat-fruit', nameUz: 'Meva-sabzavot', nameRu: 'Фрукты и овощи', nameEn: 'Fruit & Veg', icon: 'Apple' },
  ],
  shops: [
    {
      id: 'shop-mir-market',
      name: 'Mir Market',
      ownerId: 'owner-1',
      latitude: 41.3148,
      longitude: 69.2787,
      addressText: 'Toshkent, Yunusobod 4-daha',
      imageUrl:
        'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-grocery',
      rating: 4.8,
      isOnline: true,
    },
    {
      id: 'shop-dori-plus',
      name: 'Dori Plus',
      ownerId: 'owner-2',
      latitude: 41.3102,
      longitude: 69.2842,
      addressText: 'Toshkent, Minor ko‘chasi',
      imageUrl:
        'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-pharmacy',
      rating: 4.7,
      isOnline: true,
    },
    {
      id: 'shop-breadly',
      name: 'Breadly Bakery',
      ownerId: 'owner-3',
      latitude: 41.3071,
      longitude: 69.2749,
      addressText: 'Toshkent, Amir Temur shoh ko‘chasi',
      imageUrl:
        'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-bakery',
      rating: 4.9,
      isOnline: true,
    },
    {
      id: 'shop-fresh-basket',
      name: 'Fresh Basket',
      ownerId: 'owner-4',
      latitude: 41.3189,
      longitude: 69.2868,
      addressText: 'Toshkent, Shahriston metro yaqinida',
      imageUrl:
        'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-fruit',
      rating: 4.6,
      isOnline: true,
    },
  ],
  shopBalances: [
    { shopId: 'shop-mir-market', totalEarned: 2400000, balance: 160000 },
    { shopId: 'shop-dori-plus', totalEarned: 1800000, balance: -90000 },
    { shopId: 'shop-breadly', totalEarned: 1250000, balance: 45000 },
    { shopId: 'shop-fresh-basket', totalEarned: 980000, balance: -30000 },
  ],
  products: [
    {
      id: 'prd-milk',
      shopId: 'shop-mir-market',
      name: 'Sut 1L',
      price: 12000,
      imageUrl:
        'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-grocery',
      weight: 1,
      unit: 'liter',
      description: 'Yangi sigir suti, 1 litr.',
      isAvailable: true,
    },
    {
      id: 'prd-rice',
      shopId: 'shop-mir-market',
      name: 'Guruch 1kg',
      price: 18000,
      imageUrl:
        'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-grocery',
      weight: 1,
      unit: 'kg',
      description: 'Oliy navli guruch.',
      isAvailable: true,
    },
    {
      id: 'prd-vitamin-c',
      shopId: 'shop-dori-plus',
      name: 'Vitamin C 1000mg',
      price: 39000,
      imageUrl:
        'https://images.unsplash.com/photo-1584362917165-526a968579e8?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-pharmacy',
      weight: 20,
      unit: 'pcs',
      description: 'Immunitetni qo‘llab-quvvatlash uchun.',
      isAvailable: true,
    },
    {
      id: 'prd-bandage',
      shopId: 'shop-dori-plus',
      name: 'Steril bint',
      price: 8000,
      imageUrl:
        'https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-pharmacy',
      weight: 1,
      unit: 'pcs',
      description: 'Steril tibbiy bint.',
      isAvailable: true,
    },
    {
      id: 'prd-croissant',
      shopId: 'shop-breadly',
      name: 'Kruassan',
      price: 14000,
      imageUrl:
        'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-bakery',
      weight: 120,
      unit: 'gram',
      description: 'Sariyog‘li yangi pishirilgan kruassan.',
      isAvailable: true,
    },
    {
      id: 'prd-bread',
      shopId: 'shop-breadly',
      name: 'Qora non',
      price: 6000,
      imageUrl:
        'https://images.unsplash.com/photo-1549931319-a545dcf3bc73?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-bakery',
      weight: 450,
      unit: 'gram',
      description: 'Har kuni yangi yopilgan qora non.',
      isAvailable: true,
    },
    {
      id: 'prd-apple',
      shopId: 'shop-fresh-basket',
      name: 'Olma Gala',
      price: 22000,
      imageUrl:
        'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-fruit',
      weight: 1,
      unit: 'kg',
      description: 'Shirin va suvli gala olmalari.',
      isAvailable: true,
    },
    {
      id: 'prd-banana',
      shopId: 'shop-fresh-basket',
      name: 'Banan',
      price: 26000,
      imageUrl:
        'https://images.unsplash.com/photo-1574226516831-e1dff420e37f?auto=format&fit=crop&w=800&q=80',
      categoryId: 'cat-fruit',
      weight: 1,
      unit: 'kg',
      description: 'Yangi import banan.',
      isAvailable: true,
    },
  ],
};

async function main() {
  for (const owner of catalog.owners) {
    await prisma.user.upsert({
      where: { id: owner.id },
      update: owner,
      create: owner,
    });
  }

  for (const category of catalog.categories) {
    await prisma.category.upsert({
      where: { id: category.id },
      update: category,
      create: category,
    });
  }

  for (const shop of catalog.shops) {
    await prisma.shop.upsert({
      where: { id: shop.id },
      update: shop,
      create: shop,
    });
  }

  for (const balance of catalog.shopBalances) {
    await prisma.shopBalance.upsert({
      where: { shopId: balance.shopId },
      update: balance,
      create: balance,
    });
  }

  for (const product of catalog.products) {
    await prisma.product.upsert({
      where: { id: product.id },
      update: product,
      create: product,
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
