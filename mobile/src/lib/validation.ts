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

export const stripCountryCode = (value: string) => value.replace(/^\+998\s*/, '');

export const loginSchema = z.object({
  phone: z
    .string()
    .min(1, 'validation.phoneRequired')
    .refine(isValidPhone, 'validation.phoneInvalid'),
});

export const registerSchema = z.object({
  phone: z
    .string()
    .min(1, 'validation.phoneRequired')
    .refine(isValidPhone, 'validation.phoneInvalid'),
  firstName: z.string().trim().min(1, 'validation.firstNameRequired'),
  lastName: z.string().trim().min(1, 'validation.lastNameRequired'),
});

export const addressSchema = z.object({
  name: z.string().trim().min(1, 'validation.addressNameRequired'),
  addressText: z
    .string()
    .trim()
    .min(1, 'validation.addressTextRequired'),
  latitude: z.custom<number>(
    (value) => typeof value === 'number' && Number.isFinite(value),
    'validation.locationRequired',
  ),
  longitude: z.custom<number>(
    (value) => typeof value === 'number' && Number.isFinite(value),
    'validation.locationRequired',
  ),
});

export const getValidationMessage = (
  error:
    | z.ZodError<{ phone: string }>
    | z.ZodError<{ phone: string; firstName: string; lastName: string }>
    | z.ZodError<{ name: string; addressText: string; latitude: number; longitude: number }>
    | null,
) => error?.issues[0]?.message ?? null;
