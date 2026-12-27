import { describe, expect, it } from 'vitest';
import {
  buildMoonLitPath,
  getCompassDirection,
  getDayPart,
  getMoonPhaseName,
  getSkyPalette,
  getSkySnapshot,
  getSubSolarAndLunarPoints,
  getSunPhaseCategory,
  resolveDynamicTheme,
  wrapLongitude,
} from '../../src/astronomy';

describe('astronomy', () => {
  it('wraps longitudes cleanly into [-180, 180)', () => {
    expect(wrapLongitude(0)).toBe(0);
    expect(wrapLongitude(180)).toBe(-180);
    expect(wrapLongitude(-180)).toBe(-180);
    expect(wrapLongitude(540)).toBe(-180);
    expect(wrapLongitude(270)).toBe(-90);
    expect(wrapLongitude(-270)).toBe(90);
  });

  it('resolves dynamic theme as light at midday and dark at midnight in London', () => {
    const london = { lat: 51.51, lng: -0.13 };
    const midday = new Date('2026-06-21T12:00:00Z');
    const midnight = new Date('2026-06-21T00:00:00Z');
    expect(resolveDynamicTheme(midday, london)).toBe('light');
    expect(resolveDynamicTheme(midnight, london)).toBe('dark');
  });

  it('computes sky snapshot with valid solar times and moon illumination', () => {
    const snap = getSkySnapshot(new Date('2026-06-21T12:00:00Z'), {
      name: 'London',
      lat: 51.51,
      lng: -0.13,
      src: 'tz',
    });
    expect(snap.sunAlt).toBeGreaterThan(50);
    expect(snap.frac).toBeGreaterThanOrEqual(0);
    expect(snap.frac).toBeLessThanOrEqual(1);
    expect(snap.times.sunrise.getTime()).toBeLessThan(snap.times.sunset.getTime());
  });

  it('interpolates sky palette across night, horizon, and daytime altitudes', () => {
    const night = getSkyPalette(-20);
    const horizon = getSkyPalette(0);
    const day = getSkyPalette(25);
    expect(night.s0).toBe('#070a1f');
    expect(horizon.s0).toBe('#4a63b8');
    expect(day.s0).toBe('#3d9be0');
    expect(night.cl).not.toBe(day.cl);
  });

  it('returns sub-solar and sub-lunar coordinates within valid lat/lng bounds', () => {
    const { sun, moon } = getSubSolarAndLunarPoints(new Date('2026-03-20T12:00:00Z'));
    expect(sun[0]).toBeGreaterThanOrEqual(-180);
    expect(sun[0]).toBeLessThanOrEqual(180);
    expect(Math.abs(sun[1])).toBeLessThan(5); // near equator at March equinox
    expect(moon[0]).toBeGreaterThanOrEqual(-180);
    expect(moon[0]).toBeLessThanOrEqual(180);
    expect(Math.abs(moon[1])).toBeLessThanOrEqual(30);
  });

  it('classifies moon phases, day parts, sun categories, and compass directions', () => {
    expect(getMoonPhaseName(0.01)).toBe('New moon');
    expect(getMoonPhaseName(0.25)).toBe('First quarter');
    expect(getMoonPhaseName(0.5)).toBe('Full moon');
    expect(getMoonPhaseName(0.75)).toBe('Last quarter');

    const noon = new Date('2026-06-21T12:00:00Z');
    expect(getDayPart(15, noon, noon)).toBe('Daytime');
    expect(getDayPart(2, noon, noon)).toBe('Golden hour');
    expect(getDayPart(-5, new Date('2026-06-21T04:00:00Z'), noon)).toBe('Dawn');
    expect(getDayPart(-5, new Date('2026-06-21T21:00:00Z'), noon)).toBe('Dusk');
    expect(getDayPart(-15, noon, noon)).toBe('Night');

    expect(getSunPhaseCategory(5)).toBe('day');
    expect(getSunPhaseCategory(-3)).toBe('tw');
    expect(getSunPhaseCategory(-10)).toBe('night');

    expect(getCompassDirection(0)).toBe('north');
    expect(getCompassDirection(90)).toBe('east');
    expect(getCompassDirection(180)).toBe('south');
    expect(getCompassDirection(270)).toBe('west');
  });

  it('builds a valid SVG path for moon phase illumination', () => {
    const crescent = buildMoonLitPath(10, 0.25);
    const gibbous = buildMoonLitPath(10, 0.75);
    expect(crescent).toMatch(/^M0 -10A10 10 0 0 1 0 10A5\.00 10 0 0 0 0 -10Z$/);
    expect(gibbous).toMatch(/^M0 -10A10 10 0 0 1 0 10A5\.00 10 0 0 1 0 -10Z$/);
  });
});
