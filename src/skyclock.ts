import {
  buildMoonLitPath,
  getDayPart,
  getMoonPhaseName,
  getSkySnapshot,
  getSunAltitudeDeg,
  getSunPhaseCategory,
  getSunTimes,
  resolveDynamicTheme,
} from './astronomy';
import {
  CURATED_CITIES,
  formatClockParts,
  formatShortTime,
  getLocalTimeZone,
  getRelativeZone,
  getTimeZoneInfo,
  inferLocationFromTimeZone,
  isoDay,
  isValidTimeZone,
  resolveDefaultCities,
  searchCities,
} from './cities';
import { escHtml, iconSvg } from './icons';
import { rollText } from './odometer';
import { buildScrubberGradient, buildSkySceneSvg, paintSkySceneSvg } from './scene';
import { createStorage } from './storage';
import { applyThemeToElement, getSystemTheme } from './theme';
import type {
  CityEntry,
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
let cachedShortDateDay = '';
let cachedShortDateText = '';
let cachedLongDateDay = '';
let cachedLongDateText = '';

function getFormattedShortDate(now: Date): string {
  const key = isoDay(now);
  if (key !== cachedShortDateDay) {
    cachedShortDateDay = key;
    cachedShortDateText = now
      .toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
      .replace(',', '');
  }
  return cachedShortDateText;
}

function getFormattedLongDate(now: Date): string {
  const key = isoDay(now);
  if (key !== cachedLongDateDay) {
    cachedLongDateDay = key;
    cachedLongDateText = now.toLocaleDateString(undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
  return cachedLongDateText;
}

const PHASE_ICON: Record<SunPhase, IconName> = {
  day: 'sun',
  tw: 'sunset',
  night: 'moon',
  na: 'clock',
};

const PHASE_LABEL: Record<SunPhase, string> = {
  day: 'Daytime',
  tw: 'Twilight',
  night: 'Night',
  na: 'No location',
};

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

  const { keys, adapter: store } = createStorage(options.storagePrefix, options.storageKey);

  const modes: ThemeMode[] = [...(follow ? (['auto'] as const) : []), 'system', 'light', 'dark', 'dynamic'];
  const modeMeta: Record<ThemeMode, [string, IconName, string]> = {
    auto: [follow?.label || 'Default', follow?.icon || 'branch', follow?.hint || 'App default'],
    system: ['System', 'monitor', 'Follows this device'],
    light: ['Light', 'sun', 'Always light'],
    dark: ['Dark', 'moon', 'Always dark'],
    dynamic: ['Dynamic', 'sunrise', 'Sunrise to sunset'],
  };

  const life = new AbortController();
  const { signal } = life;

  const localTz = getLocalTimeZone();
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

  function applySurfaceMeta(el: HTMLElement): void {
    if (extraClasses.length) el.classList.add(...extraClasses);
    if (glassTint) el.dataset.scTint = glassTint;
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

  function getLocation(): SkyLocation {
    if (options.location && Number.isFinite(options.location.lat) && Number.isFinite(options.location.lng)) {
      return {
        name: options.location.name,
        lat: options.location.lat,
        lng: options.location.lng,
        src: 'custom',
      };
    }
    if (cachedLoc) return cachedLoc;
    if (keys) {
      try {
        const raw = JSON.parse(store.get(keys.location) || 'null');
        if (raw && Number.isFinite(raw.lat) && Number.isFinite(raw.lng)) {
          cachedLoc = {
            name: String(raw.name || 'Your location'),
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
    cachedLoc = inferLocationFromTimeZone(localTz);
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
      syncSurfaceTheme(resolved);
      if (manageDocument) {
        applyThemeToElement(themeTarget, mode, resolved, {
          themeAttribute: options.themeAttribute,
          darkClass: options.darkClass,
        });
      }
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
  }

  function checkDynamicTransition(announce = true): void {
    if (currentMode !== 'dynamic' && currentMode !== 'auto') return;
    const want = resolveThemeFor(currentMode);
    if (want === currentResolved) return;
    applyTheme(currentMode, true);
    if (currentMode === 'dynamic' && announce) {
      const locName = getLocation().name;
      const msg =
        want === 'dark'
          ? `${iconSvg('moon')} The sun has set in ${escHtml(locName)}. Switched to dark.`
          : `${iconSvg('sun')} The sun is up in ${escHtml(locName)}. Switched to light.`;
      notify(msg);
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
        }));
    } else {
      worldList = resolveDefaultCities(options.defaultCities, catalog);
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
          name,
          country,
          tz,
          lat,
          lng,
          pin: Boolean(pin),
        })),
      ),
    );
  }

  function getHereEntry(): CityEntry {
    const loc = getLocation();
    const match = catalog.find((c) => c.tz === localTz && c.name === loc.name);
    return {
      id: 'here',
      name: loc.name,
      country: match?.country || localTz || 'Local time',
      tz: localTz,
      lat: loc.lat,
      lng: loc.lng,
    };
  }

  function getWorldTime(): Date {
    return new Date(Date.now() + worldShift * 6e4);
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

    floating.style.left = `${Math.round(left)}px`;
    floating.style.top = `${Math.round(top)}px`;
    floating.style.right = 'auto';

    if (isTooltip) {
      const btnCenterX = r.left + r.width / 2;
      const arrowX = Math.max(18, Math.min(fw - 18, btnCenterX - left));
      floating.style.setProperty('--sc-ax', `${Math.round(arrowX)}px`);
      floating.classList.toggle('sc-above', placedAbove);
    }
  }

  /* ---- Header Button ---- */
  function tickButton(): void {
    const now = new Date();
    const tz = cachedTzInfo ?? (cachedTzInfo = getTimeZoneInfo(now, localTz));
    const k = formatClockParts(now, undefined, false, use12h);
    rollText(btn.querySelector('.sc-hm'), k.t, prefersReducedMotion());

    const ap = btn.querySelector('.sc-ap');
    if (ap && ap.textContent !== k.ap) ap.textContent = k.ap;

    const shortDate = getFormattedShortDate(now);
    const dtStr = `${shortDate} · ${tz.abbr}`;
    const dtEl = btn.querySelector('.sc-dt');
    if (dtEl && dtEl.textContent !== dtStr) dtEl.textContent = dtStr;

    const modeName = modeMeta[currentMode][0];
    const resolvedSuffix =
      currentMode === 'system' || currentMode === 'dynamic' || currentMode === 'auto'
        ? ` (${currentResolved} now)`
        : '';
    const srText = `, theme: ${modeName}${resolvedSuffix}. Local time, sun and moon.`;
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
    paintSkySceneSvg(btn.querySelector<SVGSVGElement>('.sc-sky-svg'), getSnapshot());
    const badge = btn.querySelector('.sc-badge');
    if (badge) badge.innerHTML = iconSvg(modeMeta[currentMode][1]);
    btn.dataset.mode = currentMode;
    tickButton();
  }

  /* ---- Hover Tooltip ---- */
  function formatNextSolarEvent(now: Date, loc: SkyLocation): string {
    const today = getSunTimes(now, loc);
    const tomorrow = getSunTimes(new Date(now.getTime() + 864e5), loc);
    const candidates: Array<['Sunrise' | 'Sunset', Date]> = [
      ['Sunrise', today.sunrise],
      ['Sunset', today.sunset],
      ['Sunrise', tomorrow.sunrise],
    ];
    const next = candidates.find(([, d]) => !Number.isNaN(d.getTime()) && d > now);
    if (!next) return '';
    const mins = Math.round((next[1].getTime() - now.getTime()) / 6e4);
    const hrs = Math.floor(mins / 60);
    return `${iconSvg(next[0] === 'Sunset' ? 'sunset' : 'sunrise')}${next[0]} in ${hrs ? `${hrs} h ` : ''}${mins % 60} min`;
  }

  function buildHoverHtml(): string {
    const now = new Date();
    const snap = getSnapshot(now);
    const tz = cachedTzInfo ?? (cachedTzInfo = getTimeZoneInfo(now, localTz));
    const phase = getSunPhaseCategory(snap.sunAlt);
    const pins = enableWorldClock ? loadWorldClocks().filter((c) => c.pin).slice(0, 6) : [];

    const worldSection = !enableWorldClock
      ? ''
      : pins.length
        ? `<div class="sc-h-list">${pins
            .map((c, i) => {
              const rel = getRelativeZone(now, c.tz);
              const sun = getCitySunPhase(c, now);
              return `<div class="sc-h-row" style="--i:${i}"><span class="sc-dn sc-dn-${sun}">${iconSvg(PHASE_ICON[sun])}</span><span class="sc-h-nm">${escHtml(c.name)}<small>${escHtml(rel.day)} · ${escHtml(rel.off)}</small></span><span class="sc-h-t"><span class="sc-odo"></span><small class="sc-wc-ap"></small></span></div>`;
            })
            .join('')}</div>`
        : '<p class="sc-h-empty">Add world clocks in the <b>World clock</b> tab to pin them here.</p>';

    return `<div class="sc-h-head"><span class="sc-h-ico sc-h-ico-${phase}">${iconSvg(PHASE_ICON[phase])}</span>
      <div class="sc-h-main"><div class="sc-h-time"><span class="sc-odo"></span><small class="sc-wc-ap"></small></div><div class="sc-h-date">${escHtml(
        getFormattedLongDate(now),
      )}</div><div class="sc-h-tz">${escHtml(snap.loc.name)} · ${escHtml(tz.long || tz.abbr)} · ${escHtml(tz.utc)}</div></div></div>
      ${worldSection}
      <div class="sc-h-foot"><span>${formatNextSolarEvent(now, snap.loc)}</span><span>${escHtml(modeMeta[currentMode][0])} theme</span></div>`;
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
  }

  function hideHover(immediate = false): void {
    window.clearTimeout(hoverTimer);
    if (!hoverOpen) return;
    hoverOpen = false;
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
      paintSkySceneSvg(svg, getSnapshot(to));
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
      paintSkySceneSvg(svg, getSnapshot(new Date(a + (b - a) * easeOutCubic(k))));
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
    const rel = isHere ? null : getRelativeZone(date, city.tz);
    return `<li class="sc-wc-row${isHere ? ' sc-wc-here' : ''}" data-id="${escHtml(city.id)}" style="--i:${idx}">
      <span class="sc-dn sc-dn-${sun}" title="${PHASE_LABEL[sun]}">${iconSvg(PHASE_ICON[sun])}</span>
      <span class="sc-wc-nm"><b>${escHtml(city.name)}</b><small>${
        isHere
          ? `${escHtml(city.country)} · you are here`
          : `${escHtml(rel?.day)} · ${escHtml(rel?.off)}`
      }</small></span>
      <span class="sc-wc-t"><span class="sc-odo"></span><small class="sc-wc-ap"></small></span>
      ${
        isHere
          ? '<span class="sc-wc-badge">Here</span>'
          : `<span class="sc-wc-act"><button type="button" class="sc-wc-pin" data-wc-pin aria-pressed="${Boolean(
              city.pin,
            )}" title="${city.pin ? 'Shown in' : 'Hidden from'} the header time hover" aria-label="Show ${escHtml(
              city.name,
            )} in the header time hover">${iconSvg(
              city.pin ? 'eye' : 'eye-off',
            )}</button><button type="button" class="sc-wc-del" data-wc-del title="Remove ${escHtml(
              city.name,
            )}" aria-label="Remove ${escHtml(city.name)}">${iconSvg('x')}</button></span>`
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
        dn.setAttribute('title', PHASE_LABEL[phase]);
      }

      if (i > 0) {
        const rel = getRelativeZone(d, c.tz);
        const sm = li.querySelector('.sc-wc-nm small');
        const txt = `${rel.day} · ${rel.off}`;
        if (sm && sm.textContent !== txt) sm.textContent = txt;
      }
    });
  }

  function renderWorldSuggestions(pop: Element): void {
    const box = pop.querySelector<HTMLElement>('.sc-wc-sug');
    const inp = pop.querySelector<HTMLInputElement>('.sc-wc-search input');
    if (!box || !inp) return;
    const now = new Date();
    if (!worldSug.length) {
      const q = inp.value.trim();
      inp.removeAttribute('aria-activedescendant');
      box.innerHTML = q
        ? '<li class="sc-wc-none" role="option" aria-disabled="true">No city or time zone matches</li>'
        : '';
      box.hidden = !q;
      inp.setAttribute('aria-expanded', String(Boolean(q)));
      return;
    }
    box.innerHTML = worldSug
      .map((c, i) => {
        const k = formatClockParts(now, c.tz, false, use12h);
        const rel = getRelativeZone(now, c.tz);
        return `<li role="option" id="${uid}-wcs-${i}" data-i="${i}" aria-selected="${i === worldSel}"><b>${escHtml(
          c.name,
        )}</b><span>${escHtml(c.country)}${c.lat == null ? ' · time zone' : ''}</span><em>${escHtml(k.t)}${
          k.ap ? ` ${k.ap}` : ''
        }<small>${escHtml(rel.off)}</small></em></li>`;
      })
      .join('');
    box.hidden = false;
    inp.setAttribute('aria-expanded', 'true');
    if (worldSel >= 0) {
      inp.setAttribute('aria-activedescendant', `${uid}-wcs-${worldSel}`);
    } else {
      inp.removeAttribute('aria-activedescendant');
    }
  }

  function addWorldClock(pop: Element, city: CityEntry | undefined): void {
    if (!city) return;
    const list = loadWorldClocks();
    if (list.length >= 12) {
      notify('Up to 12 world clocks. Remove one to add another.');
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
      box.innerHTML = worldMapModule.buildWorldMapSvg(`${uid}-wm`, catalog);
      box.dataset.state = 'ready';
      worldMapModule.paintWorldMap(pop, getWorldTime(), use12h);
      worldMapModule.renderWorldMapPins(pop, [getHereEntry(), ...loadWorldClocks()]);
      const pinsGroup = box.querySelector('.sc-wm-pins');
      pinsGroup?.addEventListener('mouseover', (e) => {
        const pin = (e.target as Element | null)?.closest<SVGElement>('.sc-wm-pin');
        highlightCity(pop, pin?.dataset.id || null);
      });
      pinsGroup?.addEventListener('mouseleave', () => highlightCity(pop, null));
    } catch {
      worldMapPromise = null;
      box.dataset.state = 'error';
      box.innerHTML = `<div class="sc-wm-msg">${iconSvg('globe')}<span>The map couldn't load. Your world clocks still work.</span></div>`;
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
        };
        if (prefersReducedMotion()) {
          commitDelete();
        } else {
          li.classList.add('sc-wc-out');
          window.setTimeout(commitDelete, 220);
        }
      } else if (target?.closest('[data-wc-pin]')) {
        if (!city.pin && list.filter((x) => x.pin).length >= 6) {
          notify('Up to 6 clocks can be pinned in the hover card.');
          return;
        }
        city.pin = !city.pin;
        saveWorldClocks();
        const pinBtn = target.closest<HTMLButtonElement>('[data-wc-pin]');
        if (pinBtn) {
          pinBtn.setAttribute('aria-pressed', String(city.pin));
          pinBtn.innerHTML = iconSvg(city.pin ? 'eye' : 'eye-off');
          pinBtn.title = `${city.pin ? 'Shown in' : 'Hidden from'} the header time hover`;
        }
      }
    });

    ul.addEventListener('mouseover', (e) => {
      const row = (e.target as Element | null)?.closest<HTMLElement>('.sc-wc-row');
      highlightCity(pop, row?.dataset.id || null);
    });
    ul.addEventListener('mouseleave', () => highlightCity(pop, null));

    inp.addEventListener('input', () => {
      const existing = new Set(loadWorldClocks().map((c) => c.id));
      worldSug = searchCities(inp.value, existing, catalog);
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
      window.setTimeout(() => {
        if (!pop.contains(document.activeElement)) {
          box.hidden = true;
          inp.setAttribute('aria-expanded', 'false');
        }
      }, 120);
    });

    box.addEventListener('mousedown', (e) => {
      const li = (e.target as Element | null)?.closest<HTMLElement>('li[data-i]');
      if (li) {
        e.preventDefault();
        addWorldClock(pop, worldSug[Number(li.dataset.i)]);
      }
    });

    const showShift = () => {
      const m = worldShift;
      const abs = Math.abs(m);
      const k = formatClockParts(getWorldTime(), undefined, false, use12h);
      const hrs = Math.floor(abs / 60);
      const mins = abs % 60;
      lab.innerHTML = m
        ? `${m > 0 ? '+' : '−'}${hrs} h${mins ? ` ${mins} m` : ''} <span>· ${escHtml(k.t)}${k.ap ? ` ${k.ap}` : ''} here</span>`
        : 'Now';
      nowBtn.hidden = !m;
      rng.setAttribute('aria-valuetext', m ? lab.textContent || 'Shifted' : 'Now');
    };

    rng.addEventListener('input', () => {
      worldShift = Number(rng.value);
      showShift();
      cancelAnimationFrame(worldShiftRaf);
      worldShiftRaf = requestAnimationFrame(() => {
        tickWorldList(pop);
        if (worldMapModule && enableWorldMap) {
          worldMapModule.paintWorldMap(pop, getWorldTime(), use12h);
        }
      });
    });

    nowBtn.addEventListener('click', () => {
      worldShift = 0;
      rng.value = '0';
      showShift();
      tickWorldList(pop);
      if (worldMapModule && enableWorldMap) {
        worldMapModule.paintWorldMap(pop, getWorldTime(), use12h);
      }
    });

    worldShift = 0;
    showShift();
  }

  function buildWorldPanelHtml(): string {
    const sugId = `${uid}-wc-sug`;
    const mapHtml = enableWorldMap
      ? `<div class="sc-wm-wrap"><div class="sc-wm" style="aspect-ratio:400/${mapHeight}"><div class="sc-wm-skel">${iconSvg('globe')}Loading world map…</div></div>
          <span class="sc-wm-chip"></span><span class="sc-wm-leg"><i class="sc-leg-d"></i>Day<i class="sc-leg-t"></i>Twilight<i class="sc-leg-n"></i>Night</span></div>`
      : '';
    return `${mapHtml}
      <div class="sc-wm-shift"><div class="sc-wm-shh"><span>${iconSvg('clock')}<b class="sc-wm-shv">Now</b></span><button type="button" class="sc-link-btn" data-wc-now hidden>${iconSvg('refresh')}Back to now</button></div>
        <input type="range" min="-720" max="720" step="15" value="0" aria-label="Shift the time to plan across time zones"><div class="sc-wm-ticks"><span>−12 h</span><span>Shift time to plan a call</span><span>+12 h</span></div></div>
      <ul class="sc-wc-list" aria-label="World clocks"></ul>
      <div class="sc-wc-add"><ul class="sc-wc-sug" id="${sugId}" role="listbox" aria-label="Cities and time zones" hidden></ul>
        <label class="sc-wc-search">${iconSvg('search')}<input type="text" placeholder="Add a city or time zone…" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="${sugId}" aria-autocomplete="list" aria-label="Add a city or time zone"></label></div>`;
  }

  /* ---- Sky Panel & Popover ---- */
  function buildNoteHtml(): string {
    const snap = getSnapshot();
    const loc = snap.loc;
    const t = snap.times;
    const lead =
      currentMode === 'auto'
        ? follow?.note?.() ||
          `<b>${escHtml(modeMeta.auto[0])}:</b> ${escHtml(modeMeta.auto[2])} (${currentResolved} now).`
        : currentMode === 'dynamic'
          ? `<b>Dynamic:</b> light from sunrise (${formatShortTime(t.sunrise, use12h)}) to sunset (${formatShortTime(t.sunset, use12h)}), dark at night. Switches automatically.`
          : currentMode === 'system'
            ? `<b>System:</b> follows your device's light / dark setting (${currentResolved} now).`
            : `<b>${escHtml(modeMeta[currentMode][0])}:</b> stays ${currentMode} all day.`;

    let where: string;
    if (!allowGeolocation || loc.src === 'custom') {
      where = escHtml(loc.name);
    } else if (loc.src === 'device') {
      where = `your location (${loc.lat}, ${loc.lng}) · <button type="button" class="sc-link-btn" data-sky-forget>Use time zone instead</button>`;
    } else {
      where = `${escHtml(loc.name)}${
        loc.src === 'tz' ? ', from your time zone' : ' (estimated from your UTC offset)'
      } · <button type="button" class="sc-link-btn" data-sky-locate>${iconSvg('locate')}Use my location</button>`;
    }
    return `${lead}<span class="sc-where">${iconSvg('pin')}Sun and moon for ${where}. Calculated locally in your browser.</span>`;
  }

  function buildPopoverHtml(initialTab: SkyClockTab): string {
    const now = new Date();
    const snap = getSnapshot(now);
    const tz = cachedTzInfo ?? (cachedTzInfo = getTimeZoneInfo(now, localTz));
    const t = snap.times;
    const minsOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes();
    const trk = buildScrubberGradient(now, snap.loc.lat, snap.loc.lng);
    const tick = (key: 'sunrise' | 'solarNoon' | 'sunset', icon: IconName, label: string) => {
      const d = t[key];
      if (Number.isNaN(d.getTime())) return '';
      return `<span style="left:${((minsOfDay(d) / 1440) * 100).toFixed(1)}%" title="${label}">${iconSvg(icon)}<em data-skyt="${key}">${formatShortTime(d, use12h)}</em></span>`;
    };
    const daylightMins =
      !Number.isNaN(t.sunrise.getTime()) && !Number.isNaN(t.sunset.getTime())
        ? Math.round((t.sunset.getTime() - t.sunrise.getTime()) / 6e4)
        : null;
    const moonIco = `<svg class="sc-moonico" viewBox="-8 -8 16 16" aria-hidden="true"><circle r="6.5"/><path d="${buildMoonLitPath(6.5, snap.frac)}" transform="rotate(${snap.phase < 0.5 ? 0 : 180})"/></svg>`;

    const tab: SkyClockTab = enableWorldClock && initialTab === 'world' ? 'world' : 'sky';
    const tabBtn = (k: SkyClockTab, icon: IconName, label: string, extra = '') =>
      `<button type="button" role="tab" class="sc-tab" id="${uid}-t-${k}" aria-controls="${uid}-p-${k}" aria-selected="${tab === k}" tabindex="${tab === k ? 0 : -1}" data-sktab="${k}">${iconSvg(icon)}${label}${extra}</button>`;

    const tabsHtml = enableWorldClock
      ? `<div class="sc-tl" role="tablist" aria-label="Views"><span class="sc-pill" aria-hidden="true"></span>${tabBtn('sky', 'sun', 'Sky &amp; theme')}${tabBtn('world', 'globe', 'World clock', `<span class="sc-count">${loadWorldClocks().length}</span>`)}</div>`
      : `<div class="sc-title">${iconSvg('sun')}<span>Sky &amp; theme</span></div>`;

    return `<div class="sc-pop" role="dialog" aria-label="Theme, local time, sun and moon${enableWorldClock ? ', and world clock' : ''}">
      <div class="sc-tabs">${tabsHtml}
        <div class="sc-seg sc-fmt" role="group" aria-label="Clock format"><button type="button" data-fmt="12" aria-pressed="${use12h}">12h</button><button type="button" data-fmt="24" aria-pressed="${!use12h}">24h</button></div>
      </div>
      ${
        enableWorldClock
          ? `<div class="sc-panel" id="${uid}-p-world" role="tabpanel" aria-labelledby="${uid}-t-world" ${tab === 'world' ? '' : 'hidden'}>${buildWorldPanelHtml()}</div>`
          : ''
      }
      <div class="sc-panel" id="${uid}-p-sky" role="tabpanel"${enableWorldClock ? ` aria-labelledby="${uid}-t-sky"` : ''} ${tab === 'sky' ? '' : 'hidden'}>
        <div class="sc-stage">${buildSkySceneSvg(false, uid)}
          <span class="sc-chip sc-chip-l">${iconSvg('pin')}<span>${escHtml(snap.loc.name)}</span><i></i><span class="sc-ph">${getDayPart(snap.sunAlt, now, t.solarNoon)}</span></span>
          <span class="sc-chip sc-chip-r sc-next">${formatNextSolarEvent(now, snap.loc)}</span>
          <span class="sc-prev" hidden>${iconSvg('clock')}Preview <b></b></span>
        </div>
        <div class="sc-clock"><b class="sc-clock-time" aria-hidden="true"><span class="sc-odo"></span><small class="sc-clock-ap"></small></b><div class="sc-clock-meta"><b class="sc-clock-date"></b><span>${escHtml(tz.long || tz.abbr)} · ${escHtml(tz.utc)}${tz.zone ? ` · ${escHtml(tz.zone)}` : ''}</span></div></div>
        <div class="sc-scrub">
          <input type="range" min="0" max="1439" step="1" value="${minsOfDay(now)}" aria-label="Preview the sky at another time today" aria-valuetext="${formatShortTime(now, use12h)}" style="--sc-trk:linear-gradient(90deg, ${trk})">
          <div class="sc-ticks">${tick('sunrise', 'sunrise', 'Sunrise')}${tick('solarNoon', 'sun', 'Solar noon')}${tick('sunset', 'sunset', 'Sunset')}</div>
          <div class="sc-sl"><span>00:00</span><span class="sc-hint">Drag to preview the sky today</span><button type="button" class="sc-link-btn" data-sky-now hidden>${iconSvg('refresh')}Back to now</button><span>24:00</span></div>
        </div>
        <div class="sc-facts">
          <div>${iconSvg('sunrise')}<span>Sunrise</span><b data-skyt="sunrise">${formatShortTime(t.sunrise, use12h)}</b></div>
          <div>${iconSvg('sunset')}<span>Sunset</span><b data-skyt="sunset">${formatShortTime(t.sunset, use12h)}</b></div>
          <div>${iconSvg('clock')}<span>Daylight</span><b>${daylightMins == null ? '--' : `${Math.floor(daylightMins / 60)} h ${daylightMins % 60} m`}</b></div>
          <div class="sc-mn">${moonIco}<span>${getMoonPhaseName(snap.phase)}</span><b>${Math.round(snap.frac * 100)}% lit</b></div>
        </div>
        <div class="sc-modes" role="radiogroup" aria-label="Theme">${modes
          .map(
            (m) =>
              `<button type="button" role="radio" class="sc-mode" data-theme-mode="${m}" aria-checked="${currentMode === m}" tabindex="${currentMode === m ? 0 : -1}"><span class="sc-sw sc-sw-${m}">${
                m === 'dynamic' ? iconSvg('sun') + iconSvg('moon') : iconSvg(modeMeta[m][1])
              }</span><b>${escHtml(modeMeta[m][0])}</b><small>${escHtml(modeMeta[m][2])}</small></button>`,
          )
          .join('')}</div>
        <p class="sc-note">${buildNoteHtml()}</p>
      </div>
    </div>`;
  }

  function tickPopoverClock(pop: Element): void {
    const now = new Date();
    const k = formatClockParts(now, undefined, true, use12h);
    rollText(pop.querySelector('.sc-clock-time .sc-odo'), k.t, prefersReducedMotion());
    const ap = pop.querySelector('.sc-clock-ap');
    if (ap && ap.textContent !== k.ap) ap.textContent = k.ap;
    const dt = getFormattedLongDate(now);
    const dtEl = pop.querySelector('.sc-clock-date');
    if (dtEl && dtEl.textContent !== dt) dtEl.textContent = dt;
  }

  function updateSkyChips(pop: Element, date: Date): void {
    const snap = getSnapshot(date);
    const isPreview = Boolean(previewDate);
    const pv = pop.querySelector<HTMLElement>('.sc-prev');
    const nx = pop.querySelector<HTMLElement>('.sc-next');
    const ph = pop.querySelector('.sc-ph');
    if (ph) ph.textContent = getDayPart(snap.sunAlt, date, snap.times.solarNoon);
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
    const times = getSnapshot().times;
    pop.querySelectorAll<HTMLElement>('[data-skyt]').forEach((el) => {
      const k = el.dataset.skyt as 'sunrise' | 'solarNoon' | 'sunset' | undefined;
      if (k && times[k]) el.textContent = formatShortTime(times[k], use12h);
    });
    const note = pop.querySelector('.sc-note');
    if (note) note.innerHTML = buildNoteHtml();
    updateSkyChips(pop, previewDate || new Date());
    tickButton();
    tickPopoverClock(pop);
    tickHover();
  }

  function requestGeolocation(): void {
    if (!allowGeolocation) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      notify('This browser cannot share location. Keeping time-zone estimate.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (signal.aborted) return;
        const loc = {
          name: 'Your location',
          lat: Math.round(pos.coords.latitude * 10) / 10,
          lng: Math.round(pos.coords.longitude * 10) / 10,
        };
        if (keys) store.set(keys.location, JSON.stringify(loc));
        cachedLoc = { ...loc, src: 'device' };
        updateButton();
        checkDynamicTransition();
        if (isOpen) {
          closePopover();
          openPopover();
        }
        notify(`${iconSvg('pin')} Using your location (rounded to ~10 km, stored locally).`);
      },
      () => notify(`Location not shared. Keeping ${escHtml(getLocation().name)}.`),
      { maximumAge: 36e5, timeout: 10000 },
    );
  }

  function closePopover(): void {
    hideHover(true);
    if (!isOpen) return;
    isOpen = false;
    popover.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    cancelAnimationFrame(sweepRaf);
    sweeping = false;
    host.dispatchEvent(new CustomEvent('skyclock:close', { bubbles: true }));
  }

  function openPopover(forceTab?: SkyClockTab): void {
    hideHover(true);
    const savedTab = keys ? store.get(keys.tab) : null;
    const initialTab: SkyClockTab =
      enableWorldClock && (forceTab === 'world' || (!forceTab && savedTab === 'world'))
        ? 'world'
        : 'sky';

    popover.innerHTML = buildPopoverHtml(initialTab);
    popover.hidden = false;
    isOpen = true;
    btn.setAttribute('aria-expanded', 'true');
    positionFloating(popover, 8, false);

    const pop = popover.querySelector<HTMLElement>('.sc-pop');
    if (!pop) return;

    const svg = pop.querySelector<SVGSVGElement>('.sc-sky-svg');
    const rng = pop.querySelector<HTMLInputElement>('.sc-scrub input');
    const backBtn = pop.querySelector<HTMLButtonElement>('[data-sky-now]');
    const hintEl = pop.querySelector<HTMLElement>('.sc-hint');
    const now = new Date();

    previewDate = null;
    tickPopoverClock(pop);
    paintSkySceneSvg(svg, getSnapshot(new Date(now.getTime() - 12 * 36e5)));
    sweeping = true;
    sweepScene(svg, new Date(now.getTime() - 12 * 36e5), now, 1800, () => {
      sweeping = false;
    });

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
            ? 1
            : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
              ? -1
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
        const d = new Date();
        d.setHours(0, Number(rng.value), 0, 0);
        previewDate = d;
        paintSkySceneSvg(svg, getSnapshot(d));
        updateSkyChips(pop, d);
        rng.setAttribute('aria-valuetext', formatShortTime(d, use12h));
        backBtn.hidden = false;
        hintEl.hidden = true;
      });
      backBtn.addEventListener('click', () => {
        const from = previewDate || new Date();
        const to = new Date();
        previewDate = null;
        backBtn.hidden = true;
        hintEl.hidden = false;
        rng.value = String(to.getHours() * 60 + to.getMinutes());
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
        if (keys) store.remove(keys.location);
        cachedLoc = null;
        updateButton();
        checkDynamicTransition();
        closePopover();
        openPopover('sky');
      }
    });

    // 12h / 24h segmented toggle
    pop.querySelectorAll<HTMLButtonElement>('[data-fmt]').forEach((b) => {
      b.addEventListener('click', () => {
        use12h = b.dataset.fmt === '12';
        if (keys) store.set(keys.clockFormat, use12h ? '12' : '24');
        pop.querySelectorAll('[data-fmt]').forEach((x) => {
          x.setAttribute('aria-pressed', String(x === b));
        });
        refreshClockFormat(pop);
        if (pop.dataset.wc) {
          tickWorldList(pop);
          pop.querySelector('.sc-wm-shift input')?.dispatchEvent(new Event('input'));
        }
      });
    });

    // Tabs (Sky & theme / World clock)
    if (enableWorldClock) {
      const tabs = [...pop.querySelectorAll<HTMLButtonElement>('[data-sktab]')];
      const pill = pop.querySelector<HTMLElement>('.sc-pill');
      const movePill = (tabEl: HTMLButtonElement, animate: boolean) => {
        if (!pill) return;
        if (!animate) pill.style.transition = 'none';
        pill.style.width = `${tabEl.offsetWidth}px`;
        pill.style.transform = `translateX(${tabEl.offsetLeft}px)`;
        if (!animate) {
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              pill.style.transition = '';
            }),
          );
        }
      };

      const showTab = (k: SkyClockTab, animate: boolean) => {
        tabs.forEach((t) => {
          const on = t.dataset.sktab === k;
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
          if (on) movePill(t, animate);
        });
        pop.querySelectorAll<HTMLElement>('.sc-panel').forEach((p) => {
          const on = p.id === `${uid}-p-${k}`;
          p.hidden = !on;
          p.classList.remove('sc-in', 'sc-l', 'sc-r');
          if (on && animate && !prefersReducedMotion()) {
            void p.offsetWidth;
            p.classList.add('sc-in', k === 'world' ? 'sc-r' : 'sc-l');
          }
        });
        if (keys) store.set(keys.tab, k);
        if (k === 'world') {
          if (!pop.dataset.wc) {
            pop.dataset.wc = '1';
            wireWorldPanel(pop);
          }
          renderWorldList(pop);
          void ensureWorldMap(pop);
        }
        positionFloating(popover, 8, false);
      };

      tabs.forEach((t, i) => {
        t.addEventListener('click', () => showTab(t.dataset.sktab as SkyClockTab, true));
        t.addEventListener('keydown', (e) => {
          const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!delta) return;
          e.preventDefault();
          const next = tabs[(i + delta + tabs.length) % tabs.length]!;
          next.focus();
          showTab(next.dataset.sktab as SkyClockTab, true);
        });
      });

      showTab(initialTab, false);
    }

    host.dispatchEvent(new CustomEvent('skyclock:open', { bubbles: true, detail: { tab: initialTab } }));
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
      if (e.key === 'Escape' && isOpen) {
        closePopover();
        btn.focus();
      }
    },
    { signal },
  );

  document.addEventListener(
    'visibilitychange',
    () => {
      if (!document.hidden) {
        updateButton();
        checkDynamicTransition();
      }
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

  // 1-second tick loop (sky repaint every 30s)
  let tickCount = 0;
  const intervalId = window.setInterval(() => {
    tickButton();
    tickHover();
    tickCount++;

    const pop = isOpen ? popover.querySelector<HTMLElement>('.sc-pop') : null;
    const worldVisible = Boolean(
      pop && pop.dataset.wc && enableWorldClock && !pop.querySelector<HTMLElement>(`#${uid}-p-world`)?.hidden,
    );
    if (pop) tickPopoverClock(pop);
    if (pop && worldVisible) tickWorldList(pop);

    if (tickCount % 30 !== 0) return;
    if (pop && worldVisible && worldMapModule && enableWorldMap) {
      worldMapModule.paintWorldMap(pop, getWorldTime(), use12h);
    }
    paintSkySceneSvg(btn.querySelector<SVGSVGElement>('.sc-sky-svg'), getSnapshot());
    checkDynamicTransition();
    if (pop && !previewDate && !sweeping) {
      paintSkySceneSvg(pop.querySelector<SVGSVGElement>('.sc-sky-svg'), getSnapshot());
      updateSkyChips(pop, new Date());
    }
  }, 1000);

  // Initial paint & theme sync
  applyTheme(currentMode, false);

  return {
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
    open: (tab) => openPopover(tab),
    close: () => closePopover(),
    refresh: () => {
      updateButton();
      checkDynamicTransition(false);
    },
    destroy: () => {
      life.abort();
      resizeObserver?.disconnect();
      window.clearInterval(intervalId);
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
