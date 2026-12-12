import type { Theme } from './types.ts';

export const storageKey = 'semester.workspace.v1';
export const colorSchemeQuery = '(prefers-color-scheme: dark)';

export function parseTheme(value: unknown): Theme {
  return value === 'dark' || value === 'light' ? value : 'system';
}

export function resolveColorScheme(theme: Theme, systemDark: boolean): 'light' | 'dark' {
  return theme === 'system' ? systemDark ? 'dark' : 'light' : theme;
}
