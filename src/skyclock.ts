import {
  buildMoonLitPath,
  getMoonPhaseKey,
  getPolarDayState,
  getSkySnapshot,
  getSunAltitudeDeg,
  getSunPhaseCategory,
  solarDay,
  resolveDynamicTheme,
} from './astronomy';
import {
  CURATED_CITIES,
  formatClockParts as clockParts,
  getZoneOffsetMinutes,
  getLocalTimeZone,
  getRelativeZone,
  getTimeZoneInfo,
  inferLocationFromTimeZone,
  isoDay,
  isValidTimeZone,
  resolveDefaultCities,
  searchCities,
} from './cities';
import { fmtMsg, formatCompactDuration, normalizeBaseLocale, onPackRegistered, resolveLocaleConfig } from './i18n';
import { features } from './features';
import { escHtml, iconSvg } from './icons';
import { rollText } from './odometer';
import { buildScrubberGradient, buildSkySceneSvg, paintSkySceneSvg } from './scene';
import { createStorage } from './storage';
import { applyThemeToElement, getSystemTheme } from './theme';
import type {
  CityEntry,
  ClockFormat,
  IconName,
  ResolvedTheme,
  SkyClockController,
  SkyClockOptions,
  SkyClockTab,
  SkyLocation,
  SkySnapshot,
  SunPhase,
  ThemeMode,
} from './types';

type WorldMapModule = typeof import('./world-map');

let instanceCounter = 0;
const SHORT_DATE_CACHE = new Map<string, string>();
const LONG_DATE_CACHE = new Map<string, string>();

function getFormattedShortDate(now: Date, locale: string): string {
  const key = `${locale}|${isoDay(now)}`;
  let text = SHORT_DATE_CACHE.get(key);
  if (!text) {
    text = now
      .toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })
      .replace(',', '');
    SHORT_DATE_CACHE.set(key, text);
  }
  return text;
}

function getFormattedLongDate(now: Date, locale: string): string {
  const key = `${locale}|${isoDay(now)}`;
  let text = LONG_DATE_CACHE.get(key);
  if (!text) {
    text = now.toLocaleDateString(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    LONG_DATE_CACHE.set(key, text);
  }
  return text;
}

const PHASE_ICON: Record<SunPhase, IconName> = {
  day: 'sun',
  tw: 'sunset',
  night: 'moon',
  na: 'clock',
};

const FOCUSABLE_SELECTOR =
  'button:not([disabled]):not([hidden]), input:not([disabled]):not([hidden]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter((el) => {
    if (el.tabIndex < 0 || el.closest('[hidden]') || getComputedStyle(el).display === 'none') return false;
    return true;
  });
}

function cssEscape(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/([^\w-])/g, '\\$1');
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Mounts an interactive SkyClock trigger button, hover card, and Sky & World Clock popover
 * inside `target` (an HTMLElement or CSS selector).
 */
export function mountSkyClock(
  target: HTMLElement | string,
  options: SkyClockOptions = {},
): SkyClockController {
  const resolvedHost =
    typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  if (!resolvedHost) {
    throw new Error(`SkyClock: target element not found (${String(target)}).`);
  }
  const host: HTMLElement = resolvedHost;

  const uid = `sc${++instanceCounter}`;
  const isGlass = options.variant === 'glass';
  const glassTint = isGlass ? (options.tint ?? 'auto') : null;
  const extraClasses = (options.className || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const align = options.align ?? 'auto';
  const manageDocument = options.manageDocument ?? true;
  const allowGeolocation = options.allowGeolocation ?? true;
  const enableWorldClock = options.worldClock ?? true;
  const enableWorldMap = enableWorldClock && (options.worldMap ?? true);
  const follow = options.follow ?? null;
  const portalTarget = options.portalTarget ?? document.body;
  const themeTarget = options.themeTarget ?? document.documentElement;

  const catalog: readonly CityEntry[] = options.extraCities?.length
    ? [...CURATED_CITIES, ...options.extraCities.filter((c) => isValidTimeZone(c.tz))]
    : CURATED_CITIES;

  const { keys, adapter: store } = createStorage(
    options.storagePrefix,
    options.storageKey,
    options.storageKeys,
  );

  let { code: activeLocale, dir: activeDir, messages: msg } = resolveLocaleConfig(
    options.locale,
    options.dir,
    options.messages,
  );
  const localName = (name: string) => msg.places && Object.hasOwn(msg.places, name)
    ? msg.places[name]! : name;
  const displayCity = (c: CityEntry) => CURATED_CITIES.some(x => x.id === c.id)
    ? { ...c, name: localName(c.name), country: localName(c.country) } : c;
  let translated = catalog.map(displayCity);
  const formatClockParts = (date: Date, tz?: string, seconds = false, twelve = true) =>
    clockParts(date, tz, seconds, twelve, activeLocale);
  function formatShortTime(date: Date, twelve: boolean): string {
    if (!Number.isFinite(+date)) return '--';
    const loc = getLocation();
    const k = formatClockParts(date, loc.tz, false, twelve);
    const day = solarDay(date, loc);
    const offset = getZoneOffsetMinutes(date, loc.tz);
    const suffix = day.end - day.start > 864e5
      ? ` UTC${offset < 0 ? '−' : '+'}${Math.floor(Math.abs(offset) / 60)}:${String(Math.abs(offset) % 60).padStart(2, '0')}` : '';
    return [k.t, k.ap].filter(Boolean).join(' ') + suffix;
  }
  let phaseLabel: Record<SunPhase, string> = msg.phaseLabels;

  const modes: ThemeMode[] = [...(follow ? (['auto'] as const) : []), 'system', 'light', 'dark', 'dynamic'];
  const getModes = (): Record<ThemeMode, [string, IconName, string]> => ({
    auto: [follow?.label || msg.modeAutoLabel, follow?.icon || 'branch', follow?.hint || msg.modeAutoHint],
    system: [msg.modeSystemLabel, 'monitor', msg.modeSystemHint],
    light: [msg.modeLightLabel, 'sun', msg.modeLightHint],
    dark: [msg.modeDarkLabel, 'moon', msg.modeDarkHint],
    dynamic: [msg.modeDynamicLabel, 'sunrise', msg.modeDynamicHint],
  });
  let modeMeta = getModes();

  const resolvedLabel = (r: ResolvedTheme): string =>
    r === 'light' ? msg.resolvedLight : msg.resolvedDark;

  const life = new AbortController();
  const { signal } = life;

  let localTz = getLocalTimeZone();
  let tzDay = isoDay(new Date());
  let cachedTzInfo: ReturnType<typeof getTimeZoneInfo> | null = null;
  let cachedLoc: SkyLocation | null = null;
  let previewDate: Date | null = null;
  let sweeping = false;
  let sweepRaf = 0;
  let worldShift = 0;
  let worldShiftRaf = 0;
  let worldList: CityEntry[] | null = null;
  let worldSug: CityEntry[] = [];
  let worldSel = -1;
  let hoverTimer = 0;
  let hoverOpen = false;
  let noticeTimer = 0;
  let worldMapModule: WorldMapModule | null = null;
  let worldMapPromise: Promise<WorldMapModule> | null = null;
  let mapHeight = 208;

  const savedFormat = keys ? store.get(keys.clockFormat) : null;
  let use12h = savedFormat ? savedFormat !== '24' : (options.defaultClockFormat ?? '12') !== '24';

  const savedMode = keys ? (store.get(keys.theme) as ThemeMode | null) : null;
  const fallbackMode: ThemeMode = options.defaultMode ?? (follow ? 'auto' : 'system');
  let currentMode: ThemeMode = savedMode && modes.includes(savedMode) ? savedMode : fallbackMode;
  let currentResolved: ResolvedTheme = 'light';
  let isOpen = false;
  let lastFocusedEl: HTMLElement | null = null;

  function applySurfaceMeta(el: HTMLElement): void {
    if (extraClasses.length) el.classList.add(...extraClasses);
    if (glassTint) el.dataset.scTint = glassTint;
    el.dir = activeDir;
    el.lang = activeLocale;
  }

  // Root markup inside host
  const root = document.createElement('div');
  root.className = `sc-root${isGlass ? ' sc-glass' : ''}`;
  applySurfaceMeta(root);
  const hoverId = `${uid}-hover`;
  const popId = `${uid}-popover`;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'sc-btn';
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-controls', popId);
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-describedby', hoverId);
  btn.innerHTML =
    '<span class="sc-mw" aria-hidden="true"><span class="sc-mini"></span><span class="sc-badge"></span></span>' +
    '<span class="sc-txt"><b class="sc-time"><span class="sc-hm"></span> <span class="sc-ap"></span></b> <small class="sc-dt"></small></span>' +
    '<span class="sc-sr-only"></span>';

  const statusEl = document.createElement('div');
  statusEl.className = `sc-status${isGlass ? ' sc-glass' : ''}`;
  applySurfaceMeta(statusEl);
  statusEl.setAttribute('role', 'status');
  statusEl.setAttribute('aria-live', 'polite');

  root.append(btn, statusEl);
  host.replaceChildren(root);

  // Portal floating surfaces
  const popover = document.createElement('div');
  popover.id = popId;
  popover.className = `sc-popover${isGlass ? ' sc-glass' : ''}`;
  applySurfaceMeta(popover);
  popover.hidden = true;
  portalTarget.appendChild(popover);

  const hoverEl = document.createElement('div');
  hoverEl.id = hoverId;
  hoverEl.className = `sc-hover${isGlass ? ' sc-glass' : ''}`;
  applySurfaceMeta(hoverEl);
  hoverEl.setAttribute('role', 'tooltip');
  hoverEl.hidden = true;
  portalTarget.appendChild(hoverEl);

  function notify(html: string, plainText?: string): void {
    if (options.onNotice) {
      options.onNotice(plainText ?? html.replace(/<[^>]+>/g, '').trim());
      return;
    }
    statusEl.innerHTML = html;
    window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => statusEl.replaceChildren(), 4500);
  }

  let activeTab: SkyClockTab = 'sky';
  const extras = features(options, {
    host, signal,
    locale: () => activeLocale,
    location: getLocation,
    use12h: () => use12h,
    notify: text => notify(escHtml(text), text),
    preview: date => openPopover('sky', date),
    changed() {
      const stage = isOpen && popover.querySelector<HTMLElement>('.sc-stage');
      if (stage) extras.decorate(stage, previewDate ?? new Date());
    },
  });
  const hasTabs = extras.tabs.length > 1;
  const hasCalendar = extras.tabs.includes('calendar');
  const expanded = hasCalendar || extras.tabs.includes('weather');

  function automaticLocation(): SkyLocation {
    const loc = inferLocationFromTimeZone(localTz);
    return { ...loc, name: localName(loc.name), tz: localTz };
  }

  function getLocation(): SkyLocation {
    if (options.location && Number.isFinite(options.location.lat) && Number.isFinite(options.location.lng)) {
      return {
        name: options.location.name,
        lat: options.location.lat,
        lng: options.location.lng,
        src: 'custom',
        tz: options.location.tz && isValidTimeZone(options.location.tz) ? options.location.tz :
          catalog.find(c => c.lat != null && c.lng != null &&
            Math.abs(c.lat - options.location!.lat) < 0.25 && Math.abs(c.lng - options.location!.lng) < 0.25)?.tz ?? localTz,
      };
    }
    if (cachedLoc) return cachedLoc;
    if (keys) {
      try {
        const raw = JSON.parse(store.get(keys.location) || 'null');
        if (raw && Number.isFinite(raw.lat) && Number.isFinite(raw.lng)) {
          const saved = translated.find(c => c.id === raw.id);
          cachedLoc = {
            id: saved?.id,
            tz: saved?.tz ?? localTz,
            name: saved?.name ?? String(raw.name || msg.yourLocation),
            lat: Number(raw.lat),
            lng: Number(raw.lng),
            src: 'device',
          };
          return cachedLoc;
        }
      } catch {
        /* ignore malformed stored location */
      }
    }
    cachedLoc = automaticLocation();
    return cachedLoc;
  }

  function getSnapshot(date: Date = new Date()): SkySnapshot {
    return getSkySnapshot(date, getLocation());
  }

  function resolveThemeFor(mode: ThemeMode = currentMode): ResolvedTheme {
    if (mode === 'light' || mode === 'dark') return mode;
    if (mode === 'dynamic') return resolveDynamicTheme(new Date(), getLocation());
    if (mode === 'auto' && follow) {
      return follow.resolve() === 'light' ? 'light' : 'dark';
    }
    return getSystemTheme();
  }

  function syncSurfaceTheme(resolved: ResolvedTheme): void {
    if (isGlass && glassTint !== 'auto' && glassTint !== 'clear') return;
    root.dataset.scTheme = resolved;
    popover.dataset.scTheme = resolved;
    hoverEl.dataset.scTheme = resolved;
    statusEl.dataset.scTheme = resolved;
  }

  function applyTheme(mode: ThemeMode, animate = false): void {
    if (!modes.includes(mode)) return;
    currentMode = mode;
    if (keys) store.set(keys.theme, mode);

    const before = currentResolved;
    const resolved = resolveThemeFor(mode);
    currentResolved = resolved;

    if (mode === 'dynamic' && keys) {
      store.set(keys.daylight, resolved);
    }

    const commit = () => {
      if (signal.aborted || currentMode !== mode || currentResolved !== resolved) return;
      syncSurfaceTheme(resolved);
      if (manageDocument) {
        applyThemeToElement(themeTarget, mode, resolved, {
          themeAttribute: options.themeAttribute,
          darkClass: options.darkClass,
        });
      }
      updateButton();

      try {
        options.onThemeChange?.({ mode, resolved });
      } catch {
        /* isolate consumer callback errors */
      }
      host.dispatchEvent(
        new CustomEvent('skyclock:theme', {
          bubbles: true,
          detail: { mode, resolved },
        }),
      );
    };

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => {
        ready?: Promise<void>;
        finished?: Promise<void>;
        updateCallbackDone?: Promise<void>;
      };
    };

    if (animate && before !== resolved && typeof docWithVT.startViewTransition === 'function' && !prefersReducedMotion()) {
      const vt = docWithVT.startViewTransition(commit);
      [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p?.catch(() => {}));
    } else {
      commit();
    }
  }

  function checkDynamicTransition(announce = true): void {
    if (currentMode !== 'dynamic' && currentMode !== 'auto') return;
    const want = resolveThemeFor(currentMode);
    if (want === currentResolved) return;
    applyTheme(currentMode, true);
    if (currentMode === 'dynamic' && announce) {
      const locName = getLocation().name;
      const msgHtml =
        want === 'dark'
          ? `${iconSvg('moon')} ${escHtml(fmtMsg(msg.noticeSunset, { name: locName }))}`
          : `${iconSvg('sun')} ${escHtml(fmtMsg(msg.noticeSunrise, { name: locName }))}`;
      notify(msgHtml);
    }
  }

  /* ---- World clock data ---- */
  function loadWorldClocks(): CityEntry[] {
    if (worldList) return worldList;
    let parsed: unknown = null;
    if (keys) {
      try {
        parsed = JSON.parse(store.get(keys.worldClocks) || 'null');
      } catch {
        parsed = null;
      }
    }
    if (Array.isArray(parsed)) {
      worldList = parsed
        .filter((c): c is CityEntry => Boolean(c && typeof c.tz === 'string' && isValidTimeZone(c.tz)))
        .map((c) => ({
          id: String(c.id),
          name: String(c.name),
          country: String(c.country || ''),
          tz: c.tz,
          lat: typeof c.lat === 'number' ? c.lat : null,
          lng: typeof c.lng === 'number' ? c.lng : null,
          pin: Boolean(c.pin),
        })).map(c => {
          const known = translated.find(x => x.id === c.id);
          return known ? { ...c, name: known.name, country: known.country } : c;
        });
    } else {
      worldList = resolveDefaultCities(options.defaultCities, translated);
    }
    return worldList;
  }

  function saveWorldClocks(): void {
    if (!keys || !worldList) return;
    store.set(
      keys.worldClocks,
      JSON.stringify(
        worldList.map(({ id, name, country, tz, lat, lng, pin }) => ({
          id,
          name: catalog.find(c => c.id === id)?.name ?? name,
          country: catalog.find(c => c.id === id)?.country ?? country,
          tz,
          lat,
          lng,
          pin: Boolean(pin),
        })),
      ),
    );
  }

  function getHereEntry(): CityEntry {
    const sky = getLocation();
    const loc = sky.src === 'device' && !sky.id ? sky : automaticLocation();
    const match = translated.find((c) => c.tz === localTz && c.name === loc.name);
    return {
      id: 'here',
      name: loc.name,
      country: match?.country || localTz || msg.localTime,
      tz: localTz,
      lat: loc.lat,
      lng: loc.lng,
    };
  }

  function getWorldTime(): Date {
    return new Date((hasCalendar && previewDate ? +previewDate : Date.now()) + worldShift * 6e4);
  }

  function getCitySunPhase(city: CityEntry, date: Date): SunPhase {
    if (city.lat == null || city.lng == null) return 'na';
    return getSunPhaseCategory(getSunAltitudeDeg(date, city.lat, city.lng));
  }

  /* ---- Positioning ---- */
  function positionFloating(floating: HTMLElement, gap: number, isTooltip = false): void {
    const r = btn.getBoundingClientRect();
    const pad = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const fw = floating.offsetWidth;
    const fh = floating.offsetHeight;

    let useLeft: boolean;
    if (align === 'left') {
      useLeft = true;
    } else if (align === 'right') {
      useLeft = false;
    } else {
      useLeft = r.left + r.width / 2 < vw / 2;
    }

    let left = useLeft ? r.left : r.right - fw;
    left = Math.max(pad, Math.min(left, vw - fw - pad));

    const spaceBelow = vh - r.bottom - gap - pad;
    const spaceAbove = r.top - gap - pad;
    let top: number;
    let placedAbove = false;
    if (fh <= spaceBelow || spaceBelow >= spaceAbove) {
      top = Math.min(r.bottom + gap, Math.max(pad, vh - fh - pad));
    } else {
      top = Math.max(pad, r.top - gap - fh);
      placedAbove = true;
    }

    // The trigger may have scrolled off screen while the dialog was open.
    top = Math.max(pad, Math.min(top, vh - fh - pad));
    floating.style.left = `${Math.round(left)}px`;
    floating.style.top = `${Math.round(top)}px`;
    floating.style.right = 'auto';

    const btnCenterX = r.left + r.width / 2;
    const arrowX = Math.max(18, Math.min(fw - 18, btnCenterX - left));
    floating.style.setProperty('--sc-ax', `${Math.round(arrowX)}px`);
    if (isTooltip) floating.classList.toggle('sc-above', placedAbove);
    else {
      floating.style.setProperty('--sc-ay', placedAbove ? '100%' : '0%');
      const current = floating.querySelector<HTMLElement>('.sc-tab[aria-selected=true]');
      const pill = floating.querySelector<HTMLElement>('.sc-pill');
      if (current && pill) {
        pill.style.width = `${current.offsetWidth}px`;
        pill.style.transform = `translateX(${current.offsetLeft}px)`;
      }
    }
  }

  /* ---- Header Button ---- */
  function tickButton(): void {
    const now = new Date();
    if (tzDay !== isoDay(now)) {
      tzDay = isoDay(now);
      cachedTzInfo = null;
    }
    const tz = cachedTzInfo ?? (cachedTzInfo = getTimeZoneInfo(now, localTz, activeLocale));
    const k = formatClockParts(now, undefined, false, use12h);
    rollText(btn.querySelector('.sc-hm'), k.t, prefersReducedMotion());

    const ap = btn.querySelector('.sc-ap');
    if (ap && ap.textContent !== k.ap) ap.textContent = k.ap;

    const shortDate = getFormattedShortDate(now, activeLocale);
    const dtStr = `${shortDate} · ${tz.abbr}`;
    const dtEl = btn.querySelector('.sc-dt');
    if (dtEl && dtEl.textContent !== dtStr) dtEl.textContent = dtStr;

    const modeName = modeMeta[currentMode][0];
    const resolvedSuffix =
      currentMode === 'system' || currentMode === 'dynamic' || currentMode === 'auto'
        ? fmtMsg(msg.ariaTriggerNow, { resolved: resolvedLabel(currentResolved) })
        : '';
    const srText = `${fmtMsg(msg.ariaTriggerTheme, { mode: modeName })}${resolvedSuffix}${msg.ariaTriggerSuffix}`;
    const srEl = btn.querySelector('.sc-sr-only');
    if (srEl && srEl.textContent !== srText) {
      srEl.textContent = srText;
    }
  }

  function updateButton(): void {
    const miniWrap = btn.querySelector('.sc-mini');
    if (miniWrap && !miniWrap.querySelector('.sc-sky-svg')) {
      miniWrap.innerHTML = buildSkySceneSvg(true, uid);
    }
    paintSkySceneSvg(btn.querySelector<SVGSVGElement>('.sc-sky-svg'), getSnapshot(), msg);
    const badge = btn.querySelector('.sc-badge');
    if (badge) badge.innerHTML = iconSvg(modeMeta[currentMode][1]);
    btn.dataset.mode = currentMode;
    tickButton();
  }

  /* ---- Hover Tooltip ---- */
  function formatNextSolarEvent(now: Date, loc: SkyLocation): string {
    const today = solarDay(now, loc);
    if (today.state === 'midnight-sun') return iconSvg('sun') + escHtml(msg.polarDay);
    if (today.state === 'polar-night') return iconSvg('moon') + escHtml(msg.polarNight);
    const tomorrow = solarDay(new Date(today.end), loc);
    const next = today.events.find(e => e.at > now) ?? tomorrow.events[0];
    if (!next) return escHtml(tomorrow.state === 'midnight-sun' ? msg.polarDay : msg.polarNight);
    const mins = Math.ceil((+next.at - +now) / 60000);
    const dur = formatCompactDuration(mins, msg);
    const text =
      next.kind === 'sunset'
        ? fmtMsg(msg.sunsetIn, { dur })
        : fmtMsg(msg.sunriseIn, { dur });
    const date = +next.at >= today.end
      ? next.at.toLocaleDateString(activeLocale, { timeZone: loc.tz, weekday: 'short', day: 'numeric' }) : '';
    return `<span title="${escHtml([date, text].filter(Boolean).join(' · '))}">${iconSvg(next.kind)}${escHtml(text)}${date ? `<span class="sc-sr-only"> ${escHtml(date)}</span>` : ''}</span>`;
  }

  function buildHoverHtml(): string {
    const now = new Date();
    const snap = getSnapshot(now);
    const tz = cachedTzInfo ?? (cachedTzInfo = getTimeZoneInfo(now, localTz, activeLocale));
    const phase = getSunPhaseCategory(snap.sunAlt);
    const pins = enableWorldClock ? loadWorldClocks().filter((c) => c.pin).slice(0, 6) : [];

    const worldSection = !enableWorldClock
      ? ''
      : pins.length
        ? `<div class="sc-h-list">${pins
            .map((c, i) => {
              const rel = getRelativeZone(now, c.tz, msg);
              const sun = getCitySunPhase(c, now);
              return `<div class="sc-h-row" style="--i:${i}"><span class="sc-dn sc-dn-${sun}">${iconSvg(PHASE_ICON[sun])}</span><span class="sc-h-nm">${escHtml(c.name)}<small>${escHtml(rel.day)} · ${escHtml(rel.off)}</small></span><span class="sc-h-t"><span class="sc-odo"></span><small class="sc-wc-ap"></small></span></div>`;
            })
            .join('')}</div>`
        : `<p class="sc-h-empty">${msg.hoverEmpty}</p>`;

    return `<div class="sc-h-head"><span class="sc-h-ico sc-h-ico-${phase}">${iconSvg(PHASE_ICON[phase])}</span>
      <div class="sc-h-main"><div class="sc-h-time"><span class="sc-odo"></span><small class="sc-wc-ap"></small></div><div class="sc-h-date">${escHtml(
        getFormattedLongDate(now, activeLocale),
      )}</div><div class="sc-h-tz">${escHtml(getHereEntry().name)} · ${escHtml(tz.long || tz.abbr)} · ${escHtml(tz.utc)}</div></div></div>
      ${worldSection}
      <div class="sc-h-foot"><span>${formatNextSolarEvent(now, snap.loc)}</span><span>${escHtml(
        fmtMsg(msg.hoverThemeSuffix, { mode: modeMeta[currentMode][0] }),
      )}</span></div>`;
  }

  function tickHover(): void {
    if (!hoverOpen) return;
    const now = new Date();
    const k = formatClockParts(now, undefined, true, use12h);
    const red = prefersReducedMotion();
    rollText(hoverEl.querySelector('.sc-h-time .sc-odo'), k.t, red);
    const mainAp = hoverEl.querySelector('.sc-h-time .sc-wc-ap');
    if (mainAp) mainAp.textContent = k.ap;

    if (!enableWorldClock) return;
    const pins = loadWorldClocks().filter((c) => c.pin).slice(0, 6);
    hoverEl.querySelectorAll('.sc-h-row').forEach((row, i) => {
      const c = pins[i];
      if (!c) return;
      const ck = formatClockParts(now, c.tz, false, use12h);
      rollText(row.querySelector('.sc-odo'), ck.t, red);
      const ap = row.querySelector('.sc-wc-ap');
      if (ap) ap.textContent = ck.ap;
    });
  }

  function showHover(): void {
    if (isOpen) return;
    hoverEl.innerHTML = buildHoverHtml();
    hoverEl.classList.remove('sc-out');
    hoverEl.hidden = false;
    positionFloating(hoverEl, 12, true);
    hoverOpen = true;
    tickHover();
    scheduleSeconds();
  }

  function hideHover(immediate = false): void {
    window.clearTimeout(hoverTimer);
    if (!hoverOpen) return;
    hoverOpen = false;
    window.clearTimeout(secondsTimer);
    if (immediate || prefersReducedMotion()) {
      hoverEl.hidden = true;
      return;
    }
    hoverEl.classList.add('sc-out');
    window.setTimeout(() => {
      if (!hoverOpen) hoverEl.hidden = true;
    }, 170);
  }

  /* ---- Sky Scene Sweep ---- */
  function sweepScene(
    svg: SVGSVGElement | null,
    from: Date,
    to: Date,
    durationMs: number,
    onDone?: () => void,
  ): void {
    cancelAnimationFrame(sweepRaf);
    if (!svg) {
      onDone?.();
      return;
    }
    if (prefersReducedMotion()) {
      paintSkySceneSvg(svg, getSnapshot(to), msg);
      onDone?.();
      return;
    }
    const t0 = performance.now();
    const a = from.getTime();
    const b = to.getTime();
    const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
    const step = (now: number) => {
      if (!svg.isConnected) return;
      const k = Math.min(1, (now - t0) / durationMs);
      paintSkySceneSvg(svg, getSnapshot(new Date(a + (b - a) * easeOutCubic(k))), msg);
      if (k < 1) {
        sweepRaf = requestAnimationFrame(step);
      } else {
        onDone?.();
      }
    };
    sweepRaf = requestAnimationFrame(step);
  }

  /* ---- World Clock & Lazy Map UI ---- */
  function buildWorldRowHtml(city: CityEntry, date: Date, idx: number, isHere: boolean): string {
    const sun = getCitySunPhase(city, date);
    const rel = isHere ? null : getRelativeZone(date, city.tz, msg);
    const pinAria = fmtMsg(msg.ariaPinCity, { city: city.name });
    const removeAria = fmtMsg(msg.ariaRemoveCity, { city: city.name });
    return `<li class="sc-wc-row${isHere ? ' sc-wc-here' : ''}" data-id="${escHtml(city.id)}" style="--i:${idx}">
      <span class="sc-dn sc-dn-${sun}" title="${escHtml(phaseLabel[sun])}">${iconSvg(PHASE_ICON[sun])}</span>
      <span class="sc-wc-nm"><b>${escHtml(city.name)}</b><small>${
        isHere
          ? `${escHtml(city.country)} · ${escHtml(msg.youAreHere)}`
          : `${escHtml(rel?.day)} · ${escHtml(rel?.off)}`
      }</small></span>
      <span class="sc-wc-t"><span class="sc-odo"></span><small class="sc-wc-ap"></small></span>
      ${
        isHere
          ? `<span class="sc-wc-badge">${escHtml(msg.here)}</span>`
          : `<span class="sc-wc-act"><button type="button" class="sc-wc-pin" data-wc-pin aria-pressed="${Boolean(
              city.pin,
            )}" title="${escHtml(city.pin ? msg.pinShownTitle : msg.pinHiddenTitle)}" aria-label="${escHtml(
              pinAria,
            )}">${iconSvg(
              city.pin ? 'eye' : 'eye-off',
            )}</button><button type="button" class="sc-wc-del" data-wc-del title="${escHtml(
              removeAria,
            )}" aria-label="${escHtml(removeAria)}">${iconSvg('x')}</button></span>`
      }
    </li>`;
  }

  function highlightCity(pop: Element, id: string | null): void {
    pop.querySelectorAll('.sc-wm-pin.sc-wm-hl, .sc-wc-row.sc-wc-hl').forEach((el) => {
      el.classList.remove('sc-wm-hl', 'sc-wc-hl');
    });
    if (!id) return;
    const escaped = cssEscape(id);
    pop.querySelector(`.sc-wm-pin[data-id="${escaped}"]`)?.classList.add('sc-wm-hl');
    pop.querySelector(`.sc-wc-row[data-id="${escaped}"]`)?.classList.add('sc-wc-hl');
  }

  function renderWorldList(pop: Element, newlyAddedId?: string): void {
    const ul = pop.querySelector('.sc-wc-list');
    if (!ul) return;
    const d = getWorldTime();
    const list = loadWorldClocks();
    const all = [getHereEntry(), ...list];
    ul.innerHTML = all.map((c, i) => buildWorldRowHtml(c, d, i, i === 0)).join('');
    if (newlyAddedId) {
      ul.querySelector(`[data-id="${cssEscape(newlyAddedId)}"]`)?.classList.add('sc-wc-new');
    }
    const countEl = pop.querySelector('.sc-count');
    if (countEl) countEl.textContent = String(list.length);
    tickWorldList(pop);
    if (worldMapModule && enableWorldMap) {
      worldMapModule.renderWorldMapPins(pop, all);
    }
  }

  function tickWorldList(pop: Element): void {
    const d = getWorldTime();
    const all = [getHereEntry(), ...loadWorldClocks()];
    const red = prefersReducedMotion();
    pop.querySelectorAll('.sc-wc-row').forEach((li, i) => {
      const c = all[i];
      if (!c) return;
      const k = formatClockParts(d, c.tz || undefined, false, use12h);
      rollText(li.querySelector('.sc-odo'), k.t, red);
      const ap = li.querySelector('.sc-wc-ap');
      if (ap && ap.textContent !== k.ap) ap.textContent = k.ap;

      const phase = getCitySunPhase(c, d);
      const dn = li.querySelector('.sc-dn');
      if (dn && !dn.classList.contains(`sc-dn-${phase}`)) {
        dn.className = `sc-dn sc-dn-${phase}`;
        dn.innerHTML = iconSvg(PHASE_ICON[phase]);
        dn.setAttribute('title', phaseLabel[phase]);
      }

      if (i > 0) {
        const rel = getRelativeZone(d, c.tz, msg);
        const sm = li.querySelector('.sc-wc-nm small');
        // 'Today' would be misleading for a meeting on a future date.
        const day = hasCalendar && previewDate
          ? d.toLocaleDateString(activeLocale, { day: 'numeric', month: 'short', timeZone: c.tz })
          : rel.day;
        const txt = `${day} · ${rel.off}`;
        if (sm && sm.textContent !== txt) sm.textContent = txt;
      }
    });
  }

  function renderWorldSuggestions(pop: Element): void {
    const box = pop.querySelector<HTMLElement>('.sc-wc-sug');
    const inp = pop.querySelector<HTMLInputElement>('.sc-wc-search input');
    if (!box || !inp) return;
    const now = getWorldTime();
    pop.querySelector<HTMLElement>('.sc-wc-list')!.hidden = !!inp.value.trim();
    const count=pop.querySelector<HTMLElement>('.sc-result-count')!;
    count.textContent=inp.value.trim()?new Intl.NumberFormat(activeLocale).format(worldSug.length):'';
    if (!worldSug.length) {
      const q = inp.value.trim();
      inp.removeAttribute('aria-activedescendant');
      box.innerHTML = q
        ? `<li class="sc-wc-none" role="option" aria-disabled="true">${escHtml(msg.noCityMatches)}</li>`
        : '';
      box.hidden = !q;
      inp.setAttribute('aria-expanded', String(Boolean(q)));
      return;
    }
    box.innerHTML = worldSug
      .map((c, i) => {
        const k = formatClockParts(now, c.tz, false, use12h);
        const rel = getRelativeZone(now, c.tz, msg);
        return `<li role="option" id="${uid}-wcs-${i}" data-i="${i}" aria-selected="${i === worldSel}"><b>${escHtml(
          c.name,
        )}</b><span>${escHtml(c.country)}${c.lat == null ? ` · ${escHtml(msg.timeZoneLabel)}` : ''}</span><em>${escHtml(k.t)}${
          k.ap ? ` ${k.ap}` : ''
        }<small>${escHtml(rel.off)}</small></em></li>`;
      })
      .join('');
    box.hidden = false;
    inp.setAttribute('aria-expanded', 'true');
    if (worldSel >= 0) {
      box.children[worldSel]?.scrollIntoView?.({ block: 'nearest' });
      inp.setAttribute('aria-activedescendant', `${uid}-wcs-${worldSel}`);
    } else {
      inp.removeAttribute('aria-activedescendant');
    }
  }

  function addWorldClock(pop: Element, city: CityEntry | undefined): void {
    if (!city) return;
    const list = loadWorldClocks();
    if (list.length >= 12) {
      notify(escHtml(msg.noticeMaxClocks));
      return;
    }
    list.push({ ...city, pin: list.filter((x) => x.pin).length < 6 });
    saveWorldClocks();

    const inp = pop.querySelector<HTMLInputElement>('.sc-wc-search input');
    if (inp) inp.value = '';
    worldSug = [];
    worldSel = -1;
    renderWorldSuggestions(pop);
    renderWorldList(pop, city.id);
    pop.querySelector('.sc-wc-list')?.lastElementChild?.scrollIntoView({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }

  async function ensureWorldMap(pop: Element): Promise<void> {
    if (!enableWorldMap) return;
    const box = pop.querySelector<HTMLElement>('.sc-wm');
    if (!box || box.dataset.state === 'ready' || box.dataset.state === 'loading') return;
    box.dataset.state = 'loading';
    try {
      if (!worldMapModule) {
        worldMapPromise ??= import('./world-map');
        worldMapModule = await worldMapPromise;
      }
      if (!box.isConnected) return;
      mapHeight = worldMapModule.getWorldMapHeight();
      box.style.aspectRatio = `400 / ${mapHeight}`;
      box.innerHTML = worldMapModule.buildWorldMapSvg(`${uid}-wm`, catalog, msg);
      box.dataset.state = 'ready';
      worldMapModule.paintWorldMap(pop, getWorldTime(), use12h, msg);
      worldMapModule.renderWorldMapPins(pop, [getHereEntry(), ...loadWorldClocks()]);
      const pinsGroup = box.querySelector('.sc-wm-pins');
      for (const event of ['mouseover', 'pointerdown']) pinsGroup?.addEventListener(event, (e) => {
        const pin = (e.target as Element | null)?.closest<SVGElement>('.sc-wm-pin');
        highlightCity(pop, pin?.dataset.id || null);
      });
      pinsGroup?.addEventListener('mouseleave', () => highlightCity(pop, null));
    } catch {
      worldMapPromise = null;
      box.dataset.state = 'error';
      box.innerHTML = `<div class="sc-wm-msg">${iconSvg('globe')}<span>${escHtml(msg.mapError)}</span></div>`;
    }
  }

  function wireWorldPanel(pop: Element): void {
    const ul = pop.querySelector<HTMLElement>('.sc-wc-list');
    const inp = pop.querySelector<HTMLInputElement>('.sc-wc-search input');
    const box = pop.querySelector<HTMLElement>('.sc-wc-sug');
    const rng = pop.querySelector<HTMLInputElement>('.sc-wm-shift input');
    const lab = pop.querySelector<HTMLElement>('.sc-wm-shv');
    const nowBtn = pop.querySelector<HTMLButtonElement>('[data-wc-now]');
    if (!ul || !inp || !box || !rng || !lab || !nowBtn) return;

    ul.addEventListener('click', (e) => {
      const target = e.target as Element | null;
      const li = target?.closest<HTMLElement>('.sc-wc-row');
      if (!li) return;
      const list = loadWorldClocks();
      const city = list.find((c) => c.id === li.dataset.id);
      if (!city) return;

      if (target?.closest('[data-wc-del]')) {
        const commitDelete = () => {
          worldList = list.filter((c) => c !== city);
          saveWorldClocks();
          renderWorldList(pop);
          inp.focus();
        };
        if (prefersReducedMotion()) {
          commitDelete();
        } else {
          li.classList.add('sc-wc-out');
          window.setTimeout(commitDelete, 220);
        }
      } else if (target?.closest('[data-wc-pin]')) {
        if (!city.pin && list.filter((x) => x.pin).length >= 6) {
          notify(escHtml(msg.noticeMaxPins));
          return;
        }
        city.pin = !city.pin;
        saveWorldClocks();
        const pinBtn = target.closest<HTMLButtonElement>('[data-wc-pin]');
        if (pinBtn) {
          pinBtn.setAttribute('aria-pressed', String(city.pin));
          pinBtn.innerHTML = iconSvg(city.pin ? 'eye' : 'eye-off');
          pinBtn.title = city.pin ? msg.pinShownTitle : msg.pinHiddenTitle;
        }
      }
    });

    for (const event of ['focusin', 'pointerdown']) {
      ul.addEventListener(event, e => highlightCity(pop, (e.target as Element).closest<HTMLElement>('.sc-wc-row')?.dataset.id ?? null));
    }
    ul.addEventListener('mouseover', (e) => {
      const row = (e.target as Element | null)?.closest<HTMLElement>('.sc-wc-row');
      highlightCity(pop, row?.dataset.id || null);
    });
    ul.addEventListener('mouseleave', () => highlightCity(pop, null));

    inp.addEventListener('input', () => {
      const existing = new Set(loadWorldClocks().map((c) => c.id));
      const matches = [...searchCities(inp.value, existing, translated),
        ...searchCities(inp.value, existing, catalog).map(displayCity)];
      worldSug = [...new Map(matches.map(c => [c.id, c])).values()].slice(0, 7);
      worldSel = worldSug.length ? 0 : -1;
      renderWorldSuggestions(pop);
    });

    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!worldSug.length) return;
        e.preventDefault();
        worldSel = (worldSel + (e.key === 'ArrowDown' ? 1 : -1) + worldSug.length) % worldSug.length;
        renderWorldSuggestions(pop);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        addWorldClock(pop, worldSug[worldSel]);
      } else if (e.key === 'Escape') {
        if (!inp.value && box.hidden) return;
        e.stopPropagation();
        e.preventDefault();
        inp.value = '';
        worldSug = [];
        worldSel = -1;
        renderWorldSuggestions(pop);
      }
    });

    inp.addEventListener('blur', () => {
      if (!box.hidden) {
        inp.value = '';
        worldSug = [];
        worldSel = -1;
        renderWorldSuggestions(pop);
      }
    });
    box.addEventListener('mousedown', e => e.preventDefault());
    box.addEventListener('click', e => {
      const li = (e.target as Element).closest<HTMLElement>('li[data-i]');
      if (li) addWorldClock(pop, worldSug[Number(li.dataset.i)]);
    });

    const showShift = () => {
      const m = worldShift;
      const abs = Math.abs(m);
      const k = formatClockParts(getWorldTime(), undefined, false, use12h);
      const dur = formatCompactDuration(abs, msg);
      lab.innerHTML = m
        ? `${m > 0 ? '+' : '−'}${escHtml(dur)} <span>· ${escHtml(k.t)}${k.ap ? ` ${k.ap}` : ''} ${escHtml(msg.here.toLowerCase())}</span>`
        : escHtml(msg.now);
      if (hasCalendar && previewDate) {
        const date = getWorldTime().toLocaleDateString(activeLocale, { day: 'numeric', month: 'short', year: 'numeric' });
        lab.textContent = [msg.preview, date, k.t, k.ap, msg.here].filter(Boolean).join(' ');
      }
      nowBtn.hidden = !m && !(hasCalendar && previewDate);
      rng.setAttribute('aria-valuetext', lab.textContent || msg.now);
    };

    rng.addEventListener('input', () => {
      worldShift = Number(rng.value);
      showShift();
      if (inp.value) renderWorldSuggestions(pop);
      cancelAnimationFrame(worldShiftRaf);
      worldShiftRaf = requestAnimationFrame(() => {
        tickWorldList(pop);
        if (worldMapModule && enableWorldMap) {
          worldMapModule.paintWorldMap(pop, getWorldTime(), use12h, msg);
        }
      });
    });

    nowBtn.addEventListener('click', () => {
      if (hasCalendar && previewDate) {
        openPopover('world');
        return;
      }
      worldShift = 0;
      rng.value = '0';
      showShift();
      if (inp.value) renderWorldSuggestions(pop);
      tickWorldList(pop);
      if (worldMapModule && enableWorldMap) {
        worldMapModule.paintWorldMap(pop, getWorldTime(), use12h, msg);
      }
    });

    rng.value = String(worldShift);
    showShift();
  }

  function buildWorldPanelHtml(): string {
    const sugId = `${uid}-wc-sug`;
    const mapHtml = enableWorldMap
      ? `<div class="sc-wm-wrap"><div class="sc-wm" style="aspect-ratio:400/${mapHeight}"><div class="sc-wm-skel">${iconSvg('globe')}${escHtml(msg.mapLoading)}</div></div>
          <span class="sc-wm-chip"></span><span class="sc-wm-leg"><i class="sc-leg-d"></i>${escHtml(msg.legendDay)}<i class="sc-leg-t"></i>${escHtml(msg.legendTwilight)}<i class="sc-leg-n"></i>${escHtml(msg.legendNight)}</span></div>`
      : '';
    return `${mapHtml}
      <div class="sc-wm-shift"><div class="sc-wm-shh"><span>${iconSvg('clock')}<b class="sc-wm-shv">${escHtml(msg.now)}</b></span><button type="button" class="sc-link-btn" data-wc-now hidden>${iconSvg('refresh')}${escHtml(msg.backToNow)}</button></div>
        <input type="range" min="-720" max="720" step="15" value="0" aria-label="${escHtml(msg.ariaWorldShift)}"><div class="sc-wm-ticks"><span>−12h</span><span>${escHtml(msg.shiftPlanCall)}</span><span>+12h</span></div></div>
      <div class="sc-wc-add"><label class="sc-wc-search">${iconSvg('search')}<input type="search" placeholder="${escHtml(msg.addCityPlaceholder)}" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="${sugId}" aria-autocomplete="list" aria-label="${escHtml(msg.ariaSearchCity)}"><span class="sc-result-count" role="status"></span></label><ul class="sc-wc-sug" id="${sugId}" role="listbox" aria-label="${escHtml(msg.ariaSuggestions)}" hidden></ul></div>
      <ul class="sc-wc-list" aria-label="${escHtml(msg.ariaWorldClocks)}"></ul>`;
  }

  /* ---- Sky Panel & Popover ---- */
  function buildNoteHtml(): string {
    const snap = getSnapshot();
    const loc = snap.loc;
    const t = snap.times;
    const polar = getPolarDayState(snap.date, loc, t);
    const resName = resolvedLabel(currentResolved);
    const lead =
      currentMode === 'auto'
        ? follow?.note?.() ||
          fmtMsg(msg.noteAuto, {
            label: escHtml(modeMeta.auto[0]),
            hint: escHtml(modeMeta.auto[2]),
            resolved: escHtml(resName),
          })
        : currentMode === 'dynamic'
          ? polar === 'midnight-sun'
            ? msg.noteDynamicPolarDay
            : polar === 'polar-night'
              ? msg.noteDynamicPolarNight
              : fmtMsg(msg.noteDynamic, {
                  sunrise: escHtml(formatShortTime(t.sunrise, use12h)),
                  sunset: escHtml(formatShortTime(t.sunset, use12h)),
                })
          : currentMode === 'system'
            ? fmtMsg(msg.noteSystem, { resolved: escHtml(resName) })
            : fmtMsg(msg.noteFixed, {
                label: escHtml(modeMeta[currentMode][0]),
                resolved: escHtml(resName),
              });

    if (currentMode === 'dynamic' && polar === 'normal' && !options.messages?.noteDynamic) {
      const day = solarDay(snap.date, loc);
      const event = day.events.find(e => e.at > snap.date) ?? solarDay(new Date(day.end), loc).events[0];
      if (event) {
        const label = event.kind === 'sunrise' ? msg.sunrise : msg.sunset;
        const theme = event.kind === 'sunrise' ? msg.modeLightLabel : msg.modeDarkLabel;
        const date = +event.at >= day.end ? event.at.toLocaleDateString(activeLocale, { timeZone: loc.tz, weekday: 'short' }) : '';
        const time = [date, formatShortTime(event.at, use12h)].filter(Boolean).join(' ');
        const template = event.kind === 'sunrise' ? msg.nextLight : msg.nextDark;
        if (template) return escHtml(fmtMsg(template, { time }));
        return escHtml([msg.modeDynamicLabel, label + ' ' + time, theme].join(' · '));
      }
    }
    return lead;
  }

  function locationPicker(loc: SkyLocation): string {
    if (loc.src === 'custom') return '';
    const origin = loc.id ? loc.tz : loc.src === 'device'
      ? fmtMsg(msg.noteWhereDevice, { lat: loc.lat, lng: loc.lng })
      : fmtMsg(loc.src === 'tz' ? msg.noteWhereTz : msg.noteWhereApprox, { name: loc.name });
    return `<div class="sc-location" id="${uid}-location" hidden>
      <input type="search" autocomplete="off" aria-label="${escHtml(msg.skyLocation!)}" placeholder="${escHtml(msg.skyLocation!)}">
      <div class="sc-options"></div>
      <button type="button" data-sky-forget>${iconSvg('refresh')}${escHtml(msg.automatic!)} · ${escHtml(automaticLocation().name)}</button>
      ${allowGeolocation ? `<button type="button" data-sky-locate>${iconSvg('locate')}${escHtml(msg.useMyLocation)}</button>` : ''}
      <small>${escHtml(origin || '')} · ${escHtml(msg.noteLocalCalc)}</small></div>`;
  }

  function buildPopoverHtml(tab: SkyClockTab): string {
    const now = previewDate ?? new Date();
    const snap = getSnapshot(now);
    const tz = cachedTzInfo ?? (cachedTzInfo = getTimeZoneInfo(now, localTz, activeLocale));
    const t = snap.times;
    const polar = getPolarDayState(now, snap.loc, t);
    const day = solarDay(now, snap.loc);
    const minsOfDay = (d: Date) => Math.floor((+d - day.start) / 60000);
    const length = (day.end - day.start) / 60000;
    const digits = new Intl.NumberFormat(activeLocale, { minimumIntegerDigits: 2, useGrouping: false });
    const midnight = digits.format(0);
    const axisEnd = digits.format(24);
    const trk = buildScrubberGradient(now, snap.loc.lat, snap.loc.lng, snap.loc.tz);
    const daylightMins = day.daylight;
    const daylightText =
      polar === 'midnight-sun'
        ? msg.polarDayDetail
        : polar === 'polar-night'
          ? msg.polarNightDetail
          : daylightMins == null
            ? '--'
            : formatCompactDuration(daylightMins, msg);
    const sunriseText =
      polar === 'midnight-sun'
        ? msg.polarDay
        : polar === 'polar-night'
          ? msg.polarNight
          : formatShortTime(t.sunrise, use12h);
    const sunsetText =
      polar === 'midnight-sun'
        ? msg.polarDay
        : polar === 'polar-night'
          ? msg.polarNight
          : formatShortTime(t.sunset, use12h);

    const moonIco = `<svg class="sc-moonico" viewBox="-8 -8 16 16" aria-hidden="true"><circle r="6.5"/><path d="${buildMoonLitPath(6.5, snap.frac)}" transform="rotate(${snap.phase < 0.5 ? 0 : 180})"/></svg>`;

    const names = expanded ? extras.names() : { ...extras.names(), sky: msg.tabSky, world: msg.tabWorld };
    const tabIcons: Record<SkyClockTab, IconName> = { sky: 'sun', world: 'globe', calendar: 'calendar', weather: 'weather' };
    const tabBtn = (k: SkyClockTab) =>
      `<button type="button" role="tab" class="sc-tab" id="${uid}-t-${k}" aria-controls="${uid}-p-${k}" aria-selected="${tab === k}" tabindex="${tab === k ? 0 : -1}" data-sktab="${k}">${iconSvg(tabIcons[k])}<span>${escHtml(names[k])}</span>${k === 'world' ? `<span class="sc-count">${loadWorldClocks().length}</span>` : ''}</button>`;

    const tabsHtml = hasTabs
      ? `<div class="sc-tl${expanded ? ' sc-tl-wide' : ''}" role="tablist" aria-label="${escHtml(msg.ariaViews)}"><span class="sc-pill" aria-hidden="true"></span>${extras.tabs.map(tabBtn).join('')}</div>`
      : `<div class="sc-title">${iconSvg('sun')}<span>${escHtml(msg.tabSky)}</span></div>`;

    const dialogLabel = expanded ? extras.tabs.map(k => names[k]).join(', ') :
      enableWorldClock ? msg.ariaDialogWithWorld : msg.ariaDialog;

    const moonPhaseLabel = msg.moonPhases[getMoonPhaseKey(snap.phase)];
    const litLabel = fmtMsg(msg.litPercent, { lit: Math.round(snap.frac * 100) });

    return `<div class="sc-pop" role="dialog" aria-label="${escHtml(dialogLabel)}">
      <div class="sc-tabs">${tabsHtml}
        <button type="button" class="sc-close" aria-label="${escHtml(msg.close!)}">${iconSvg('x')}</button>
      </div>
      ${extras.tabs.slice(1).map(k =>
        `<div class="sc-panel" id="${uid}-p-${k}" role="tabpanel" aria-labelledby="${uid}-t-${k}" ${tab === k ? '' : 'hidden'}>${k === 'world' ? buildWorldPanelHtml() : ''}</div>`
      ).join('')}
      <div class="sc-panel" id="${uid}-p-sky"${hasTabs ? ` role="tabpanel" aria-labelledby="${uid}-t-sky"` : ''} ${tab === 'sky' ? '' : 'hidden'}>
        <div class="sc-stage">${buildSkySceneSvg(false, uid)}
          <div class="sc-stage-labels">
            <button type="button" class="sc-chip sc-chip-l" aria-label="${escHtml(msg.skyLocation!)} · ${escHtml(snap.loc.name)}" ${snap.loc.src === 'custom' ? 'disabled' : `aria-expanded="false" aria-controls="${uid}-location"`}>${iconSvg('pin')}<span>${escHtml(snap.loc.name)}</span></button>
            <span class="sc-chip sc-chip-r sc-next">${formatNextSolarEvent(now, snap.loc)}</span>
          </div>
          <span class="sc-prev" hidden>${iconSvg('clock')}${escHtml(msg.preview)} <b></b></span>
        </div>
        ${locationPicker(snap.loc)}
        <div class="sc-clock"><b class="sc-clock-time" ><span class="sc-odo"></span><small class="sc-clock-ap"></small></b><div class="sc-clock-meta"><b class="sc-clock-date"></b><span class="sc-sr-only">${escHtml(tz.long || tz.abbr)}</span></div><div class="sc-seg sc-fmt" role="group" aria-label="${escHtml(msg.ariaClockFormat)}"><button type="button" data-fmt="12" aria-pressed="${use12h}">${escHtml(msg.unit12h)}</button><button type="button" data-fmt="24" aria-pressed="${!use12h}">${escHtml(msg.unit24h)}</button></div></div>
        <div class="sc-modes" role="radiogroup" aria-label="${escHtml(msg.ariaThemeGroup)}">${modes
          .map(
            (m) =>
              `<button type="button" role="radio" class="sc-mode" data-theme-mode="${m}" aria-checked="${currentMode === m}" tabindex="${currentMode === m ? 0 : -1}"><span class="sc-mode-check" aria-hidden="true">${iconSvg('check')}</span><span class="sc-sw sc-sw-${m}">${
                m === 'dynamic' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 0 0 18Z"/></svg>' : iconSvg(modeMeta[m][1])
              }</span><b>${escHtml(modeMeta[m][0])}</b><small>${escHtml(modeMeta[m][2])}</small></button>`,
          )
          .join('')}</div>
        <p class="sc-note">${buildNoteHtml()}</p>
        <button class="sc-disclose" type="button" aria-expanded="true" aria-controls="${uid}-more">${iconSvg('clock')}${escHtml(msg.details!)}<span aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m3 10 5-5 5 5"/></svg></span></button>
        <div class="sc-more" id="${uid}-more">
        <div class="sc-place-date" ${snap.loc.tz === localTz && !previewDate ? 'hidden' : ''}>${escHtml(snap.loc.name)} · ${escHtml(now.toLocaleDateString(activeLocale, { timeZone: snap.loc.tz, weekday: 'short', month: 'short', day: 'numeric' }))}</div>
        <div class="sc-scrub">
          <input type="range" min="0" max="${length - 1}" step="1" value="${minsOfDay(now)}" aria-label="${escHtml(previewDate ? msg.preview : msg.ariaScrubber)}" aria-valuetext="${formatShortTime(now, use12h)}" style="--sc-trk:linear-gradient(90deg, ${trk})">

          <div class="sc-sl"><span>${midnight}:${midnight}</span><span class="sc-hint">${escHtml(formatShortTime(new Date((day.start + day.end) / 2), use12h))}</span><button type="button" class="sc-link-btn" data-sky-now hidden>${iconSvg('refresh')}${escHtml(msg.backToNow)}</button><span>${axisEnd}:${midnight}</span></div>
        </div>
        <div class="sc-facts">
          <div>${iconSvg('sunrise')}<span>${escHtml(msg.sunrise)}</span><b data-skyt="sunrise">${escHtml(sunriseText)}</b></div>
          <div>${iconSvg('sunset')}<span>${escHtml(msg.sunset)}</span><b data-skyt="sunset">${escHtml(sunsetText)}</b></div>
          <div>${iconSvg('clock')}<span>${escHtml(msg.daylight)}</span><b>${escHtml(daylightText)}</b></div>
          <div class="sc-mn">${moonIco}<span>${escHtml(moonPhaseLabel)}</span><b>${escHtml(litLabel)}</b></div>
        </div>
        </div>
      </div>
    </div>`;
  }

  function tickPopoverClock(pop: Element): void {
    const now = new Date();
    const k = formatClockParts(now, undefined, false, use12h);
    rollText(pop.querySelector('.sc-clock-time .sc-odo'), k.t, prefersReducedMotion());
    const ap = pop.querySelector('.sc-clock-ap');
    if (ap && ap.textContent !== k.ap) ap.textContent = k.ap;
    const dt = getFormattedShortDate(now, activeLocale);
    const dtEl = pop.querySelector('.sc-clock-date');
    if (dtEl && dtEl.textContent !== dt) dtEl.textContent = dt;
  }

  function updateSkyChips(pop: Element, date: Date): void {
    const snap = getSnapshot(date);
    const stage = pop.querySelector<HTMLElement>('.sc-stage');
    if (stage) extras.decorate(stage, date);
    const isPreview = Boolean(previewDate);
    const pv = pop.querySelector<HTMLElement>('.sc-prev');
    const nx = pop.querySelector<HTMLElement>('.sc-next');
    const range = pop.querySelector<HTMLInputElement>('.sc-scrub input');
    if (range && !isPreview) {
      range.value = String(Math.floor((+date - solarDay(date, snap.loc).start) / 60000));
      range.setAttribute('aria-valuetext', formatShortTime(date, use12h));
    }
    const moon = pop.querySelector('.sc-mn');
    if (moon) {
      moon.querySelector('span')!.textContent = msg.moonPhases[getMoonPhaseKey(snap.phase)];
      moon.querySelector('b')!.textContent = fmtMsg(msg.litPercent, { lit: Math.round(snap.frac * 100) });
      moon.querySelector('path')?.setAttribute('d', buildMoonLitPath(6.5, snap.frac));
    }
    if (pv) {
      pv.hidden = !isPreview;
      if (isPreview) {
        const b = pv.querySelector('b');
        if (b) b.textContent = formatShortTime(date, use12h);
      }
    }
    if (nx) {
      nx.hidden = isPreview;
      if (!isPreview) nx.innerHTML = formatNextSolarEvent(new Date(), snap.loc);
    }
  }

  function refreshClockFormat(pop: Element): void {
    const snap = getSnapshot(previewDate ?? new Date());
    const times = snap.times;
    const day = solarDay(snap.date, snap.loc);
    const hint = pop.querySelector('.sc-hint');
    if (hint) hint.textContent = formatShortTime(new Date((day.start + day.end) / 2), use12h);
    const polar = getPolarDayState(snap.date, snap.loc, times);
    pop.querySelectorAll<HTMLElement>('[data-skyt]').forEach((el) => {
      const k = el.dataset.skyt as 'sunrise' | 'solarNoon' | 'sunset' | undefined;
      if (!k || !times[k]) return;
      if (polar === 'midnight-sun' && (k === 'sunrise' || k === 'sunset')) {
        el.textContent = msg.polarDay;
      } else if (polar === 'polar-night' && (k === 'sunrise' || k === 'sunset')) {
        el.textContent = msg.polarNight;
      } else {
        el.textContent = formatShortTime(times[k], use12h);
      }
    });
    const range = pop.querySelector<HTMLInputElement>('.sc-scrub input');
    range?.setAttribute('aria-valuetext', formatShortTime(previewDate ?? new Date(), use12h));
    const note = pop.querySelector('.sc-note');
    if (note) note.innerHTML = buildNoteHtml();
    updateSkyChips(pop, previewDate || new Date());
    tickButton();
    tickPopoverClock(pop);
    tickHover();
  }

  function applyClockFormat(format: ClockFormat, notifyHost: boolean): void {
    use12h = format === '12';
    if (keys) store.set(keys.clockFormat, format);
    const pop = isOpen ? popover.querySelector<HTMLElement>('.sc-pop') : null;
    if (pop) {
      pop.querySelectorAll<HTMLButtonElement>('[data-fmt]').forEach((x) => {
        x.setAttribute('aria-pressed', String((x.dataset.fmt === '12') === use12h));
      });
      refreshClockFormat(pop);
      if (pop.dataset.wc) {
        tickWorldList(pop);
        pop.querySelector('.sc-wm-shift input')?.dispatchEvent(new Event('input'));
      }
    } else {
      tickButton();
      tickHover();
    }
    if (notifyHost) {
      try {
        options.onClockFormatChange?.(format);
      } catch {
        /* isolate consumer callback errors */
      }
      host.dispatchEvent(
        new CustomEvent('skyclock:format', {
          bubbles: true,
          detail: { format },
        }),
      );
    }
  }

  let locationRequest = 0;
  function requestGeolocation(): void {
    const request = ++locationRequest;
    if (!allowGeolocation || options.location) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      notify(escHtml(msg.geoUnsupported));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (signal.aborted || request !== locationRequest) return;
        const loc = {
          name: msg.yourLocation,
          lat: Math.round(pos.coords.latitude * 10) / 10,
          lng: Math.round(pos.coords.longitude * 10) / 10,
        };
        if (keys) store.set(keys.location, JSON.stringify(loc));
        cachedLoc = { ...loc, tz: localTz, src: 'device' };
        updateButton();
        checkDynamicTransition(false);
        if (isOpen) {
          openPopover('sky');
        }
        notify(`${iconSvg('pin')} ${escHtml(msg.geoUsing)}`);
      },
      () => {
        if (!signal.aborted && request === locationRequest) {
          notify(escHtml(fmtMsg(msg.geoDenied, { name: getLocation().name })));
        }
      },
      { maximumAge: 36e5, timeout: 10000 },
    );
  }

  // Reverse the same animation on a rapid reopen so the panel never jumps to frame zero.
  let panelMotion: Animation | undefined;
  function movePanel(open: boolean): void {
    popover.inert = !open;
    if (prefersReducedMotion() || typeof popover.animate !== 'function') {
      panelMotion?.cancel();
      panelMotion = undefined;
      popover.hidden = !open;
      return;
    }
    if (panelMotion) {
      if ((panelMotion.playbackRate > 0) !== open) panelMotion.reverse();
      return;
    }
    const rise = popover.style.getPropertyValue('--sc-ay') === '100%' ? 6 : -6;
    const animation = popover.animate([
      { opacity: 0, transform: `translateY(${rise}px) scale(.95)` },
      { opacity: 1, transform: 'translateY(0) scale(1)' },
    ], { duration: 200, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'both' });
    panelMotion = animation;
    if (!open) {
      animation.currentTime = 200;
      animation.playbackRate = -1.5;
    }
    animation.onfinish = () => {
      if (panelMotion !== animation) return;
      popover.hidden = !isOpen;
      panelMotion = undefined;
      animation.cancel();
    };
  }

  function closePopover(restoreFocus = false): void {
    hideHover(true);
    if (!isOpen) return;
    isOpen = false;
    worldShift = 0;
    previewDate = null;
    extras.close();
    movePanel(false);
    btn.setAttribute('aria-expanded', 'false');
    cancelAnimationFrame(sweepRaf);
    sweeping = false;
    if (restoreFocus) {
      (lastFocusedEl || btn).focus();
    }
    lastFocusedEl = null;
    host.dispatchEvent(new CustomEvent('skyclock:close', { bubbles: true }));
  }

  function openPopover(forceTab?: SkyClockTab, selected: Date | null = null): void {
    hideHover(true);
    const retainedDetails = isOpen ? popover.querySelector('.sc-disclose')?.getAttribute('aria-expanded') : null;
    if (!isOpen && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      lastFocusedEl = document.activeElement;
    } else if (!isOpen) {
      lastFocusedEl = btn;
    }

    const savedTab = keys ? store.get(keys.tab) : null;
    const wanted = forceTab ?? savedTab;
    const initialTab = extras.tabs.find(k => k === wanted) ?? 'sky';
    extras.close();
    extras.refresh();
    cancelAnimationFrame(sweepRaf);
    cancelAnimationFrame(worldShiftRaf);
    previewDate = selected;
    worldShift = 0;
    activeTab = initialTab;
    popover.innerHTML = buildPopoverHtml(initialTab);
    popover.dataset.day = String(solarDay(new Date(), getLocation()).start);
    popover.hidden = false;
    popover.inert = false;
    popover.scrollTop = 0;
    isOpen = true;
    btn.setAttribute('aria-expanded', 'true');
    positionFloating(popover, 8, false);

    const pop = popover.querySelector<HTMLElement>('.sc-pop');
    if (!pop) return;

    const svg = pop.querySelector<SVGSVGElement>('.sc-sky-svg');
    const rng = pop.querySelector<HTMLInputElement>('.sc-scrub input');
    const backBtn = pop.querySelector<HTMLButtonElement>('[data-sky-now]');
    const hintEl = pop.querySelector<HTMLElement>('.sc-hint');
    const now = selected ?? new Date();
    if (backBtn && hintEl) {
      backBtn.hidden = !selected;
      hintEl.hidden = !!selected;
    }
    tickPopoverClock(pop);
    updateSkyChips(pop, now);
    paintSkySceneSvg(svg, getSnapshot(now), msg);
    sweeping = false;

    const more = pop.querySelector<HTMLElement>('.sc-more')!;
    const toggle = pop.querySelector<HTMLButtonElement>('.sc-disclose')!;
    const expand = (on: boolean) => {
      const height = more.offsetHeight;
      more.getAnimations?.().forEach(a => a.cancel());
      more.hidden = false;
      more.inert = !on;
      if (!prefersReducedMotion() && more.animate && toggle.dataset.ready) {
        const motion = more.animate([{height: height+'px', opacity: on ? 0 : 1},
          {height: (on ? more.scrollHeight : 0)+'px', opacity: on ? 1 : 0}], {duration:210,easing:'ease-out'});
        motion.onfinish = () => { more.hidden = more.inert; if (more.isConnected) positionFloating(popover, 8); };
      } else more.hidden = !on;
      toggle.dataset.ready = '1';
      toggle.setAttribute('aria-expanded', String(on));
      if (!on && previewDate) backBtn?.click();
      positionFloating(popover, 8);
    };
    expand(selected != null || (retainedDetails != null ? retainedDetails === 'true' : window.innerWidth > 480 && window.innerHeight > 700 && popover.scrollHeight <= window.innerHeight - 24));
    toggle.onclick = () => expand(more.inert);
    pop.querySelector<HTMLButtonElement>('.sc-close')!.onclick = () => closePopover(true);
    const picker = pop.querySelector<HTMLElement>('.sc-location');
    const place = pop.querySelector<HTMLButtonElement>('.sc-chip-l')!;
    if (picker) {
      const input = picker.querySelector('input')!;
      const results = picker.querySelector<HTMLElement>('.sc-options')!;
      const render = () => {
        const normalize = (value: string) => value.toLocaleLowerCase(activeLocale)
          .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o');
        const q = normalize(input.value.trim());
        const matches = translated.filter((city, i) => city.lat != null && city.lng != null &&
          [city.name, city.country, city.tz, catalog[i]!.name, catalog[i]!.country]
            .some(text => normalize(text).includes(q)));
        results.replaceChildren();
        for (const city of matches) {
          const choice = document.createElement('button');
          choice.type = 'button';
          choice.textContent = city.name + ' · ' + city.country;
          choice.onclick = () => {
            locationRequest++;
            cachedLoc = { id: city.id, name: city.name, tz: city.tz, lat: city.lat!, lng: city.lng!, src: 'device' };
            if (keys) store.set(keys.location, JSON.stringify({ ...cachedLoc, name: catalog.find(c => c.id === city.id)!.name }));
            updateButton();
            checkDynamicTransition(false);
            openPopover('sky');
            popover.querySelector<HTMLButtonElement>('.sc-chip-l')?.focus();
          };
          results.append(choice);
        }
        if (!matches.length) results.textContent = msg.noCityMatches;
      };
      place.onclick = () => {
        picker.hidden = !picker.hidden;
        place.setAttribute('aria-expanded', String(!picker.hidden));
        if (!picker.hidden) { render(); input.focus(); }
      };
      input.oninput = render;
      input.onkeydown = e => {
        const first = results.querySelector('button');
        if (e.key === 'Enter') { e.preventDefault(); first?.click(); }
        if (e.key === 'ArrowDown') { e.preventDefault(); first?.focus(); }
      };
      picker.onkeydown = e => {
        if (e.key === 'Escape') { e.stopPropagation(); place.click(); place.focus(); }
      };
    }

    // Theme mode radio group
    const modeBtns = [...pop.querySelectorAll<HTMLButtonElement>('[data-theme-mode]')];
    const pickMode = (b: HTMLButtonElement) => {
      const m = b.dataset.themeMode as ThemeMode | undefined;
      if (!m) return;
      applyTheme(m, true);
      modeBtns.forEach((other) => {
        const on = other === b;
        other.setAttribute('aria-checked', String(on));
        other.tabIndex = on ? 0 : -1;
      });
      const note = pop.querySelector('.sc-note');
      if (note) note.innerHTML = buildNoteHtml();
    };
    modeBtns.forEach((b, i) => {
      b.addEventListener('click', () => pickMode(b));
      b.addEventListener('keydown', (e) => {
        const delta =
          e.key === 'ArrowRight' || e.key === 'ArrowDown'
            ? activeDir === 'rtl' && e.key === 'ArrowRight'
              ? -1
              : 1
            : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
              ? activeDir === 'rtl' && e.key === 'ArrowLeft'
                ? 1
                : -1
              : 0;
        if (!delta) return;
        e.preventDefault();
        const nextBtn = modeBtns[(i + delta + modeBtns.length) % modeBtns.length]!;
        nextBtn.focus();
        pickMode(nextBtn);
      });
    });

    // 24h scrubber
    if (rng && backBtn && hintEl) {
      rng.addEventListener('input', () => {
        cancelAnimationFrame(sweepRaf);
        sweeping = false;
        const d = new Date(solarDay(now, getLocation()).start + Number(rng.value) * 60000);
        if (hasCalendar) worldShift = 0;
        previewDate = d;
        paintSkySceneSvg(svg, getSnapshot(d), msg);
        updateSkyChips(pop, d);
        rng.setAttribute('aria-valuetext', formatShortTime(d, use12h));
        backBtn.hidden = false;
        hintEl.hidden = true;
      });
      backBtn.addEventListener('click', () => {
        if (selected) {
          openPopover('sky');
          return;
        }
        const from = previewDate || new Date();
        const to = new Date();
        previewDate = null;
        backBtn.hidden = true;
        hintEl.hidden = false;
        rng.value = String(Math.floor((+to - solarDay(to, getLocation()).start) / 60000));
        rng.setAttribute('aria-valuetext', formatShortTime(to, use12h));
        sweeping = true;
        sweepScene(svg, from, to, 900, () => {
          sweeping = false;
        });
        updateSkyChips(pop, to);
      });
    }

    // Geolocation buttons
    pop.addEventListener('click', (e) => {
      const t = e.target as Element | null;
      if (t?.closest('[data-sky-locate]')) {
        requestGeolocation();
      } else if (t?.closest('[data-sky-forget]')) {
        locationRequest++;
        if (keys) store.remove(keys.location);
        cachedLoc = null;
        updateButton();
        checkDynamicTransition(false);
        openPopover('sky');
        popover.querySelector<HTMLButtonElement>('.sc-chip-l')?.focus();
      }
    });

    // 12h / 24h segmented toggle
    pop.querySelectorAll<HTMLButtonElement>('[data-fmt]').forEach((b) => {
      b.addEventListener('click', () => {
        applyClockFormat(b.dataset.fmt === '12' ? '12' : '24', true);
      });
    });

    if (hasTabs) {
      const tabs = [...pop.querySelectorAll<HTMLButtonElement>('[data-sktab]')];
      const pill = pop.querySelector<HTMLElement>('.sc-pill');
      const showTab = (k: SkyClockTab, animate: boolean) => {
        if (animate && k === activeTab) return;
        if (hasCalendar && worldShift && (k === 'sky' || k === 'calendar')) {
          openPopover(k, getWorldTime());
          return;
        }
        if (!animate && pill) {
          pill.style.transition = 'none';
          requestAnimationFrame(() => { pill.style.transition = ''; });
        }
        if ((k === 'sky' || k === 'world') && !previewDate &&
            popover.dataset.day !== String(solarDay(new Date(), getLocation()).start)) {
          openPopover(k);
          return;
        }
        const forward = extras.tabs.indexOf(k) > extras.tabs.indexOf(activeTab);
        activeTab = k;
        popover.scrollTop = 0;
        tabs.forEach((t) => {
          const on = t.dataset.sktab === k;
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
        });
        pop.querySelectorAll<HTMLElement>(':scope > .sc-panel').forEach((p) => {
          const on = p.id === `${uid}-p-${k}`;
          p.hidden = !on;
          if (on) void extras.show(k, p, previewDate);
          p.classList.remove('sc-in', 'sc-l', 'sc-r');
          if (on && animate && !prefersReducedMotion()) {
            void p.offsetWidth;
            p.classList.add('sc-in', forward !== (activeDir === 'rtl') ? 'sc-r' : 'sc-l');
          }
        });
        const fmt = pop.querySelector<HTMLElement>('.sc-fmt')!;
        if (k === 'world') pop.querySelector('.sc-wm-shift')!.prepend(fmt);
        else pop.querySelector('.sc-clock')!.append(fmt);
        if (keys) store.set(keys.tab, k);
        if (k === 'world') {
          if (!pop.dataset.wc) {
            pop.dataset.wc = '1';
            wireWorldPanel(pop);
          } else {
            const shift = pop.querySelector<HTMLInputElement>('.sc-wm-shift input')!;
            shift.value = String(worldShift);
            shift.dispatchEvent(new Event('input'));
          }
          renderWorldList(pop);
          void ensureWorldMap(pop);
        }
        positionFloating(popover, 8, false);
      };

      tabs.forEach((t, i) => {
        t.addEventListener('click', () => showTab(t.dataset.sktab as SkyClockTab, true));
        t.addEventListener('keydown', (e) => {
          const delta =
            e.key === 'ArrowRight'
              ? activeDir === 'rtl'
                ? -1
                : 1
              : e.key === 'ArrowLeft'
                ? activeDir === 'rtl'
                  ? 1
                  : -1
                : 0;
          if (!delta) return;
          e.preventDefault();
          const next = tabs[(i + delta + tabs.length) % tabs.length]!;
          next.focus();
          showTab(next.dataset.sktab as SkyClockTab, true);
        });
      });

      showTab(initialTab, false);
    }

    // Move keyboard focus into the dialog cleanly
    const activeTabBtn = hasTabs
      ? pop.querySelector<HTMLButtonElement>('.sc-tab[aria-selected="true"]')
      : null;
    const focusTarget =
      activeTabBtn ||
      pop.querySelector<HTMLButtonElement>('.sc-mode[aria-checked="true"]') ||
      getFocusableElements(pop)[0];
    focusTarget?.focus({ preventScroll: true });

    if (retainedDetails == null) {
      movePanel(true);
      host.dispatchEvent(new CustomEvent('skyclock:open', { bubbles: true, detail: { tab: initialTab } }));
    }
  }

  /* ---- Wire global & trigger events ---- */
  btn.addEventListener(
    'click',
    (e) => {
      e.stopPropagation();
      if (isOpen) closePopover();
      else openPopover();
    },
    { signal },
  );

  btn.addEventListener(
    'mouseenter',
    () => {
      window.clearTimeout(hoverTimer);
      hoverTimer = window.setTimeout(showHover, 260);
    },
    { signal },
  );
  btn.addEventListener(
    'mouseleave',
    () => {
      window.clearTimeout(hoverTimer);
      hoverTimer = window.setTimeout(() => hideHover(false), 90);
    },
    { signal },
  );
  btn.addEventListener(
    'focus',
    () => {
      if (btn.matches(':focus-visible')) {
        window.clearTimeout(hoverTimer);
        hoverTimer = window.setTimeout(showHover, 200);
      }
    },
    { signal },
  );
  btn.addEventListener('blur', () => hideHover(false), { signal });

  window.addEventListener('scroll', () => hideHover(true), { passive: true, signal });
  window.addEventListener(
    'resize',
    () => {
      if (isOpen) positionFloating(popover, 8, false);
    },
    { signal },
  );

  document.addEventListener(
    'click',
    (e) => {
      const targetNode = e.target as Node | null;
      if (isOpen && targetNode && !popover.contains(targetNode) && !btn.contains(targetNode)) {
        closePopover();
      }
    },
    { signal, capture: true },
  );

  document.addEventListener(
    'keydown',
    (e) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        closePopover(true);
        return;
      }
      if (e.key === 'Tab') {
        const focusables = getFocusableElements(popover);
        if (!focusables.length) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (!active || active === first || !popover.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !popover.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    },
    { signal },
  );

  document.addEventListener(
    'visibilitychange',
    () => {
      window.clearTimeout(clockTimer);
      window.clearTimeout(secondsTimer);
      if (document.hidden) return;
      const zone = getLocalTimeZone();
      if (localTz !== zone) {
        localTz = zone;
        if (cachedLoc?.src === 'device' && !cachedLoc.id) cachedLoc.tz = zone;
        else if (cachedLoc?.src !== 'device') cachedLoc = null;
      }
      cachedTzInfo = null;
      tickClock();
      scheduleSeconds();
    },
    { signal },
  );

  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener(
      'change',
      () => {
        if (currentMode === 'system') applyTheme('system', false);
      },
      { signal },
    );
  }

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (isOpen) positionFloating(popover, 8, false);
    });
    resizeObserver.observe(popover);
  }

  // Align to wall time. Only the visible hover clock shows seconds.
  let secondsTimer = 0;
  let clockTimer = 0;
  function scheduleSeconds(): void {
    if (document.hidden || !hoverOpen || signal.aborted) return;
    secondsTimer = window.setTimeout(() => {
      tickHover();
      scheduleSeconds();
    }, 1000 - Date.now() % 1000);
  }

  function scheduleClock(): void {
    if (document.hidden || signal.aborted) return;
    clockTimer = window.setTimeout(tickClock, 30_000 - Date.now() % 30_000);
  }

  function tickClock(): void {
    if (document.hidden || signal.aborted) return;
    scheduleClock();
    tickButton();

    const pop = isOpen ? popover.querySelector<HTMLElement>('.sc-pop') : null;
    const worldVisible = Boolean(
      pop && pop.dataset.wc && enableWorldClock && !pop.querySelector<HTMLElement>(`#${uid}-p-world`)?.hidden,
    );
    if (pop) tickPopoverClock(pop);
    if (pop && worldVisible) {
      tickWorldList(pop);
      if (worldSug.length) renderWorldSuggestions(pop);
    }

    if (pop && worldVisible && worldMapModule && enableWorldMap) {
      worldMapModule.paintWorldMap(pop, getWorldTime(), use12h, msg);
    }
    paintSkySceneSvg(btn.querySelector<SVGSVGElement>('.sc-sky-svg'), getSnapshot(), msg);
    checkDynamicTransition();
    extras.refresh();
    if (pop && !previewDate && (activeTab === 'sky' || activeTab === 'world') && popover.dataset.day !== String(solarDay(new Date(), getLocation()).start)) {
      openPopover(worldVisible ? 'world' : 'sky');
      return;
    }
    if (pop && !previewDate && !sweeping) {
      paintSkySceneSvg(pop.querySelector<SVGSVGElement>('.sc-sky-svg'), getSnapshot(), msg);
      updateSkyChips(pop, new Date());
      const note = pop.querySelector('.sc-note');
      if (note && currentMode === 'dynamic') note.innerHTML = buildNoteHtml();
    }
  }
  scheduleClock();

  let requestedLocale = options.locale;
  let requestedDir = options.dir;
  function setLocale(locale?: string, dir?: SkyClockOptions['dir']) {
    requestedLocale = locale;
    requestedDir = dir;
    ({ code: activeLocale, dir: activeDir, messages: msg } = resolveLocaleConfig(locale, dir, options.messages));
    modeMeta = getModes();
    phaseLabel = msg.phaseLabels;
    translated = catalog.map(displayCity);
    cachedTzInfo = null;
    if (cachedLoc?.src === 'device') {
      const id = cachedLoc.id;
      cachedLoc.name = translated.find(c => c.id === id)?.name ?? msg.yourLocation;
    } else cachedLoc = null;
    if (worldList) worldList = worldList.map(c => {
      const known = translated.find(x => x.id === c.id);
      return known ? { ...c, name: known.name, country: known.country } : c;
    });
    for (const node of [root, hoverEl, popover, statusEl]) applySurfaceMeta(node);
    hideHover(true);
    updateButton();
    if (isOpen) {
      openPopover(activeTab, previewDate);
    }
  }
  onPackRegistered(code => {
    if (code === normalizeBaseLocale(requestedLocale || document.documentElement.lang || navigator.language)) {
      setLocale(requestedLocale, requestedDir);
    }
  }, signal);

  // Initial paint & theme sync
  applyTheme(currentMode, false);

  return {
    setLocale,
    getMode: () => currentMode,
    getResolvedTheme: () => currentResolved,
    setMode: (mode, opts) => {
      applyTheme(mode, opts?.animate ?? false);
      const pop = isOpen ? popover.querySelector('.sc-pop') : null;
      if (pop) {
        pop.querySelectorAll<HTMLButtonElement>('[data-theme-mode]').forEach((b) => {
          const on = b.dataset.themeMode === currentMode;
          b.setAttribute('aria-checked', String(on));
          b.tabIndex = on ? 0 : -1;
        });
        const note = pop.querySelector('.sc-note');
        if (note) note.innerHTML = buildNoteHtml();
      }
    },
    getClockFormat: () => (use12h ? '12' : '24'),
    setClockFormat: (format) => applyClockFormat(format, false),
    open: (tab) => openPopover(tab),
    close: () => closePopover(),
    refresh: () => {
      updateButton();
      checkDynamicTransition(false);
    },
    destroy: () => {
      extras.close();
      life.abort();
      resizeObserver?.disconnect();
      panelMotion?.cancel();
      window.clearTimeout(clockTimer);
      window.clearTimeout(secondsTimer);
      window.clearTimeout(noticeTimer);
      window.clearTimeout(hoverTimer);
      cancelAnimationFrame(sweepRaf);
      cancelAnimationFrame(worldShiftRaf);
      popover.remove();
      hoverEl.remove();
      root.remove();
    },
  };
}
