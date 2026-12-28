import { fmtMsg, formatCompactDuration } from './i18n';
import type { CityEntry, SkyClockMessages, SkyLocation } from './types';

export const pad2 = (value: number): string => String(value).padStart(2, '0');

export const isoDay = (date: Date): string =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const FORMATTER_CACHE = new Map<string, Intl.DateTimeFormat>();

function getFormatter(
  tz: string | undefined,
  options: Intl.DateTimeFormatOptions,
  locale = 'en-GB',
): Intl.DateTimeFormat {
  const key = `${locale}|${tz || '~'}|${JSON.stringify(options)}`;
  let fmt = FORMATTER_CACHE.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, tz ? { ...options, timeZone: tz } : options);
    FORMATTER_CACHE.set(key, fmt);
  }
  return fmt;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    getFormatter(tz, { hour: 'numeric' });
    return true;
  } catch {
    return false;
  }
}

export interface ZoneParts {
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
  s: number;
}

export function getZoneParts(date: Date, tz?: string): ZoneParts {
  const parts = getFormatter(tz, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const pick = (type: string): number => Number(parts.find((p) => p.type === type)?.value || 0);
  return {
    y: pick('year'),
    mo: pick('month'),
    d: pick('day'),
    h: pick('hour') % 24,
    mi: pick('minute'),
    s: pick('second'),
  };
}

export function formatClockParts(
  date: Date,
  tz: string | undefined,
  showSeconds = false,
  use12h = true,
  locale?: string,
): { t: string; ap: string } {
  if (locale) {
    const parts = getFormatter(tz, {
      hour: use12h ? 'numeric' : '2-digit', minute: '2-digit', second: showSeconds ? '2-digit' : undefined,
      hourCycle: use12h ? 'h12' : 'h23',
    }, locale).formatToParts(date);
    return {
      t: parts.filter(p => p.type !== 'dayPeriod').map(p => p.value).join('').trim(),
      ap: parts.find(p => p.type === 'dayPeriod')?.value ?? '',
    };
  }
  const z = getZoneParts(date, tz);
  const hourStr = use12h ? String(z.h % 12 || 12) : pad2(z.h);
  const secStr = showSeconds ? `:${pad2(z.s)}` : '';
  return {
    t: `${hourStr}:${pad2(z.mi)}${secStr}`,
    ap: use12h ? (z.h < 12 ? 'AM' : 'PM') : '',
  };
}

export function formatShortTime(date: Date | null | undefined, use12h = true): string {
  if (!date || Number.isNaN(date.getTime())) return '--';
  const k = formatClockParts(date, undefined, false, use12h);
  return k.ap ? `${k.t} ${k.ap}` : k.t;
}

export function getZoneOffsetMinutes(date: Date, tz?: string): number {
  const z = getZoneParts(date, tz);
  return Math.round(
    (Date.UTC(z.y, z.mo - 1, z.d, z.h, z.mi, z.s) - Math.floor(date.getTime() / 1000) * 1000) /
      6e4,
  );
}

export function getRelativeZone(
  date: Date,
  tz?: string,
  messages?: SkyClockMessages,
): { day: string; off: string } {
  const diff = getZoneOffsetMinutes(date, tz) - getZoneOffsetMinutes(date);
  const abs = Math.abs(diff);
  const z = getZoneParts(date, tz);
  const local = getZoneParts(date);
  const dd = Math.round(
    (Date.UTC(z.y, z.mo - 1, z.d) - Date.UTC(local.y, local.mo - 1, local.d)) / 864e5,
  );
  const day =
    dd === 0
      ? messages?.today ?? 'Today'
      : dd === 1
        ? messages?.tomorrow ?? 'Tomorrow'
        : dd === -1
          ? messages?.yesterday ?? 'Yesterday'
          : messages
            ? fmtMsg(messages.daysOffset, { sign: dd > 0 ? '+' : '-', n: Math.abs(dd) })
            : `${dd > 0 ? '+' : ''}${dd} d`;
  const hrs = Math.floor(abs / 60);
  const mins = abs % 60;
  const off =
    diff === 0
      ? messages?.sameTime ?? 'same time'
      : `${diff > 0 ? '+' : '−'}${
          messages
            ? formatCompactDuration(abs, messages)
            : [hrs ? `${hrs} h` : '', mins ? `${mins} m` : ''].filter(Boolean).join(' ')
        }`;
  return { day, off };
}

/**
 * Curated global cities (`name|country|IANA zone|lat|lng`):
 * powers search suggestions, world map pins, and night-side city lights.
 */
const RAW_CITIES = `Karachi|Pakistan|Asia/Karachi|24.86|67.01
Lahore|Pakistan|Asia/Karachi|31.55|74.34
Islamabad|Pakistan|Asia/Karachi|33.68|73.05
Dubai|United Arab Emirates|Asia/Dubai|25.20|55.27
Abu Dhabi|United Arab Emirates|Asia/Dubai|24.45|54.38
Riyadh|Saudi Arabia|Asia/Riyadh|24.71|46.68
Jeddah|Saudi Arabia|Asia/Riyadh|21.49|39.19
Doha|Qatar|Asia/Qatar|25.29|51.53
Kuwait City|Kuwait|Asia/Kuwait|29.38|47.99
Manama|Bahrain|Asia/Bahrain|26.23|50.59
Muscat|Oman|Asia/Muscat|23.59|58.41
Tehran|Iran|Asia/Tehran|35.69|51.39
Istanbul|Türkiye|Europe/Istanbul|41.01|28.98
Kabul|Afghanistan|Asia/Kabul|34.56|69.21
New Delhi|India|Asia/Kolkata|28.61|77.21
Mumbai|India|Asia/Kolkata|19.08|72.88
Bengaluru|India|Asia/Kolkata|12.97|77.59
Dhaka|Bangladesh|Asia/Dhaka|23.81|90.41
Colombo|Sri Lanka|Asia/Colombo|6.93|79.86
Kathmandu|Nepal|Asia/Kathmandu|27.72|85.32
Tashkent|Uzbekistan|Asia/Tashkent|41.30|69.24
Almaty|Kazakhstan|Asia/Almaty|43.24|76.89
Bangkok|Thailand|Asia/Bangkok|13.76|100.50
Singapore|Singapore|Asia/Singapore|1.35|103.82
Kuala Lumpur|Malaysia|Asia/Kuala_Lumpur|3.14|101.69
Jakarta|Indonesia|Asia/Jakarta|-6.21|106.85
Manila|Philippines|Asia/Manila|14.60|120.98
Hong Kong|China|Asia/Hong_Kong|22.32|114.17
Taipei|Taiwan|Asia/Taipei|25.03|121.57
Shanghai|China|Asia/Shanghai|31.23|121.47
Beijing|China|Asia/Shanghai|39.90|116.41
Seoul|South Korea|Asia/Seoul|37.57|126.98
Tokyo|Japan|Asia/Tokyo|35.68|139.69
London|United Kingdom|Europe/London|51.51|-0.13
Manchester|United Kingdom|Europe/London|53.48|-2.24
Birmingham|United Kingdom|Europe/London|52.49|-1.89
Dublin|Ireland|Europe/Dublin|53.35|-6.26
Paris|France|Europe/Paris|48.86|2.35
Berlin|Germany|Europe/Berlin|52.52|13.40
Frankfurt|Germany|Europe/Berlin|50.11|8.68
Amsterdam|Netherlands|Europe/Amsterdam|52.37|4.90
Brussels|Belgium|Europe/Brussels|50.85|4.35
Zurich|Switzerland|Europe/Zurich|47.38|8.54
Madrid|Spain|Europe/Madrid|40.42|-3.70
Barcelona|Spain|Europe/Madrid|41.39|2.17
Lisbon|Portugal|Europe/Lisbon|38.72|-9.14
Rome|Italy|Europe/Rome|41.90|12.50
Milan|Italy|Europe/Rome|45.46|9.19
Stockholm|Sweden|Europe/Stockholm|59.33|18.07
Oslo|Norway|Europe/Oslo|59.91|10.75
Copenhagen|Denmark|Europe/Copenhagen|55.68|12.57
Warsaw|Poland|Europe/Warsaw|52.23|21.01
Athens|Greece|Europe/Athens|37.98|23.73
Moscow|Russia|Europe/Moscow|55.76|37.62
Cairo|Egypt|Africa/Cairo|30.04|31.24
Casablanca|Morocco|Africa/Casablanca|33.57|-7.59
Lagos|Nigeria|Africa/Lagos|6.52|3.38
Accra|Ghana|Africa/Accra|5.60|-0.19
Addis Ababa|Ethiopia|Africa/Addis_Ababa|9.03|38.74
Nairobi|Kenya|Africa/Nairobi|-1.29|36.82
Johannesburg|South Africa|Africa/Johannesburg|-26.20|28.05
Cape Town|South Africa|Africa/Johannesburg|-33.92|18.42
New York|United States|America/New_York|40.71|-74.01
Washington|United States|America/New_York|38.91|-77.04
Toronto|Canada|America/Toronto|43.65|-79.38
Chicago|United States|America/Chicago|41.88|-87.63
Houston|United States|America/Chicago|29.76|-95.37
Denver|United States|America/Denver|39.74|-104.99
Los Angeles|United States|America/Los_Angeles|34.05|-118.24
San Francisco|United States|America/Los_Angeles|37.77|-122.42
Seattle|United States|America/Los_Angeles|47.61|-122.33
Vancouver|Canada|America/Vancouver|49.28|-123.12
Mexico City|Mexico|America/Mexico_City|19.43|-99.13
Bogotá|Colombia|America/Bogota|4.71|-74.07
Lima|Peru|America/Lima|-12.05|-77.04
Santiago|Chile|America/Santiago|-33.45|-70.67
São Paulo|Brazil|America/Sao_Paulo|-23.55|-46.63
Buenos Aires|Argentina|America/Argentina/Buenos_Aires|-34.60|-58.38
Anchorage|United States|America/Anchorage|61.22|-149.90
Honolulu|United States|Pacific/Honolulu|21.31|-157.86
Sydney|Australia|Australia/Sydney|-33.87|151.21
Melbourne|Australia|Australia/Melbourne|-37.81|144.96
Brisbane|Australia|Australia/Brisbane|-27.47|153.03
Adelaide|Australia|Australia/Adelaide|-34.93|138.60
Perth|Australia|Australia/Perth|-31.95|115.86
Auckland|New Zealand|Pacific/Auckland|-36.85|174.76
Tromsø|Norway|Europe/Oslo|69.65|18.96
Utqiaġvik|United States|America/Anchorage|71.29|-156.79
UTC|Coordinated Universal Time|UTC||`;

export const CURATED_CITIES: readonly CityEntry[] = RAW_CITIES.split('\n').map((line) => {
  const [name = '', country = '', tz = '', latStr = '', lngStr = ''] = line.split('|');
  const id = `${name}-${tz}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return {
    id,
    name,
    country,
    tz,
    lat: latStr ? Number(latStr) : null,
    lng: lngStr ? Number(lngStr) : null,
  };
});

export const DEFAULT_CITY_IDS: readonly string[] = [
  'london-europe-london',
  'new-york-america-new-york',
  'tokyo-asia-tokyo',
];

const TZ_ABBR_OVERRIDES: Record<string, string> = {
  'Asia/Karachi': 'PKT',
  'Asia/Dubai': 'GST',
  'Asia/Riyadh': 'AST',
  'Asia/Qatar': 'AST',
  'Asia/Kolkata': 'IST',
  'Asia/Calcutta': 'IST',
  'Asia/Singapore': 'SGT',
  'Asia/Kuala_Lumpur': 'MYT',
  'Asia/Tokyo': 'JST',
  'Asia/Seoul': 'KST',
};

let cachedTzFallbackMap: Map<string, CityEntry> | null = null;

function getTzFallbackMap(): Map<string, CityEntry> {
  if (cachedTzFallbackMap) return cachedTzFallbackMap;
  const m = new Map<string, CityEntry>();
  for (const c of CURATED_CITIES) {
    if (c.lat != null && c.lng != null && !m.has(c.tz)) {
      m.set(c.tz, c);
    }
  }
  const kolkata = m.get('Asia/Kolkata');
  if (kolkata) m.set('Asia/Calcutta', kolkata);
  cachedTzFallbackMap = m;
  return m;
}

let cachedSupportedZones: string[] | null = null;

export function getSupportedTimeZones(): string[] {
  if (cachedSupportedZones) return cachedSupportedZones;
  try {
    const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
    cachedSupportedZones = typeof intl.supportedValuesOf === 'function'
      ? intl.supportedValuesOf('timeZone')
      : [];
  } catch {
    cachedSupportedZones = [];
  }
  return cachedSupportedZones;
}

export function getLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

export function inferLocationFromTimeZone(tz: string): SkyLocation {
  const city = getTzFallbackMap().get(tz);
  if (city && city.lat != null && city.lng != null) {
    return { name: city.name, lat: city.lat, lng: city.lng, src: 'tz' };
  }
  const offsetHours = -new Date().getTimezoneOffset() / 60;
  return {
    name: `UTC${offsetHours >= 0 ? '+' : ''}${offsetHours}`,
    lat: 30,
    lng: offsetHours * 15,
    src: 'approx',
  };
}

export function getTimeZoneInfo(
  date: Date = new Date(),
  tz: string = getLocalTimeZone(),
  locale?: string,
): { abbr: string; long: string; utc: string; zone: string } {
  const off = -date.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '−';
  const hh = pad2(Math.floor(Math.abs(off) / 60));
  const mm = pad2(Math.abs(off) % 60);
  const part = (style: 'short' | 'long'): string => {
    try {
      return (
        getFormatter(undefined, { timeZoneName: style }, locale || 'en-GB')
          .formatToParts(date)
          .find((p) => p.type === 'timeZoneName')?.value || ''
      );
    } catch {
      return '';
    }
  };
  const short = part('short');
  const abbr =
    TZ_ABBR_OVERRIDES[tz] ||
    (short && !/^(GMT|UTC)[+−-]/.test(short)
      ? short
      : `UTC${sign}${Number(hh)}${mm !== '00' ? `:${mm}` : ''}`);
  return {
    abbr,
    long: part('long'),
    utc: `UTC${sign}${hh}:${mm}`,
    zone: tz,
  };
}

function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ø/g, 'o')
    .replace(/_/g, ' ');
}

export function searchCities(
  query: string,
  excludeIds: ReadonlySet<string>,
  catalog: readonly CityEntry[] = CURATED_CITIES,
  limit = 7,
): CityEntry[] {
  const q = normalizeSearch(query.trim());
  if (!q) return [];

  const coveredZones = new Set(catalog.map((c) => c.tz));
  const matches = (s: string) => normalizeSearch(s).includes(q);

  const cities = catalog.filter(
    (c) => !excludeIds.has(c.id) && (matches(c.name) || matches(c.country) || matches(c.tz)),
  );

  const zones: CityEntry[] = getSupportedTimeZones()
    .filter((z) => !coveredZones.has(z) && matches(z))
    .map((z) => ({
      id: `tz-${z}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: (z.split('/').pop() || z).replace(/_/g, ' '),
      country: (z.split('/')[0] || 'Time zone').replace(/_/g, ' '),
      tz: z,
      lat: null,
      lng: null,
    }))
    .filter((c) => !excludeIds.has(c.id));

  const rank = (c: CityEntry) => (normalizeSearch(c.name).startsWith(q) ? 0 : 1);
  return [...cities, ...zones].sort((a, b) => rank(a) - rank(b)).slice(0, limit);
}

export function resolveDefaultCities(
  defaultCities: ReadonlyArray<string | CityEntry> | undefined,
  catalog: readonly CityEntry[] = CURATED_CITIES,
): CityEntry[] {
  const items = defaultCities ?? DEFAULT_CITY_IDS;
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const result: CityEntry[] = [];
  for (const item of items) {
    if (typeof item === 'string') {
      const found = byId.get(item);
      if (found) result.push({ ...found, pin: true });
    } else if (item && item.tz && isValidTimeZone(item.tz)) {
      result.push({ ...item, pin: item.pin ?? true });
    }
  }
  return result;
}
