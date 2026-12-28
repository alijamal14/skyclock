import { resolveDynamicTheme } from './astronomy';
import { getLocalTimeZone, inferLocationFromTimeZone } from './cities';
import { createStorage } from './storage';
import type { ApplyStoredThemeOptions, BuiltInThemeMode, ResolvedTheme, ThemeMode } from './types';

export function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyThemeToElement(
  target: HTMLElement,
  mode: ThemeMode,
  resolved: ResolvedTheme,
  opts: { themeAttribute?: string | null; darkClass?: string | null } = {},
): void {
  const attr = opts.themeAttribute === undefined ? 'theme' : opts.themeAttribute;
  const darkClass = opts.darkClass === undefined ? 'dark' : opts.darkClass;

  if (attr) {
    target.dataset[attr] = resolved;
    target.dataset[`${attr}Pref`] = mode;
  }
  if (darkClass) {
    target.classList.toggle(darkClass, resolved === 'dark');
  }
}

/**
 * Synchronous, zero-FOUC bootstrap helper.
 * Call early (e.g. in your app entry or `<head>`) to apply the stored light/dark theme
 * immediately before SkyClock mounts.
 */
export function applyStoredTheme(options: ApplyStoredThemeOptions = {}): {
  mode: BuiltInThemeMode;
  resolved: ResolvedTheme;
} {
  const { keys, adapter } = createStorage(
    options.storagePrefix,
    options.storageKey,
    options.storageKeys,
  );
  const rawMode = keys ? adapter.get(keys.theme) : null;
  const valid: BuiltInThemeMode[] = ['system', 'light', 'dark', 'dynamic'];
  const mode: BuiltInThemeMode =
    rawMode && valid.includes(rawMode as BuiltInThemeMode)
      ? (rawMode as BuiltInThemeMode)
      : (options.defaultMode ?? 'system');

  let resolved: ResolvedTheme;
  if (mode === 'light' || mode === 'dark') {
    resolved = mode;
  } else if (mode === 'system') {
    resolved = getSystemTheme();
  } else {
    const fixed = options.location;
    let loc = inferLocationFromTimeZone(getLocalTimeZone());
    if (fixed && Number.isFinite(fixed.lat) && Number.isFinite(fixed.lng)) {
      loc = { ...fixed, src: 'custom' };
    } else if (keys) {
      try {
        const savedLoc = JSON.parse(adapter.get(keys.location) || 'null');
        if (savedLoc && Number.isFinite(savedLoc.lat) && Number.isFinite(savedLoc.lng)) {
          loc = { name: String(savedLoc.name || 'Your location'), lat: savedLoc.lat, lng: savedLoc.lng, src: 'device' };
        }
      } catch {
        /* fallback to timezone */
      }
    }
    resolved = resolveDynamicTheme(new Date(), loc);
  }

  const target =
    options.themeTarget ??
    (typeof document !== 'undefined' ? document.documentElement : undefined);
  if (target) {
    applyThemeToElement(target, mode, resolved, {
      themeAttribute: options.themeAttribute,
      darkClass: options.darkClass,
    });
  }

  return { mode, resolved };
}
