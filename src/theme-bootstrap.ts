import { colorSchemeQuery, parseTheme, resolveColorScheme, storageKey } from './model/theme.ts';
import type { Theme } from './model/types.ts';

let preference: Theme = 'system';
try {
  preference = parseTheme(JSON.parse(localStorage.getItem(storageKey) ?? '{}')?.theme);
} catch {
  // Storage may be unavailable, or an older record may be unreadable.
}
document.documentElement.dataset.theme = resolveColorScheme(preference, matchMedia(colorSchemeQuery).matches);
