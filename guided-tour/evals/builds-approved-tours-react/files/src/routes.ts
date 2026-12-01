export const SCREENS = ['items', 'reports', 'settings'] as const;
export type ScreenId = (typeof SCREENS)[number];
export type Role = 'viewer' | 'manager';

export function currentScreen(hash: string): ScreenId {
  const id = hash.replace(/^#\//, '');
  return (SCREENS as readonly string[]).includes(id) ? (id as ScreenId) : 'items';
}
