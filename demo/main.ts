import '../src/i18n/locales';
import { getLocalePack, type SkyClockController } from '../src/index';
import { siteCopy } from './languages';
import { browserLanguage, enhanceLanguage } from './language-picker';
import { buildSkySceneSvg, paintSkySceneSvg } from '../src/scene';
import { getSkySnapshot } from '../src/astronomy';
import { getLocalTimeZone, inferLocationFromTimeZone } from '../src/cities';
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
let words = siteCopy.en;
let messages = getLocalePack('en')!.messages;
const scene = document.querySelector<HTMLButtonElement>('#hero-scene')!;
scene.innerHTML = buildSkySceneSvg(false, 'demo-landscape');
const paintHero = () => {
  const tz = getLocalTimeZone();
  paintSkySceneSvg(scene.querySelector('svg'), getSkySnapshot(new Date(), {
    ...inferLocationFromTimeZone(tz), tz,
  }), messages);
};
paintHero();
let heroInView = true;
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    heroInView = !!entry?.isIntersecting;
    if (heroInView && !document.hidden) paintHero();
  }).observe(scene);
}
window.setInterval(() => {
  if (heroInView && !document.hidden) paintHero();
}, 30_000);
document.addEventListener('visibilitychange', () => {
  if (heroInView && !document.hidden) paintHero();
});
scene.onclick = e => { e.stopPropagation(); heroClock?.open('sky'); };

const heroClock = document.getElementById('hero-clock') as SkyClockElement | null;
const statMode = document.getElementById('stat-mode');
const statResolved = document.getElementById('stat-resolved');

function updateStatus(mode?: string | null, resolved?: string | null) {
  const names: Record<string,string> = {
    system: messages.modeSystemLabel, light: messages.modeLightLabel,
    dark: messages.modeDarkLabel, dynamic: messages.modeDynamicLabel,
  };
  if (statMode && mode) statMode.textContent = names[mode] ?? mode;
  if (statResolved && resolved) statResolved.textContent = names[resolved] ?? resolved;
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
let followClock: SkyClockController | undefined;
function localizeFollow(locale: SkyClockLocaleCode) {
  if (!followTarget) return;
  const defaultMode = followClock?.getMode();
  followClock?.destroy();
  followClock = mountSkyClock(followTarget, {
    locale, defaultMode,
    storagePrefix: null,
    manageDocument: false,
    allowGeolocation: false,
    follow: {
      label: words.workspace,
      hint: messages.modeAutoHint,
      icon: 'branch',
      resolve: () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
      note: () => words.follow,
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
  { name: string; lat: number; lng: number; tz: string }
> = {
  karachi: { name: 'Karachi', tz: 'Asia/Karachi', lat: 24.86, lng: 67.01 },
  singapore: { name: 'Singapore', tz: 'Asia/Singapore', lat: 1.35, lng: 103.82 },
  sydney: { name: 'Sydney', tz: 'Australia/Sydney', lat: -33.87, lng: 151.21 },
  tromso: { name: 'Tromsø', tz: 'Europe/Oslo', lat: 69.65, lng: 18.96 },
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
  calendar: boolean;
  planner: boolean;
  weather: boolean;
  save: boolean;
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
  calendar: true,
  planner: true,
  weather: true,
  save: true,
  codeFormat: 'html',
};

const state: PlaygroundState = { ...DEFAULT_PG_STATE };

const pgClock = document.getElementById('playground-clock') as SkyClockElement | null;
const pgStage = document.getElementById('pg-stage');
const pgGlassGroup = document.getElementById('pg-glass-tints-group');
const pgAccentGroup = document.getElementById('pg-default-accents-group');
const pgTintLabel = document.getElementById('pg-tint-label');
const pgAccentLabel = document.getElementById('pg-accent-label');
const pgLocaleSelect = document.querySelector<HTMLSelectElement>('#pg-locale')!;
const language = document.querySelector<HTMLSelectElement>('#site-language')!;
const syncSiteLanguage = enhanceLanguage(language);
const syncWidgetLanguage = enhanceLanguage(pgLocaleSelect);
const languageKey = 'skyclock-demo:site-language';
let siteLanguage: SkyClockLocaleCode = 'en';
const extraOptions = ['calendar', 'planner', 'weather', 'save'] as const;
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
    if (state.calendar) attrs.push('calendar');
    if (state.planner) attrs.push('planner');
    if (state.weather) attrs.push('weather="open-meteo"');
    if (!state.save) attrs.push('storage-prefix="none"');
    if (!state.allowGeolocation) attrs.push('allow-geolocation="false"');

    const attrStr = attrs.length ? ` ${attrs.join(' ')}` : '';
    const pack = nonEnLocale ? `import 'skyclock/locales/${state.locale}';\n  ` : '';
    let snippet = `<script type="module">\n  ${pack}import 'skyclock/style.css';\n  import 'skyclock/element';\n</script>\n<sky-clock${attrStr}></sky-clock>`;
    if (state.follow || locPreset) {
      const optLines: string[] = [];
      if (locPreset) {
        optLines.push(
          `    location: { name: '${locPreset.name}', lat: ${locPreset.lat}, lng: ${locPreset.lng}, tz: '${locPreset.tz}' },`,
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
      snippet += `\n\n<style>/* CSS for ${accentClass} */\n.${accentClass} {\n  --sc-primary: ${t.light};\n  --sc-primary-text: ${t.textLight};\n}</style>`;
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
    lines.push(`  location: { name: '${locPreset.name}', lat: ${locPreset.lat}, lng: ${locPreset.lng}, tz: '${locPreset.tz}' },`);
  }
  if (state.clockFormat !== '12') lines.push(`  defaultClockFormat: '${state.clockFormat}',`);
  if (state.align !== 'auto') lines.push(`  align: '${state.align}',`);
  if (!state.worldClock) {
    lines.push('  worldClock: false,');
  } else if (!state.worldMap) {
    lines.push('  worldMap: false,');
  }
  if (state.calendar) lines.push('  calendar: true,');
  if (state.planner) lines.push('  planner: true,');
  if (state.weather) lines.push("  weather: 'open-meteo',");
  if (!state.save) lines.push('  storagePrefix: null,');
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
  syncWidgetLanguage(siteLanguage, state.locale);
  for (const feature of extraOptions) {
    document.querySelector<HTMLInputElement>('#pg-' + feature)!.checked = state[feature];
  }
  for (const tab of ['calendar', 'weather'] as const) {
    document.querySelector<HTMLButtonElement>('#pg-open-' + tab)!.disabled = !state[tab];
    document.querySelector<HTMLButtonElement>('#open-' + tab + '-btn')!.disabled = !state[tab];
  }
  document.querySelector<HTMLElement>('#pg-weather-terms')!.hidden = !state.weather;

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
    const previewMessages = getLocalePack(state.locale)!.messages;
    const previewWords = siteCopy[state.locale];
    const locPreset = state.locationKey !== 'local' ? LOCATION_PRESETS[state.locationKey] : null;
    // One update avoids repeated remounts, timers and background requests.
    const nextOptions: Partial<SkyClockOptions> = {
      variant: state.variant, tint: state.tint, className: accentClass ?? undefined,
      align: state.align, locale: state.locale, defaultClockFormat: state.clockFormat,
      worldClock: state.worldClock, worldMap: state.worldMap,
      allowGeolocation: state.allowGeolocation,
      calendar: state.calendar, planner: state.planner,
      weather: state.weather ? 'open-meteo' : undefined,
      storagePrefix: state.save ? 'skyclock-demo' : null,
    };
    if (locPreset) {
      nextOptions.location = { ...locPreset, name: previewMessages.places?.[locPreset.name] ?? locPreset.name };
    }
    if (state.follow) {
      nextOptions.follow = {
        label: previewWords.workspace,
        hint: previewMessages.modeAutoHint,
        icon: 'branch',
        resolve: () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
        note: () => previewWords.follow,
      };
    }
    pgClock.options = nextOptions;
    if (pgClock.getClockFormat() !== state.clockFormat) pgClock.setClockFormat(state.clockFormat);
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

function setSiteLanguage() {
  const code = getLocalePack(language.value)?.code ?? browserLanguage();
  const pack = getLocalePack(code)!;
  siteLanguage = code;
  state.locale = getLocalePack(pgLocaleSelect.value)?.code ?? code;
  syncSiteLanguage(code, code);
  words = siteCopy[code];
  messages = pack.messages;
  document.documentElement.lang = code;
  document.documentElement.dir = pack.dir;
  document.title = 'SkyClock · ' + words.headline;
  const m = messages, w = words;
  const set = (selector: string, ...labels: string[]) => {
    document.querySelectorAll<HTMLElement>(selector).forEach((el, i) => {
      const text = labels[i] ?? labels[0]!;
      const value = el.querySelector('.ctrl-val');
      el.textContent = text;
      if (value) el.append(' ', value);
    });
  };
  set('.nav a', w.demo, w.styles, w.start, 'GitHub', 'npm');
  set('.hero .pill', 'SkyClock · JavaScript · MIT');
  set('.hero h1', w.headline);
  set('.lead', w.intro);
  set('#open-sky-btn, #pg-open-sky', m.tabSky);
  set('#open-world-btn, #pg-open-world', m.tabWorld);
  set('#open-calendar-btn, #pg-open-calendar', w.calendar);
  set('#open-weather-btn, #pg-open-weather', w.weather);
  set('#pg-preview-link', w.previewBuild);
  set('#pg-weather-terms', w.terms);
  set('.section-head h2', w.demo, w.styles, w.start);
  set('.section-head p', w.tryIt, w.preview, w.install);
  set('.ctrl-group h3',w.style,w.tint,w.accent,w.backdrop,w.align,w.widgetLanguage,m.skyLocation!,w.options);
  set('[data-pg-variant="default"]', w.adaptive);
  set('[data-pg-backdrop]', m.automatic!,w.aurora,m.sunset,w.mesh,m.daylight);
  set('[data-pg-align]',m.automatic!,w.left,w.right);
  set('[data-pg-loc]',m.here,...Object.values(LOCATION_PRESETS).map(v=>m.places?.[v.name] ?? v.name));
  set('.toggle-grid span',m.tabWorld,m.ariaWorldMap,w.workspace,m.useMyLocation,
    w.calendar,w.planner,w.weather,w.saveLocal);
  set('#pg-reset',w.reset);
  set('#pg-copy',w.copy);
  set('.card h3',w.adaptive,'Liquid Glass',w.workspace,w.sky);
  set('.card > p',w.preview,w.glass,w.follow,w.compact);
  set('.code-card h3','1. Web Component','2. JavaScript / TypeScript','3. CDN');
  set('.footer p','SkyClock · MIT · SunCalc (BSD-2-Clause) · d3-geo · topojson-client · Natural Earth (ISC)');
  document.querySelectorAll('.status-strip > span').forEach((el,i) => {
    el.firstChild!.textContent = (i ? w.theme : w.style) + ' · ';
  });
  document.querySelector('.nav')!.setAttribute('aria-label','SkyClock');
  document.querySelectorAll('.ctrl-group [role=group],.card [role=group]').forEach(group=>{
    const label = group.closest('.ctrl-group,.card')?.querySelector('h3')?.textContent;
    if (label) group.setAttribute('aria-label',label);
  });
  document.querySelectorAll<HTMLElement>('.swatch-btn').forEach(el=>{
    const name = el.dataset.pgTint ?? el.dataset.pgAccent ?? el.dataset.cardTint;
    if (name) el.setAttribute('aria-label',el.title = (el.dataset.pgAccent ? w.accent : w.tint) + ' · ' + name);
  });
  scene.setAttribute('aria-label',m.tabSky);
  paintHero();
  document.querySelectorAll('sky-clock:not(#playground-clock)').forEach(el=>el.setAttribute('locale',code));
  localizeFollow(code);
  updateStatus(heroClock?.getMode(),heroClock?.getResolvedTheme());
  syncPlaygroundUI(true);
}
language.onchange = () => {
  try {
    if (language.value === 'auto') localStorage.removeItem(languageKey);
    else localStorage.setItem(languageKey, language.value);
  } catch { /* The chosen language still works when storage is blocked. */ }
  setSiteLanguage();
};
window.addEventListener('languagechange', () => {
  if (language.value === 'auto') setSiteLanguage();
});
pgLocaleSelect.onchange = () => {
  state.locale = getLocalePack(pgLocaleSelect.value)?.code ?? siteLanguage;
  syncPlaygroundUI();
};

for (const feature of extraOptions) {
  const control = document.querySelector<HTMLInputElement>('#pg-' + feature)!;
  control.onchange = () => {
    state[feature] = control.checked;
    if (feature === 'calendar' && !state.calendar) state.planner = false;
    if (feature === 'planner' && state.planner) state.calendar = true;
    syncPlaygroundUI();
  };
}

for (const tab of ['calendar', 'weather'] as const) {
  const quick = document.querySelector<HTMLButtonElement>('#open-' + tab + '-btn')!;
  const preview = document.querySelector<HTMLButtonElement>('#pg-open-' + tab)!;
  for (const button of [quick, preview]) {
    button.onclick = e => {
      e.stopPropagation();
      if (!state[tab]) return;
      if (button === quick) pgStage?.scrollIntoView({ block: 'center', behavior: 'instant' });
      pgClock?.open(tab);
    };
  }
}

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
  pgLocaleSelect.value = 'auto';
  Object.assign(state, DEFAULT_PG_STATE, { locale: siteLanguage });
  syncPlaygroundUI(true);
});

pgCopyBtn?.addEventListener('click', async () => {
  const text = pgCodeOut?.textContent || '';
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    pgCopyBtn.textContent = words.copied;
    if (pgCopyStatus) pgCopyStatus.textContent = words.copied;
  } catch {
    pgCopyBtn.textContent = words.select;
    if (pgCodeOut) window.getSelection()?.selectAllChildren(pgCodeOut);
    if (pgCopyStatus) pgCopyStatus.textContent = words.select;
  }
  window.setTimeout(() => {
    pgCopyBtn.textContent = words.copy;
  }, 1800);
});

try {
  const saved = getLocalePack(localStorage.getItem(languageKey) ?? '');
  if (saved) language.value = saved.code;
} catch { /* Use the browser preference. */ }
setSiteLanguage();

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
