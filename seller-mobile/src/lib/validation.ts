import { z } from 'zod';

export const normalizePhone = (value: string) => {
  const digits = value.replace(/\D/g, '');
  const national = digits.startsWith('998') ? digits.slice(3) : digits;
  return `+998${national.slice(0, 9)}`;
};

export const formatPhoneInput = (value: string) => {
  const digits = value.replace(/\D/g, '');
  const national = digits.startsWith('998') ? digits.slice(3) : digits;
  const trimmed = national.slice(0, 9);

  const parts = [
    trimmed.slice(0, 2),
    trimmed.slice(2, 5),
    trimmed.slice(5, 7),
    trimmed.slice(7, 9),
  ].filter(Boolean);

  return `+998${parts.length ? ` ${parts.join(' ')}` : ''}`;
};

export const isValidPhone = (value: string) => /^\+998\d{9}$/.test(normalizePhone(value));

export const loginSchema = z.object({
  phone: z
    .string()
    .min(1, 'validation.phoneRequired')
    .refine(isValidPhone, 'validation.phoneInvalid'),
});

export const sellerRegisterSchema = z.object({
  phone: z
    .string()
    .min(1, 'validation.phoneRequired')
    .refine(isValidPhone, 'validation.phoneInvalid'),
  firstName: z.string().trim().min(1, 'validation.firstNameRequired'),
  lastName: z.string().trim().min(1, 'validation.lastNameRequired'),
  shopName: z.string().trim().min(1, 'validation.shopNameRequired'),
  categoryId: z.string().trim().min(1, 'validation.categoryRequired'),
  addressText: z.string().trim().min(1, 'validation.addressRequired'),
  latitude: z.custom<number>(
    (value) => typeof value === 'number' && Number.isFinite(value),
    'validation.locationRequired',
  ),
  longitude: z.custom<number>(
    (value) => typeof value === 'number' && Number.isFinite(value),
    'validation.locationRequired',
  ),
});

export const sellerTopupSchema = z.object({
  paymentMethod: z.string().trim().min(1, 'validation.paymentMethodRequired'),
  receiptUrl: z.string().trim().min(1, 'validation.receiptRequired'),
});

export const sellerProductSchema = z.object({
  imageUrl: z.string().trim().min(1, 'validation.productImageRequired'),
  name: z.string().trim().min(1, 'validation.productNameRequired'),
  categoryId: z.string().trim().min(1, 'validation.categoryRequired'),
  price: z.coerce.number().positive('validation.priceInvalid'),
  weight: z.coerce.number().positive('validation.weightInvalid'),
  unit: z
    .enum(['kg', 'pcs', 'liter', 'gram'])
    .refine((value) => Boolean(value), 'validation.unitRequired'),
  description: z.string().optional(),
  isAvailable: z.boolean(),
});

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const getValidationMessage = (error: z.ZodError | null) =>
  error?.issues[0]?.message ?? null;
