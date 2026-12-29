import { getZoneOffsetMinutes, getZoneParts, isValidTimeZone, pad2 } from './cities';

export const DAY = 86_400_000;
export const MINUTE = 60_000;

export function dayIn(date: Date, tz: string): string {
  const { y, mo, d } = getZoneParts(date, tz);
  return `${y}-${pad2(mo)}-${pad2(d)}`;
}

export function timeIn(date: Date, tz: string): string {
  const { h, mi } = getZoneParts(date, tz);
  return `${pad2(h)}:${pad2(mi)}`;
}

// Use UTC arithmetic for civil dates. Local midnight can be missing or repeated.
export function addDays(day: string, count: number): string {
  return new Date(Date.parse(day) + DAY * count).toISOString().slice(0, 10);
}

export function addMonths(day: string, count: number): string {
  const d = new Date(day);
  const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + count, 1);
  const last = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + count + 1, 0);
  return new Date(Math.min(first + (d.getUTCDate() - 1) * DAY, last)).toISOString().slice(0, 10);
}

/** A skipped wall time has no matches and a repeated one has two. */
export function possibleTimes(day: string, time: string, tz: string): number[] {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time) || !isValidTimeZone(tz)) return [];
  const wall = Date.parse(day + 'T' + time + ':00Z');
  if (!Number.isFinite(wall)) return [];
  const offsets = new Set([-DAY, 0, DAY].map(delta => getZoneOffsetMinutes(new Date(wall + delta), tz)));
  return [...offsets].map(offset => wall - offset * MINUTE).filter(at => {
    const d = new Date(at);
    return dayIn(d, tz) === day && timeIn(d, tz) === time;
  }).sort((a, b) => a - b);
}

export function offsetLabel(at: number, tz: string): string {
  const offset = getZoneOffsetMinutes(new Date(at), tz);
  return 'UTC' + (offset < 0 ? '-' : '+') + pad2(Math.floor(Math.abs(offset) / 60)) + ':' + pad2(Math.abs(offset) % 60);
}
