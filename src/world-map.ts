import { geoCircle, geoGraticule10, geoNaturalEarth1, geoPath, type GeoPath, type GeoProjection } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import countries110m from 'world-atlas/countries-110m.json';
import { buildMoonLitPath, getMoonIllumination, getSubSolarAndLunarPoints, wrapLongitude } from './astronomy';
import { formatClockParts, getZoneParts, pad2 } from './cities';
import { fmtMsg } from './i18n';
import { escHtml, iconSvg } from './icons';
import type { CityEntry, SkyClockMessages } from './types';

interface WorldMapCache {
  proj: GeoProjection;
  path: GeoPath;
  height: number;
  sphere: string;
  grat: string;
  land: string;
  borders: string;
}

let cachedMap: WorldMapCache | null = null;

function getWorldMapCache(): WorldMapCache {
  if (cachedMap) return cachedMap;

  const topo = countries110m as unknown as Topology<{
    land: GeometryCollection;
    countries: GeometryCollection;
  }>;
  const sphereObj = { type: 'Sphere' as const };
  const proj = geoNaturalEarth1().fitWidth(400, sphereObj);
  const path = geoPath(proj).digits(1);
  const bounds = path.bounds(sphereObj);
  const height = Math.ceil(bounds[1][1]) + 1;

  cachedMap = {
    proj,
    path,
    height,
    sphere: path(sphereObj) || '',
    grat: path(geoGraticule10()) || '',
    land: path(feature(topo, topo.objects.land)) || '',
    borders: path(mesh(topo, topo.objects.countries, (a, b) => a !== b)) || '',
  };
  return cachedMap;
}

export function getWorldMapHeight(): number {
  return getWorldMapCache().height;
}

export function buildWorldMapSvg(
  uid: string,
  catalog: readonly CityEntry[],
  messages?: SkyClockMessages,
): string {
  const m = getWorldMapCache();
  const lights = catalog
    .filter((c): c is CityEntry & { lat: number; lng: number } => c.lat != null && c.lng != null)
    .map((c) => {
      const p = m.proj([c.lng, c.lat]);
      return p ? `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="1.15"/>` : '';
    })
    .join('');

  return `<svg class="sc-wm-svg" viewBox="0 0 400 ${m.height}" role="img" aria-label="${escHtml(messages?.ariaWorldMap ?? 'Day and night world map')}">
    <defs>
      <radialGradient id="${uid}-sung">
        <stop offset="0" stop-color="#fff3a6"/>
        <stop offset=".35" stop-color="#ffd23f" stop-opacity=".75"/>
        <stop offset="1" stop-color="#ffb020" stop-opacity="0"/>
      </radialGradient>
      <filter id="${uid}-blur" x="-5%" y="-5%" width="110%" height="110%">
        <feGaussianBlur stdDeviation="1.4"/>
      </filter>
      <clipPath id="${uid}-sph"><path d="${m.sphere}"/></clipPath>
      <clipPath id="${uid}-night"><path class="sc-wm-nclip"/></clipPath>
    </defs>
    <path class="sc-wm-ocean" d="${m.sphere}"/>
    <path class="sc-wm-grat" d="${m.grat}"/>
    <path class="sc-wm-land" d="${m.land}"/>
    <path class="sc-wm-border" d="${m.borders}"/>
    <g clip-path="url(#${uid}-sph)">
      <path class="sc-wm-n sc-wm-n0"/>
      <path class="sc-wm-n sc-wm-n1"/>
      <path class="sc-wm-n sc-wm-n2"/>
      <path class="sc-wm-n sc-wm-n3"/>
      <path class="sc-wm-n sc-wm-n4"/>
      <path class="sc-wm-term" filter="url(#${uid}-blur)"/>
    </g>
    <g class="sc-wm-lights" clip-path="url(#${uid}-night)">${lights}</g>
    <path class="sc-wm-edge" d="${m.sphere}"/>
    <g class="sc-wm-sun">
      <circle class="sc-wm-glow" r="13" fill="url(#${uid}-sung)"/>
      <circle class="sc-wm-core" r="3.8"/>
    </g>
    <g class="sc-wm-moon">
      <circle class="sc-wm-mg" r="9"/>
      <circle class="sc-wm-md" r="4.4"/>
      <path class="sc-wm-ml"/>
    </g>
    <g class="sc-wm-pins"></g>
  </svg>`;
}

export function paintWorldMap(
  pop: Element,
  date: Date,
  use12h: boolean,
  messages?: SkyClockMessages,
): void {
  const svg = pop.querySelector('.sc-wm-svg');
  if (!svg) return;
  const m = getWorldMapCache();
  const sp = getSubSolarAndLunarPoints(date);
  const anti: [number, number] = [wrapLongitude(sp.sun[0] + 180), -sp.sun[1]];
  const circ = (r: number) => geoCircle().center(anti).radius(r).precision(2)();

  // Twilight bands: horizon (90), civil -6° (84), nautical -12° (78), astronomical -18° (72); n0 feathers edge
  const bands: Array<[number, number]> = [
    [0, 91.5],
    [1, 90],
    [2, 84],
    [3, 78],
    [4, 72],
  ];
  for (const [idx, radius] of bands) {
    svg.querySelector(`.sc-wm-n${idx}`)?.setAttribute('d', m.path(circ(radius)) || '');
  }
  svg.querySelector('.sc-wm-nclip')?.setAttribute('d', m.path(circ(87)) || '');
  const terminatorRing = circ(90).coordinates[0];
  if (terminatorRing) {
    svg
      .querySelector('.sc-wm-term')
      ?.setAttribute('d', m.path({ type: 'LineString', coordinates: terminatorRing }) || '');
  }

  const sunPt = m.proj(sp.sun);
  const moonPt = m.proj(sp.moon);
  if (sunPt && moonPt) {
    const [sx, sy] = sunPt;
    const [mx, my] = moonPt;
    const mi = getMoonIllumination(date);
    let dx = sx - mx;
    if (Math.abs(dx) > 200) dx -= Math.sign(dx) * 400;

    svg.querySelector('.sc-wm-sun')?.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`);
    svg.querySelector('.sc-wm-moon')?.setAttribute('transform', `translate(${mx.toFixed(1)} ${my.toFixed(1)})`);
    const ml = svg.querySelector('.sc-wm-ml');
    if (ml) {
      ml.setAttribute('d', buildMoonLitPath(4.4, mi.fraction));
      ml.setAttribute('transform', `rotate(${((Math.atan2(sy - my, dx) * 180) / Math.PI).toFixed(1)})`);
    }
  }

  const z = getZoneParts(date, 'UTC');
  const fmtCoord = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(0)}°${v >= 0 ? pos : neg}`;
  const utcParts = formatClockParts(date, 'UTC', false, use12h, pop.closest<HTMLElement>('[lang]')?.lang);
  const utcT = utcParts.ap ? `${utcParts.t} ${utcParts.ap}` : utcParts.t || `${pad2(z.h)}:${pad2(z.mi)}`;
  const latLbl = fmtCoord(sp.sun[1], 'N', 'S');
  const lngLbl = fmtCoord(sp.sun[0], 'E', 'W');

  const chip = pop.querySelector('.sc-wm-chip');
  if (chip) {
    const overhead = messages
      ? fmtMsg(messages.mapOverhead, { lat: latLbl, lng: lngLbl })
      : `overhead at ${latLbl} ${lngLbl}`;
    chip.innerHTML = `${iconSvg('clock')}UTC ${escHtml(utcT)}<i></i>${iconSvg('sun')}${escHtml(overhead)}`;
  }
  const mapLabel = messages
    ? fmtMsg(messages.ariaWorldMapLabel, { time: utcT, lat: latLbl, lng: lngLbl })
    : `Day and night world map at ${utcT} UTC. The sun is overhead at ${latLbl} ${lngLbl}; night covers the shaded half.`;
  svg.setAttribute('aria-label', mapLabel);
}

export function renderWorldMapPins(pop: Element, places: readonly CityEntry[]): void {
  const g = pop.querySelector('.sc-wm-pins');
  if (!g) return;
  const m = getWorldMapCache();
  const boxes: Array<[number, number, number, number]> = [];
  const seen = new Set<string>();

  g.innerHTML = places
    .map((c, idx) => {
      if (c.lat == null || c.lng == null || seen.has(c.id)) return '';
      const p = m.proj([c.lng, c.lat]);
      if (!p) return '';
      seen.add(c.id);
      const w = c.name.length * 4.7 + 4;
      const candidates: Array<[number, number, 'start' | 'end']> = [
        [6, -4, 'start'],
        [6, 10, 'start'],
        [-6, -4, 'end'],
        [-6, 10, 'end'],
      ];
      const available =
        candidates.find(([ox, oy, anchor]) => {
          const x0 = anchor === 'start' ? p[0] + ox : p[0] + ox - w;
          const y0 = p[1] + oy - 8;
          return (
            x0 > 1 &&
            x0 + w < 399 &&
            !boxes.some((b) => x0 < b[2] && x0 + w > b[0] && y0 < b[3] && y0 + 10 > b[1])
          );
        });
      const pick = available ?? candidates[0]!;

      const x0 = pick[2] === 'start' ? p[0] + pick[0] : p[0] + pick[0] - w;
      if (available) boxes.push([x0, p[1] + pick[1] - 8, x0 + w, p[1] + pick[1] + 2]);

      return `<g class="sc-wm-pin${idx === 0 ? ' sc-wm-here' : ''}" data-id="${escHtml(c.id)}" transform="translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})"><title>${escHtml(c.name)}</title><circle class="sc-wm-halo" r="6.5"/><circle class="sc-wm-dot" r="2.6"/><text class="${available ? '' : 'sc-crowded'}" x="${pick[0]}" y="${pick[1]}" text-anchor="${pick[2]}">${escHtml(c.name)}</text></g>`;
    })
    .join('');
}
