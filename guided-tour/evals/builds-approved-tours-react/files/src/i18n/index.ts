import en from './en.json';
import fr from './fr.json';

export type Lang = 'en' | 'fr';
const tables: Record<Lang, unknown> = { en, fr };
let lang: Lang = 'en';

export const getLang = (): Lang => lang;
export function setLang(next: Lang): void {
  lang = next;
  document.documentElement.lang = next;
}

/** Looks up a dotted key in the current language; falls back to the key itself. */
export function t(key: string): string {
  const value = key.split('.').reduce<unknown>((node, k) => (node as Record<string, unknown> | undefined)?.[k], tables[lang]);
  return typeof value === 'string' ? value : key;
}
