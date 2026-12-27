import { describe, expect, it } from 'vitest';
import {
  CURATED_CITIES,
  DEFAULT_CITY_IDS,
  formatClockParts,
  getRelativeZone,
  inferLocationFromTimeZone,
  isValidTimeZone,
  resolveDefaultCities,
  searchCities,
} from '../../src/cities';

describe('cities & timezones', () => {
  it('validates IANA timezones accurately', () => {
    expect(isValidTimeZone('Europe/London')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('Invalid/Timezone_XYZ')).toBe(false);
    expect(CURATED_CITIES.every((c) => isValidTimeZone(c.tz))).toBe(true);
  });

  it('formats 12h and 24h clock strings consistently', () => {
    const date = new Date('2026-06-21T15:07:09Z');
    expect(formatClockParts(date, 'UTC', false, true)).toEqual({ t: '3:07', ap: 'PM' });
    expect(formatClockParts(date, 'UTC', true, true)).toEqual({ t: '3:07:09', ap: 'PM' });
    expect(formatClockParts(date, 'UTC', false, false)).toEqual({ t: '15:07', ap: '' });
    expect(formatClockParts(new Date('2026-06-21T00:05:00Z'), 'UTC', false, true)).toEqual({
      t: '12:05',
      ap: 'AM',
    });
  });

  it('searches cities by name, country, and diacritic-insensitive match while excluding existing IDs', () => {
    const results = searchCities('sao paulo', new Set());
    expect(results[0]?.name).toBe('São Paulo');

    const filtered = searchCities('london', new Set(['london-europe-london']));
    expect(filtered.some((c) => c.id === 'london-europe-london')).toBe(false);

    const byCountry = searchCities('japan', new Set());
    expect(byCountry.some((c) => c.name === 'Tokyo')).toBe(true);
  });

  it('resolves neutral default cities cleanly', () => {
    const defaults = resolveDefaultCities(undefined, CURATED_CITIES);
    expect(defaults.map((c) => c.id)).toEqual([...DEFAULT_CITY_IDS]);
    expect(defaults.every((c) => c.pin === true)).toBe(true);
  });

  it('infers coordinates from known IANA timezones', () => {
    const loc = inferLocationFromTimeZone('Asia/Tokyo');
    expect(loc.name).toBe('Tokyo');
    expect(loc.src).toBe('tz');
    expect(loc.lat).toBeCloseTo(35.68, 1);
  });

  it('computes relative day and offset string', () => {
    const rel = getRelativeZone(new Date('2026-06-21T12:00:00Z'), 'UTC');
    expect(['Today', 'Tomorrow', 'Yesterday']).toContain(rel.day);
    expect(typeof rel.off).toBe('string');
  });
});
