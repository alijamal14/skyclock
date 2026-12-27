import '../src/styles/skyclock.css';
import '../src/element';
import {
  applyStoredTheme,
  mountSkyClock,
  type ClockFormat,
  type SkyClockAlign,
  type SkyClockElement,
  type SkyClockGlassTint,
  type SkyClockLocaleCode,
  type SkyClockOptions,
  type SkyClockVariant,
} from '../src/index';

applyStoredTheme();

const heroClock = document.getElementById('hero-clock') as SkyClockElement | null;
const statMode = document.getElementById('stat-mode');
const statResolved = document.getElementById('stat-resolved');

function updateStatus(mode?: string | null, resolved?: string | null) {
  if (statMode && mode) statMode.textContent = mode;
  if (statResolved && resolved) statResolved.textContent = resolved;
}

if (heroClock) {
  heroClock.addEventListener('skyclock:theme', (e) => {
    const detail = (e as CustomEvent<{ mode: string; resolved: string }>).detail;
    updateStatus(detail.mode, detail.resolved);
  });
  queueMicrotask(() => updateStatus(heroClock.getMode(), heroClock.getResolvedTheme()));
}

document.getElementById('open-sky-btn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  heroClock?.open('sky');
});

document.getElementById('open-world-btn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  heroClock?.open('world');
});

const followTarget = document.getElementById('demo-follow-mount');
if (followTarget) {
  mountSkyClock(followTarget, {
    storagePrefix: null,
    manageDocument: false,
    allowGeolocation: false,
    follow: {
      label: 'Workspace',
      hint: 'Org default',
      icon: 'branch',
      resolve: () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
      note: () =>
        '<b>Workspace:</b> follows the organization default theme while allowing per-user overrides.',
    },
  });
}

/* ---- Liquid Glass card quick-tint swatches ---- */
const glassCard = document.getElementById('card-glass');
const glassCardTag = document.getElementById('card-glass-tag');
const demoGlass = document.getElementById('demo-glass') as SkyClockElement | null;
const cardSwatches = [...document.querySelectorAll<HTMLButtonElement>('[data-card-tint]')];

cardSwatches.forEach((btn) => {
  btn.addEventListener('click', () => {
    const tint = btn.dataset.cardTint as SkyClockGlassTint | undefined;
    if (!tint) return;
    cardSwatches.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    if (glassCard) glassCard.dataset.tint = tint;
    if (glassCardTag) glassCardTag.textContent = `tint="${tint}"`;
    demoGlass?.setAttribute('tint', tint);
    if (tint === 'auto' || tint === 'clear') {
      const mode = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
      demoGlass?.setMode(mode);
    }
  });
});

/* ---- Interactive Playground ---- */
type AccentKey = 'blue' | 'emerald' | 'violet' | 'amber' | 'rose';
type BackdropKey = 'auto' | 'aurora' | 'sunset' | 'mesh' | 'daylight';
type LocationKey = 'local' | 'karachi' | 'singapore' | 'sydney' | 'tromso';
type CodeFormat = 'html' | 'js';

const LOCATION_PRESETS: Record<
  Exclude<LocationKey, 'local'>,
  { name: string; lat: number; lng: number }
> = {
  karachi: { name: 'Karachi', lat: 24.86, lng: 67.01 },
  singapore: { name: 'Singapore', lat: 1.35, lng: 103.82 },
  sydney: { name: 'Sydney', lat: -33.87, lng: 151.21 },
  tromso: { name: 'Tromso', lat: 69.65, lng: 18.96 },
};

interface PlaygroundState {
  variant: SkyClockVariant;
  tint: SkyClockGlassTint;
  accent: AccentKey;
  backdrop: BackdropKey;
  clockFormat: ClockFormat;
  align: SkyClockAlign;
  locale: SkyClockLocaleCode;
  locationKey: LocationKey;
  worldClock: boolean;
  worldMap: boolean;
  follow: boolean;
  allowGeolocation: boolean;
  codeFormat: CodeFormat;
}

const DEFAULT_PG_STATE: PlaygroundState = {
  variant: 'glass',
  tint: 'auto',
  accent: 'blue',
  backdrop: 'auto',
  clockFormat: '12',
  align: 'auto',
  locale: 'en',
  locationKey: 'local',
  worldClock: true,
  worldMap: true,
  follow: false,
  allowGeolocation: true,
  codeFormat: 'html',
};

const state: PlaygroundState = { ...DEFAULT_PG_STATE };

const pgClock = document.getElementById('playground-clock') as SkyClockElement | null;
const pgStage = document.getElementById('pg-stage');
const pgGlassGroup = document.getElementById('pg-glass-tints-group');
const pgAccentGroup = document.getElementById('pg-default-accents-group');
const pgTintLabel = document.getElementById('pg-tint-label');
const pgAccentLabel = document.getElementById('pg-accent-label');
const pgLocaleSelect = document.getElementById('pg-locale') as HTMLSelectElement | null;
const pgCodeOut = document.getElementById('pg-code-out');
const pgCopyBtn = document.getElementById('pg-copy');
const pgCopyStatus = document.getElementById('pg-copy-status');
const pgWorldClockInput = document.getElementById('pg-world-clock') as HTMLInputElement | null;
const pgWorldMapInput = document.getElementById('pg-world-map') as HTMLInputElement | null;
const pgWorldMapLabel = document.getElementById('pg-world-map-label');
const pgFollowInput = document.getElementById('pg-follow') as HTMLInputElement | null;
const pgGeoInput = document.getElementById('pg-geo') as HTMLInputElement | null;
const pgOpenWorldBtn = document.getElementById('pg-open-world') as HTMLButtonElement | null;

const ACCENT_TOKENS: Record<Exclude<AccentKey, 'blue'>, { light: string; textLight: string; dark: string; textDark: string }> = {
  emerald: { light: '#059669', textLight: '#047857', dark: '#34d399', textDark: '#6ee7b7' },
  violet: { light: '#7c3aed', textLight: '#6d28d9', dark: '#a78bfa', textDark: '#c4b5fd' },
  amber: { light: '#d97706', textLight: '#b45309', dark: '#fbbf24', textDark: '#fcd34d' },
  rose: { light: '#e11d48', textLight: '#be123c', dark: '#fb7185', textDark: '#fda4af' },
};

function setPressedGroup(selector: string, attr: string, value: string): void {
  document.querySelectorAll<HTMLButtonElement>(selector).forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset[attr] === value));
  });
}

function buildSnippet(): string {
  const accentClass = state.variant === 'default' && state.accent !== 'blue' ? `demo-accent-${state.accent}` : null;
  const locPreset = state.locationKey !== 'local' ? LOCATION_PRESETS[state.locationKey] : null;
  const nonEnLocale = state.locale !== 'en';

  if (state.codeFormat === 'html') {
    const attrs: string[] = [];
    if (state.variant === 'glass') {
      attrs.push('variant="glass"');
      if (state.tint !== 'auto') attrs.push(`tint="${state.tint}"`);
    }
    if (accentClass) attrs.push(`surface-class="${accentClass}"`);
    if (nonEnLocale) attrs.push(`locale="${state.locale}"`);
    if (state.clockFormat !== '12') attrs.push(`clock-format="${state.clockFormat}"`);
    if (state.align !== 'auto') attrs.push(`align="${state.align}"`);
    if (!state.worldClock) {
      attrs.push('world-clock="false"');
    } else if (!state.worldMap) {
      attrs.push('world-map="false"');
    }
    if (!state.allowGeolocation) attrs.push('allow-geolocation="false"');

    const attrStr = attrs.length ? ` ${attrs.join(' ')}` : '';
    let snippet = nonEnLocale
      ? `<!-- Import the locale pack once in your app entry -->\n<script type="module">\n  import 'skyclock/locales/${state.locale}';\n  import 'skyclock/element';\n</script>\n\n<sky-clock${attrStr}></sky-clock>`
      : `<sky-clock${attrStr}></sky-clock>`;
    if (state.follow || locPreset) {
      const optLines: string[] = [];
      if (locPreset) {
        optLines.push(
          `    location: { name: '${locPreset.name}', lat: ${locPreset.lat}, lng: ${locPreset.lng} },`,
        );
      }
      if (state.follow) {
        optLines.push(
          '    follow: {',
          "      label: 'Workspace',",
          "      resolve: () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),",
          '    },',
        );
      }
      snippet += `\n\n<script type="module">\n  document.querySelector('sky-clock').options = {\n${optLines.join('\n')}\n  };\n</script>`;
    }
    if (accentClass) {
      const t = ACCENT_TOKENS[state.accent as Exclude<AccentKey, 'blue'>];
      snippet += `\n\n/* CSS for ${accentClass} */\n.${accentClass} {\n  --sc-primary: ${t.light};\n  --sc-primary-text: ${t.textLight};\n}`;
    }
    return snippet;
  }

  const lines: string[] = [];
  if (state.variant === 'glass') {
    lines.push("  variant: 'glass',");
    if (state.tint !== 'auto') lines.push(`  tint: '${state.tint}',`);
  }
  if (accentClass) lines.push(`  className: '${accentClass}',`);
  if (nonEnLocale) lines.push(`  locale: '${state.locale}',`);
  if (locPreset) {
    lines.push(`  location: { name: '${locPreset.name}', lat: ${locPreset.lat}, lng: ${locPreset.lng} },`);
  }
  if (state.clockFormat !== '12') lines.push(`  defaultClockFormat: '${state.clockFormat}',`);
  if (state.align !== 'auto') lines.push(`  align: '${state.align}',`);
  if (!state.worldClock) {
    lines.push('  worldClock: false,');
  } else if (!state.worldMap) {
    lines.push('  worldMap: false,');
  }
  if (!state.allowGeolocation) lines.push('  allowGeolocation: false,');
  if (state.follow) {
    lines.push(
      '  follow: {',
      "    label: 'Workspace',",
      "    hint: 'Org default',",
      "    icon: 'branch',",
      "    resolve: () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),",
      '  },',
    );
  }
  const localeImport = nonEnLocale ? `import 'skyclock/locales/${state.locale}';\n` : '';
  return `import { mountSkyClock } from 'skyclock';\n${localeImport}import 'skyclock/style.css';\n\nmountSkyClock('#header-clock', {\n${lines.join('\n')}\n});`;
}

function syncPlaygroundUI(remountClock = true): void {
  setPressedGroup('[data-pg-variant]', 'pgVariant', state.variant);
  setPressedGroup('[data-pg-tint]', 'pgTint', state.tint);
  setPressedGroup('[data-pg-accent]', 'pgAccent', state.accent);
  setPressedGroup('[data-pg-backdrop]', 'pgBackdrop', state.backdrop);
  setPressedGroup('[data-pg-fmt]', 'pgFmt', state.clockFormat);
  setPressedGroup('[data-pg-align]', 'pgAlign', state.align);
  setPressedGroup('[data-pg-loc]', 'pgLoc', state.locationKey);
  setPressedGroup('[data-pg-code]', 'pgCode', state.codeFormat);
  if (pgLocaleSelect) pgLocaleSelect.value = state.locale;

  if (pgGlassGroup) pgGlassGroup.hidden = state.variant !== 'glass';
  if (pgAccentGroup) pgAccentGroup.hidden = state.variant !== 'default';
  if (pgTintLabel) pgTintLabel.textContent = state.tint;
  if (pgAccentLabel) pgAccentLabel.textContent = state.accent;

  if (pgStage) {
    pgStage.dataset.variant = state.variant;
    pgStage.dataset.tint = state.tint;
    pgStage.dataset.backdrop = state.backdrop;
  }

  if (pgWorldClockInput) pgWorldClockInput.checked = state.worldClock;
  if (pgWorldMapInput) {
    pgWorldMapInput.checked = state.worldMap;
    pgWorldMapInput.disabled = !state.worldClock;
  }
  pgWorldMapLabel?.classList.toggle('is-disabled', !state.worldClock);
  if (pgFollowInput) pgFollowInput.checked = state.follow;
  if (pgGeoInput) pgGeoInput.checked = state.allowGeolocation;
  if (pgOpenWorldBtn) pgOpenWorldBtn.disabled = !state.worldClock;

  if (pgCodeOut) pgCodeOut.textContent = buildSnippet();

  if (remountClock && pgClock) {
    const accentClass = state.variant === 'default' && state.accent !== 'blue' ? `demo-accent-${state.accent}` : null;
    pgClock.setAttribute('variant', state.variant);
    if (state.variant === 'glass') {
      pgClock.setAttribute('tint', state.tint);
    } else {
      pgClock.removeAttribute('tint');
    }
    if (accentClass) {
      pgClock.setAttribute('surface-class', accentClass);
    } else {
      pgClock.removeAttribute('surface-class');
    }
    pgClock.setAttribute('clock-format', state.clockFormat);
    pgClock.setAttribute('align', state.align);
    pgClock.setAttribute('locale', state.locale);
    pgClock.setAttribute('world-clock', String(state.worldClock));
    pgClock.setAttribute('world-map', String(state.worldMap));
    pgClock.setAttribute('allow-geolocation', String(state.allowGeolocation));
    const locPreset = state.locationKey !== 'local' ? LOCATION_PRESETS[state.locationKey] : null;
    const nextOptions: Partial<SkyClockOptions> = {};
    if (locPreset) nextOptions.location = locPreset;
    if (state.follow) {
      nextOptions.follow = {
        label: 'Workspace',
        hint: 'Org default',
        icon: 'branch',
        resolve: () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
        note: () =>
          '<b>Workspace:</b> follows the organization default theme while allowing per-user overrides.',
      };
    }
    pgClock.options = nextOptions;
    if (state.variant === 'glass' && (state.tint === 'auto' || state.tint === 'clear')) {
      const mode = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
      pgClock.setMode(mode);
    }
  }
}

document.querySelectorAll<HTMLButtonElement>('[data-pg-variant]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.variant = btn.dataset.pgVariant as SkyClockVariant;
    syncPlaygroundUI(true);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-pg-tint]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.tint = btn.dataset.pgTint as SkyClockGlassTint;
    syncPlaygroundUI(true);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-pg-accent]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.accent = btn.dataset.pgAccent as AccentKey;
    syncPlaygroundUI(true);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-pg-backdrop]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.backdrop = btn.dataset.pgBackdrop as BackdropKey;
    syncPlaygroundUI(false);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-pg-fmt]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.clockFormat = btn.dataset.pgFmt as ClockFormat;
    syncPlaygroundUI(true);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-pg-align]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.align = btn.dataset.pgAlign as SkyClockAlign;
    syncPlaygroundUI(true);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-pg-code]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.codeFormat = btn.dataset.pgCode as CodeFormat;
    syncPlaygroundUI(false);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-pg-loc]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.locationKey = btn.dataset.pgLoc as LocationKey;
    syncPlaygroundUI(true);
  });
});

const LOCALE_LOADERS: Record<Exclude<SkyClockLocaleCode, 'en'>, () => Promise<unknown>> = {
  ur: () => import('../src/i18n/locales/ur'),
  ar: () => import('../src/i18n/locales/ar'),
  es: () => import('../src/i18n/locales/es'),
  fr: () => import('../src/i18n/locales/fr'),
  de: () => import('../src/i18n/locales/de'),
  pt: () => import('../src/i18n/locales/pt'),
  zh: () => import('../src/i18n/locales/zh'),
  ja: () => import('../src/i18n/locales/ja'),
  hi: () => import('../src/i18n/locales/hi'),
  tr: () => import('../src/i18n/locales/tr'),
  bn: () => import('../src/i18n/locales/bn'),
};

async function setPlaygroundLocale(code: SkyClockLocaleCode): Promise<void> {
  state.locale = code;
  if (code !== 'en') {
    await LOCALE_LOADERS[code]();
  }
  syncPlaygroundUI(true);
}

pgLocaleSelect?.addEventListener('change', () => {
  void setPlaygroundLocale(pgLocaleSelect.value as SkyClockLocaleCode);
});

pgWorldClockInput?.addEventListener('change', () => {
  state.worldClock = pgWorldClockInput.checked;
  syncPlaygroundUI(true);
});

pgWorldMapInput?.addEventListener('change', () => {
  state.worldMap = pgWorldMapInput.checked;
  syncPlaygroundUI(true);
});

pgFollowInput?.addEventListener('change', () => {
  state.follow = pgFollowInput.checked;
  syncPlaygroundUI(true);
});

pgGeoInput?.addEventListener('change', () => {
  state.allowGeolocation = pgGeoInput.checked;
  syncPlaygroundUI(true);
});

document.getElementById('pg-open-sky')?.addEventListener('click', (e) => {
  e.stopPropagation();
  pgClock?.open('sky');
});

pgOpenWorldBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.worldClock) pgClock?.open('world');
});

document.getElementById('pg-reset')?.addEventListener('click', () => {
  Object.assign(state, DEFAULT_PG_STATE);
  syncPlaygroundUI(true);
});

pgCopyBtn?.addEventListener('click', async () => {
  const text = pgCodeOut?.textContent || '';
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    pgCopyBtn.textContent = 'Copied';
    if (pgCopyStatus) pgCopyStatus.textContent = 'Code snippet copied to clipboard.';
  } catch {
    pgCopyBtn.textContent = 'Select code';
    if (pgCopyStatus) pgCopyStatus.textContent = 'Could not access clipboard. Select the code manually.';
  }
  window.setTimeout(() => {
    pgCopyBtn.textContent = 'Copy';
  }, 1800);
});

syncPlaygroundUI(false);

function syncAdaptiveGlassPreviews(resolved?: string | null): void {
  const mode = resolved === 'dark' || resolved === 'light'
    ? resolved
    : document.documentElement.dataset.theme === 'dark'
      ? 'dark'
      : 'light';

  const demoGlassTint = demoGlass?.getAttribute('tint') ?? 'auto';
  if (
    (demoGlassTint === 'auto' || demoGlassTint === 'clear') &&
    demoGlass?.getResolvedTheme() !== mode
  ) {
    demoGlass?.setMode(mode);
  }
  if (
    state.variant === 'glass' &&
    (state.tint === 'auto' || state.tint === 'clear') &&
    pgClock?.getResolvedTheme() !== mode
  ) {
    pgClock?.setMode(mode);
  }
}

heroClock?.addEventListener('skyclock:theme', (e) => {
  const detail = (e as CustomEvent<{ mode: string; resolved: string }>).detail;
  syncAdaptiveGlassPreviews(detail.resolved);
});

queueMicrotask(() => syncAdaptiveGlassPreviews(heroClock?.getResolvedTheme()));
