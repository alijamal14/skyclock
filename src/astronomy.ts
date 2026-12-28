import { getZoneParts } from './cities';
import SunCalc from 'suncalc';
import type {
  PolarDayState,
  ResolvedTheme,
  SkyLocation,
  SkySnapshot,
  SunPhase,
  SunTimesResult,
} from './types';

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const OBLIQUITY = RAD * 23.4397;

export interface SkyPalette {
  s0: string;
  s1: string;
  s2: string;
  h3: string;
  h2: string;
  h1: string;
  ho: string;
  ro: string;
  cl: string;
}

export interface SceneGeometry {
  w: number;
  h: number;
  hz: number;
  top: number;
  sr: number;
  mr: number;
}

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export const wrapLongitude = (x: number): number => ((((x % 360) + 540) % 360) - 180);

/**
 * Computes sun & moon positions, moon illumination, and solar times for a date and location.
 */
export function getSkySnapshot(date: Date, loc: SkyLocation): SkySnapshot {
  const sp = SunCalc.getPosition(date, loc.lat, loc.lng);
  const mp = SunCalc.getMoonPosition(date, loc.lat, loc.lng);
  const mi = SunCalc.getMoonIllumination(date);
  const times = getSunTimes(date, loc);

  return {
    date,
    loc,
    sunAlt: sp.altitude * DEG,
    sunAz: sp.azimuth * DEG,
    moonAlt: mp.altitude * DEG,
    moonAz: mp.azimuth * DEG,
    frac: mi.fraction,
    phase: mi.phase,
    times,
  };
}

export function getSunTimes(date: Date, loc: Place): SunTimesResult {
  // Preserve the original noon-centred pair for callers without a named zone.
  if (!loc.tz) {
    const noon = new Date(date);
    noon.setHours(12, 0, 0, 0);
    return SunCalc.getTimes(noon, loc.lat, loc.lng) as unknown as SunTimesResult;
  }
  const times = solarDay(date, loc).times;
  return Object.fromEntries(
    Object.entries(times).map(([key, value]) => [key, new Date(value)]),
  ) as unknown as SunTimesResult;
}

type Place = Pick<SkyLocation, 'lat' | 'lng' | 'tz'>;
interface SolarDay {
  start: number;
  end: number;
  events: {kind: 'sunrise' | 'sunset'; at: Date}[];
  state: PolarDayState;
  daylight: number;
  times: SunTimesResult;
}
const days = new Map<string, SolarDay>();

// Find the first instant of a civil date even when the offset changes at midnight.
function boundary(day: number, tz?: string): number {
  let lo = day - 18 * 36e5, hi = day + 18 * 36e5;
  while (hi - lo > 60000) {
    const mid = Math.floor((hi + lo) / 120000) * 60000;
    const z = getZoneParts(new Date(mid), tz);
    if (Date.UTC(z.y, z.mo - 1, z.d) < day) lo = mid;
    else hi = mid;
  }
  return hi;
}

export function solarDay(date: Date, loc: Place): SolarDay {
  const z = getZoneParts(date, loc.tz);
  const day = Date.UTC(z.y, z.mo - 1, z.d);
  const key = [loc.lat, loc.lng, loc.tz, day].join('|');
  const cached = days.get(key);
  if (cached) return cached;
  const start = boundary(day, loc.tz), end = boundary(day + 864e5, loc.tz);
  const altitude = (ms: number) => getSunAltitudeDeg(new Date(ms), loc.lat, loc.lng);
  const light = (ms: number) => altitude(ms) > -0.833;
  const times = SunCalc.getTimes(new Date((start + end) / 2), loc.lat, loc.lng) as unknown as SunTimesResult;
  const events: SolarDay['events'] = [];
  // Include refined extrema so short polar nights between samples cannot disappear.
  const points = [start];
  for (let t = start; t < end; t += 36e5) {
    const next = Math.min(end, t + 36e5);
    const rising = altitude(t + 1000) > altitude(t);
    if (rising !== (altitude(next) > altitude(next - 1000))) {
      let a = t, b = next;
      while (b - a > 1000) {
        const delta = (b - a) / 3;
        if ((altitude(a + delta) < altitude(b - delta)) === rising) a += delta;
        else b -= delta;
      }
      points.push(Math.round((a + b) / 2));
    }
    points.push(next);
  }
  let last = start, lit = light(start), duration = 0;
  for (const point of points) {
    if (light(point) !== lit) {
      let a = last, b = point;
      while (b - a > 1) {
        const mid = Math.floor((a + b) / 2);
        if (light(mid) === lit) a = mid;
        else b = mid;
      }
      if (lit) duration += b - last;
      if (b < end) events.push({ kind: lit ? 'sunset' : 'sunrise', at: new Date(b) });
      last = b;
      lit = !lit;
    }
    if (lit) duration += point - last;
    last = point;
  }
  times.sunrise = events.find(e => e.kind === 'sunrise')?.at ?? new Date(NaN);
  times.sunset = events.find(e => e.kind === 'sunset')?.at ?? new Date(NaN);
  const state = events.length ? 'normal' : light(start) ? 'midnight-sun' : 'polar-night';
  const result: SolarDay = { start, end, events, state, times, daylight: Math.round(duration / 60000) };
  if (days.size >= 48) days.delete(days.keys().next().value!);
  days.set(key, result);
  return result;
}

export function getSunAltitudeDeg(date: Date, lat: number, lng: number): number {
  return SunCalc.getPosition(date, lat, lng).altitude * DEG;
}

export function getMoonIllumination(date: Date): { fraction: number; phase: number; angle: number } {
  return SunCalc.getMoonIllumination(date);
}

/**
 * Light from sunrise (`-0.833°` horizon with refraction) to sunset; dark at night.
 */
export function resolveDynamicTheme(
  date: Date,
  loc: Pick<SkyLocation, 'lat' | 'lng'>,
): ResolvedTheme {
  return getSunAltitudeDeg(date, loc.lat, loc.lng) > -0.833 ? 'light' : 'dark';
}

export function getSunPhaseCategory(sunAltDeg: number): Exclude<SunPhase, 'na'> {
  return sunAltDeg > 0 ? 'day' : sunAltDeg > -6 ? 'tw' : 'night';
}

/**
 * Sub-solar and sub-lunar coordinates `[longitudeDeg, latitudeDeg]` for plotting on a world map.
 */
export function getSubSolarAndLunarPoints(date: Date): {
  sun: [number, number];
  moon: [number, number];
} {
  const d = date.valueOf() / 864e5 - 0.5 + 2440588 - 2451545;
  const raDec = (l: number, b: number): [number, number] => [
    Math.atan2(Math.sin(l) * Math.cos(OBLIQUITY) - Math.tan(b) * Math.sin(OBLIQUITY), Math.cos(l)),
    Math.asin(Math.sin(b) * Math.cos(OBLIQUITY) + Math.cos(b) * Math.sin(OBLIQUITY) * Math.sin(l)),
  ];
  const M = RAD * (357.5291 + 0.98560028 * d);
  const L =
    M +
    RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) +
    RAD * 102.9372 +
    Math.PI;
  const [sra, sdec] = raDec(L, 0);
  const gst = RAD * (280.16 + 360.9856235 * d);
  const [mra, mdec] = raDec(
    RAD * (218.316 + 13.176396 * d) +
      RAD * 6.289 * Math.sin(RAD * (134.963 + 13.064993 * d)),
    RAD * 5.128 * Math.sin(RAD * (93.272 + 13.22935 * d)),
  );
  return {
    sun: [wrapLongitude((sra - gst) / RAD), sdec / RAD],
    moon: [wrapLongitude((mra - gst) / RAD), mdec / RAD],
  };
}

export type MoonPhaseKey =
  | 'newMoon'
  | 'waxingCrescent'
  | 'firstQuarter'
  | 'waxingGibbous'
  | 'fullMoon'
  | 'waningGibbous'
  | 'lastQuarter'
  | 'waningCrescent';

export type DayPartKey = 'daytime' | 'goldenHour' | 'dawn' | 'dusk' | 'night';

export type CompassKey = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

export function getMoonPhaseKey(phase: number): MoonPhaseKey {
  if (phase < 0.03 || phase > 0.97) return 'newMoon';
  if (phase < 0.22) return 'waxingCrescent';
  if (phase < 0.28) return 'firstQuarter';
  if (phase < 0.47) return 'waxingGibbous';
  if (phase < 0.53) return 'fullMoon';
  if (phase < 0.72) return 'waningGibbous';
  if (phase < 0.78) return 'lastQuarter';
  return 'waningCrescent';
}

export function getMoonPhaseName(phase: number): string {
  const names: Record<MoonPhaseKey, string> = {
    newMoon: 'New moon',
    waxingCrescent: 'Waxing crescent',
    firstQuarter: 'First quarter',
    waxingGibbous: 'Waxing gibbous',
    fullMoon: 'Full moon',
    waningGibbous: 'Waning gibbous',
    lastQuarter: 'Last quarter',
    waningCrescent: 'Waning crescent',
  };
  return names[getMoonPhaseKey(phase)];
}

export function getDayPartKey(sunAltDeg: number, date: Date, solarNoon: Date): DayPartKey {
  if (sunAltDeg > 6) return 'daytime';
  if (sunAltDeg > -0.833) return 'goldenHour';
  if (sunAltDeg > -12) return date < solarNoon ? 'dawn' : 'dusk';
  return 'night';
}

export function getDayPart(sunAltDeg: number, date: Date, solarNoon: Date): string {
  const names: Record<DayPartKey, string> = {
    daytime: 'Daytime',
    goldenHour: 'Golden hour',
    dawn: 'Dawn',
    dusk: 'Dusk',
    night: 'Night',
  };
  return names[getDayPartKey(sunAltDeg, date, solarNoon)];
}

const COMPASS_KEYS: readonly CompassKey[] = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

const COMPASS_DIRS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
] as const;

export function getCompassKey(bearingDeg: number): CompassKey {
  const idx = Math.round((((bearingDeg % 360) + 360) % 360) / 45) % 8;
  return COMPASS_KEYS[idx] ?? 'n';
}

export function getCompassDirection(bearingDeg: number): string {
  const idx = Math.round((((bearingDeg % 360) + 360) % 360) / 45) % 8;
  return COMPASS_DIRS[idx] ?? 'north';
}

export function getPolarDayState(date: Date, loc: Place, _times?: SunTimesResult): PolarDayState {
  return solarDay(date, loc).state;
}

/**
 * Illustrated sky palette stepped by solar altitude (deg):
 * night (-18), nautical (-12), civil twilight (-6), horizon (0), golden (+6), day (+20).
 */
const SKY_KEYS = [-18, -12, -6, 0, 6, 20] as const;

const SKY_STOPS: Record<keyof SkyPalette, readonly string[]> = {
  s0: ['#070a1f', '#121640', '#2a2a6e', '#4a63b8', '#4f8fdc', '#3d9be0'],
  s1: ['#10163a', '#232a66', '#6a4a9c', '#f29ab0', '#8cc6f0', '#79c3f0'],
  s2: ['#1c2350', '#3b3a7e', '#e0809a', '#ffc078', '#ffe2b0', '#c8ecff'],
  h3: ['#232b5c', '#3a3a78', '#6b5a9e', '#e3a98a', '#b6d98f', '#a3d88f'],
  h2: ['#1a2149', '#2c2c63', '#54468a', '#c4846e', '#86c276', '#74c47a'],
  h1: ['#121735', '#22224f', '#3e3470', '#8f5f5a', '#5aa75e', '#4fa65a'],
  ho: ['#262c55', '#353766', '#7a6aa8', '#ecc3a3', '#f6e7d2', '#f7ead7'],
  ro: ['#3a2f5c', '#4a3a6e', '#8a5a8a', '#d96a5a', '#e0705e', '#e0705e'],
  cl: ['#3b4373', '#4b4f86', '#f4b6c2', '#ffd9c7', '#ffffff', '#ffffff'],
};

function parseHex(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  const c = (i: 0 | 1 | 2) =>
    Math.round(a[i] + (b[i] - a[i]) * t)
      .toString(16)
      .padStart(2, '0');
  return `#${c(0)}${c(1)}${c(2)}`;
}

export function getSkyPalette(sunAltDeg: number): SkyPalette {
  const minKey = SKY_KEYS[0];
  const maxKey = SKY_KEYS[SKY_KEYS.length - 1]!;
  const alt = Math.max(minKey, Math.min(maxKey, sunAltDeg));
  let idx = 0;
  while (idx < SKY_KEYS.length - 2 && alt > SKY_KEYS[idx + 1]!) {
    idx++;
  }
  const k0 = SKY_KEYS[idx]!;
  const k1 = SKY_KEYS[idx + 1]!;
  const t = (alt - k0) / (k1 - k0);

  return {
    s0: mixHex(SKY_STOPS.s0[idx]!, SKY_STOPS.s0[idx + 1]!, t),
    s1: mixHex(SKY_STOPS.s1[idx]!, SKY_STOPS.s1[idx + 1]!, t),
    s2: mixHex(SKY_STOPS.s2[idx]!, SKY_STOPS.s2[idx + 1]!, t),
    h3: mixHex(SKY_STOPS.h3[idx]!, SKY_STOPS.h3[idx + 1]!, t),
    h2: mixHex(SKY_STOPS.h2[idx]!, SKY_STOPS.h2[idx + 1]!, t),
    h1: mixHex(SKY_STOPS.h1[idx]!, SKY_STOPS.h1[idx + 1]!, t),
    ho: mixHex(SKY_STOPS.ho[idx]!, SKY_STOPS.ho[idx + 1]!, t),
    ro: mixHex(SKY_STOPS.ro[idx]!, SKY_STOPS.ro[idx + 1]!, t),
    cl: mixHex(SKY_STOPS.cl[idx]!, SKY_STOPS.cl[idx + 1]!, t),
  };
}

/**
 * Projects a celestial body's azimuth/altitude onto the 2D illustrated sky viewport
 * using continuous unit-sphere East-West mapping (no flip jump at the equator).
 */
export function projectBodyToScene(
  cfg: SceneGeometry,
  azDeg: number,
  altDeg: number,
  _lat?: number,
): [number, number] {
  const azRad = azDeg * RAD;
  const altRad = altDeg * RAD;
  const ew = Math.sin(azRad) * Math.cos(altRad);
  const u = Math.sin(altRad);
  const ySpan = cfg.hz - cfg.top;
  const x =
    cfg.w / 2 + cfg.w * 0.43 * (Math.asin(Math.max(-1, Math.min(1, ew))) / (Math.PI / 2));
  const y = cfg.hz - (ySpan * (u * 1.48)) / (1 + 0.48 * Math.abs(u));
  return [x, y];
}

/**
 * SVG path for the lit lunar disc with bright limb oriented along +x.
 */
export function buildMoonLitPath(radius: number, fraction: number): string {
  const rx = (radius * Math.abs(2 * fraction - 1)).toFixed(2);
  const sweep = fraction < 0.5 ? 0 : 1;
  return `M0 ${-radius}A${radius} ${radius} 0 0 1 0 ${radius}A${rx} ${radius} 0 0 ${sweep} 0 ${-radius}Z`;
}
