import { EN_LOCALE, EN_MESSAGES } from './en';
import type {
  ResolvedLocaleConfig,
  SkyClockDirection,
  SkyClockLocaleCode,
  SkyClockLocalePack,
  SkyClockMessages,
} from './types';

export { EN_LOCALE, EN_MESSAGES };
export type {
  ResolvedLocaleConfig,
  SkyClockDirection,
  SkyClockLocaleCode,
  SkyClockLocalePack,
  SkyClockMessages,
};

const LOCALE_REGISTRY = new Map<string, SkyClockLocalePack>([['en', EN_LOCALE]]);

const listeners = new Set<(code: string) => void>();

export function onPackRegistered(callback: (code: string) => void, signal: AbortSignal): void {
  listeners.add(callback);
  signal.addEventListener('abort', () => listeners.delete(callback), { once: true });
}

export function registerLocale(pack: SkyClockLocalePack): void {
  const code = pack.code.toLowerCase();
  if (LOCALE_REGISTRY.get(code) === pack) return;
  LOCALE_REGISTRY.set(code, pack);
  for (const notify of listeners) notify(code);
}

export function getLocalePack(code: string): SkyClockLocalePack | undefined {
  return LOCALE_REGISTRY.get(normalizeBaseLocale(code));
}

export function getRegisteredLocales(): SkyClockLocaleCode[] {
  return [...LOCALE_REGISTRY.keys()] as SkyClockLocaleCode[];
}

export function normalizeBaseLocale(tag?: string | null): string {
  if (!tag) return '';
  return tag.trim().toLowerCase().split(/[-_]/)[0] || '';
}

function detectEnvironmentLocale(): string {
  if (typeof document !== 'undefined' && document.documentElement?.lang) {
    return document.documentElement.lang;
  }
  if (typeof navigator !== 'undefined' && navigator.language) {
    return navigator.language;
  }
  return 'en';
}

export function resolveLocaleConfig(
  locale?: string,
  dir?: SkyClockDirection,
  customMessages?: Partial<SkyClockMessages>,
): ResolvedLocaleConfig {
  const rawTag = locale?.trim() || detectEnvironmentLocale();
  const base = normalizeBaseLocale(rawTag);
  const pack = LOCALE_REGISTRY.get(base) ?? EN_LOCALE;
  let resolvedCode: string = pack.code;
  try {
    if (LOCALE_REGISTRY.has(base)) {
      resolvedCode = Intl.getCanonicalLocales(rawTag.trim().replace(/_/g, '-'))[0] || pack.code;
    }
  } catch { /* Invalid document language. Keep the registered fallback. */ }
  const resolvedDir: 'ltr' | 'rtl' =
    dir === 'ltr' || dir === 'rtl' ? dir : pack.dir;

  const messages: SkyClockMessages = customMessages
    ? {
        ...pack.messages,
        ...customMessages,
        dayParts: { ...pack.messages.dayParts, ...customMessages.dayParts },
        moonPhases: { ...pack.messages.moonPhases, ...customMessages.moonPhases },
        phaseLabels: { ...pack.messages.phaseLabels, ...customMessages.phaseLabels },
        compass: { ...pack.messages.compass, ...customMessages.compass },
      }
    : pack.messages;

  return {
    code: resolvedCode,
    dir: resolvedDir,
    messages: { ...EN_MESSAGES, ...messages },
  };
}

export function fmtMsg(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`,
  );
}

export function formatCompactDuration(totalMins: number, messages: SkyClockMessages): string {
  const safe = Math.max(0, Math.round(totalMins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h > 0 && m > 0) return fmtMsg(messages.durationHM, { h, m });
  if (h > 0) return fmtMsg(messages.durationH, { h });
  return fmtMsg(messages.durationM, { m });
}
