export type SupportedLocale = 'uz' | 'ru' | 'en';

export const resolveLocale = (input: string | undefined): SupportedLocale => {
  if (input === 'ru' || input === 'en' || input === 'uz') {
    return input;
  }

  return 'uz';
};
