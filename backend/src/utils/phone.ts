const UZBEK_PHONE_REGEX = /^\+998\d{9}$/;

export const normalizePhone = (value: string) => {
  const digits = value.replace(/\D/g, '');
  const national = digits.startsWith('998') ? digits.slice(3) : digits;
  return `+998${national.slice(0, 9)}`;
};

export const isValidUzbekPhone = (value: string) =>
  UZBEK_PHONE_REGEX.test(normalizePhone(value));
