import { describe, expect, it } from 'vitest';
import {
  buildMoonLitPath,
  getCompassDirection,
  getDayPart,
  getMoonPhaseName,
  getPolarDayState,
  getSkyPalette,
  getSkySnapshot,
  getSubSolarAndLunarPoints,
  getSunPhaseCategory,
  projectBodyToScene,
  resolveDynamicTheme,
  wrapLongitude,
  solarDay,
} from '../../src/astronomy';
import { buildSolarArcPath, SKY_SCENE_CFG } from '../../src/scene';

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

  it('projects sun and moon above horizon cleanly in Karachi without obscuring them', () => {
    const cfg = SKY_SCENE_CFG.big;
    const loc = { name: 'Karachi', lat: 24.86, lng: 67.01, src: 'custom' as const };
    const winterMorning = getSkySnapshot(new Date('2026-12-27T09:15:00+05:00'), loc);
    const [sx, sy] = projectBodyToScene(cfg, winterMorning.sunAz, winterMorning.sunAlt);
    const [mx, my] = projectBodyToScene(cfg, winterMorning.moonAz, winterMorning.moonAlt);
    expect(winterMorning.sunAlt).toBeGreaterThan(20);
    expect(winterMorning.moonAlt).toBeGreaterThan(8);
    expect(sx).toBeGreaterThan(25);
    expect(sx).toBeLessThan(375);
    expect(sy).toBeGreaterThan(cfg.top);
    expect(sy).toBeLessThan(cfg.hz - 18);
    expect(mx).toBeGreaterThan(25);
    expect(mx).toBeLessThan(375);
    expect(my).toBeGreaterThan(cfg.top);
    expect(my).toBeLessThan(cfg.hz - 10);

    const summerNoon = getSkySnapshot(new Date('2026-06-21T12:32:00+05:00'), loc);
    const [, summerY] = projectBodyToScene(cfg, summerNoon.sunAz, summerNoon.sunAlt);
    expect(summerY).toBeGreaterThanOrEqual(cfg.top - 1);
  });

  it('keeps equatorial and southern hemisphere projection smooth left-to-right', () => {
    const cfg = SKY_SCENE_CFG.big;
    const sg = { name: 'Singapore', lat: 1.35, lng: 103.82, src: 'custom' as const };
    const sgTimes = ['11:30', '13:15', '15:00'].map((t) =>
      getSkySnapshot(new Date(`2026-03-20T${t}:00+08:00`), sg),
    );
    const sgXs = sgTimes.map((s) => projectBodyToScene(cfg, s.sunAz, s.sunAlt)[0]);
    expect(sgXs[0]!).toBeLessThan(sgXs[1]!);
    expect(sgXs[1]!).toBeLessThan(sgXs[2]!);

    const syd = { name: 'Sydney', lat: -33.87, lng: 151.21, src: 'custom' as const };
    const sydTimes = ['09:00', '13:00', '17:00'].map((t) =>
      getSkySnapshot(new Date(`2026-12-21T${t}:00+11:00`), syd),
    );
    const sydXs = sydTimes.map((s) => projectBodyToScene(cfg, s.sunAz, s.sunAlt)[0]);
    expect(sydXs[0]!).toBeLessThan(sydXs[1]!);
    expect(sydXs[1]!).toBeLessThan(sydXs[2]!);
  });

  it('detects midnight sun and polar night in Tromso and draws midnight-sun arc', () => {
    const cfg = SKY_SCENE_CFG.big;
    const tromso = { name: 'Tromso', lat: 69.65, lng: 18.96, src: 'custom' as const };
    const summer = getSkySnapshot(new Date('2026-06-21T12:00:00+02:00'), tromso);
    const winter = getSkySnapshot(new Date('2026-12-21T12:00:00+01:00'), tromso);
    expect(getPolarDayState(summer.date, tromso, summer.times)).toBe('midnight-sun');
    expect(getPolarDayState(winter.date, tromso, winter.times)).toBe('polar-night');
    expect(buildSolarArcPath(cfg, summer).startsWith('M')).toBe(true);
    expect(buildSolarArcPath(cfg, winter)).toBe('');
  });
});

describe('civil daylight boundaries', () => {
  it('detects a short Alaskan night between hourly samples', () => {
    const at = new Date('2026-05-11T02:24:00-08:00');
    const place = { lat: 71.29, lng: -156.79, tz: 'America/Anchorage' };
    const day = solarDay(at, place);
    expect(day.state).toBe('normal');
    expect(day.events.map(e => e.kind)).toEqual(['sunset','sunrise']);
    expect(resolveDynamicTheme(at, place)).toBe('dark');
    expect(day.daylight).toBeLessThan(1440);
  });

  it('uses actual elapsed minutes across both New York time changes', () => {
    const place = { lat: 40.71, lng: -74, tz: 'America/New_York' };
    for (const [date, hours] of [['2026-03-08',23], ['2026-11-01',25]] as const) {
      const day = solarDay(new Date(date+'T12:00:00Z'), place);
      expect(day.end - day.start).toBe(hours * 3600000);
    }
  });

  it('keeps the full Oslo summer arc moving forward', () => {
    const snap = getSkySnapshot(new Date('2026-06-21T12:00:00Z'), {
      name:'Oslo', lat:59.91, lng:10.75, tz:'Europe/Oslo', src:'custom',
    });
    const xs = Array.from(buildSolarArcPath(SKY_SCENE_CFG.big,snap).matchAll(/[ML]([0-9.]+)/g), m => Number(m[1]));
    expect(xs.length).toBeGreaterThan(40);
    expect(xs).toEqual([...xs].sort((a,b) => a-b));
  });
});

it('gives Tokyo sunset priority on a New York device at midnight', () => {
  const now = new Date('2026-03-15T00:00:00-04:00');
  const loc = { lat: 35.68, lng: 139.69, tz: 'Asia/Tokyo' };
  const next = solarDay(now, loc).events.find(e => e.at > now)!;
  expect(next.kind).toBe('sunset');
  expect((+next.at - +now) / 36e5).toBeCloseTo(4.8, 1);
});
