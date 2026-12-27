import {
  buildMoonLitPath,
  clamp01,
  getCompassDirection,
  getMoonPhaseName,
  getSkyPalette,
  getSunAltitudeDeg,
  mixHex,
  projectBodyToScene,
  type SceneGeometry,
} from './astronomy';
import { isoDay } from './cities';
import type { SkySnapshot } from './types';
import SunCalc from 'suncalc';

export const SKY_SCENE_CFG: Record<'big' | 'mini', SceneGeometry> = {
  big: { w: 400, h: 200, hz: 132, top: 26, sr: 15, mr: 11 },
  mini: { w: 64, h: 36, hz: 25, top: 6, sr: 4.4, mr: 3.6 },
};

const CLOUD_PATH =
  'M6 16C1 16 0 9 5 8C5 3 12 1 15 5C17 0 26 0 28 6C33 5 37 9 34 13C37 16 34 16 32 16Z';

export function buildSkySceneSvg(mini: boolean, uid: string): string {
  const c = SKY_SCENE_CFG[mini ? 'mini' : 'big'];
  const u = `${uid}-${mini ? 'm' : 'b'}`;

  let seed = mini ? 11 : 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const stars = Array.from({ length: mini ? 6 : 34 }, (_, i) => {
    const x = (rnd() * c.w).toFixed(1);
    const y = (c.top * 0.3 + rnd() * (c.hz - c.top) * 0.95).toFixed(1);
    const del = (-rnd() * 4).toFixed(2);
    return !mini && i % 6 === 0
      ? `<path class="sc-tw" style="animation-delay:${del}s" transform="translate(${x} ${y})" d="M0-3.2L.8-.8 3.2 0 .8.8 0 3.2-.8.8-3.2 0-.8-.8Z"/>`
      : `<circle class="sc-tw" style="animation-delay:${del}s" cx="${x}" cy="${y}" r="${
          mini ? (0.35 + rnd() * 0.4).toFixed(2) : (0.5 + rnd() * 1.1).toFixed(2)
        }"/>`;
  }).join('');

  const cloud = (y: number, s: number, dur: number, del: number, fx: number, tx: number) =>
    `<g class="sc-drift" style="--dur:${dur}s;--del:${del}s;--fx:${fx}px;--tx:${tx}px"><g transform="translate(0 ${y}) scale(${s})"><path class="sc-cloud" d="${CLOUD_PATH}"/></g></g>`;

  const arc = mini
    ? ''
    : '<path class="sc-sarc" fill="none" stroke-width="1.4" stroke-dasharray="2 5" stroke-linecap="round"/>';

  const rays = mini
    ? ''
    : `<g class="sc-rays">${Array.from(
        { length: 12 },
        (_, i) =>
          `<rect x="-1.6" y="${-(c.sr + 11)}" width="3.2" height="7" rx="1.6" transform="rotate(${i * 30})"/>`,
      ).join('')}</g>`;

  const sun = `<g class="sc-sun"><circle class="sc-sglow" r="${c.sr * 3}" fill="url(#${u}g)"/>${rays}<circle class="sc-sdisc" r="${c.sr}"/></g>`;

  const craters = mini
    ? ''
    : `<g class="sc-crat" clip-path="url(#${u}c)"><circle cx="-3" cy="-3" r="2.2"/><circle cx="3.5" cy="2" r="1.6"/><circle cx="-1" cy="4.6" r="1.1"/><circle cx="4" cy="-4.6" r=".9"/></g>`;

  const moon = `<g class="sc-moon"><circle class="sc-mglow" r="${c.mr * 2.8}" fill="url(#${u}m)"/><circle class="sc-mdark" r="${c.mr}"/><path class="sc-mlit"/>${craters}</g>`;

  const houses: Array<[number, number, number, number, Array<[number, number, number, number]>]> = [
    [250, 138, 22, 24, [[256, 145, 6, 6]]],
    [
      279,
      131,
      27,
      31,
      [
        [284, 139, 6, 6],
        [295, 139, 6, 6],
        [289.5, 150, 6, 8],
      ],
    ],
    [313, 143, 19, 19, [[319, 149, 6, 6]]],
  ];

  const hills = mini
    ? '<path class="sc-h2" d="M0 27C12 22 22 23 32 26S52 21 64 24V36H0Z"/><path class="sc-h1" d="M0 31C16 27 30 29 40 30S56 27 64 29V36H0Z"/>'
    : `<path class="sc-h3" d="M0 124C50 104 105 108 150 118S250 98 310 110 375 118 400 112V200H0Z"/>
      <path class="sc-h2" d="M0 146C55 128 120 132 175 142S275 124 335 136 392 140 400 138V200H0Z"/>
      <g class="sc-town">${houses
        .map(
          ([x, y, w, h, wins]) =>
            `<rect class="sc-ho" x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/><path class="sc-ro" d="M${x - 4} ${y + 2}L${x + w / 2} ${y - 13}L${x + w + 4} ${y + 2}Z"/>${wins
              .map(
                ([a, b, ww, hh]) =>
                  `<rect class="sc-wb" x="${a}" y="${b}" width="${ww}" height="${hh}" rx="1"/><rect class="sc-win" x="${a}" y="${b}" width="${ww}" height="${hh}" rx="1"/>`,
              )
              .join('')}`,
        )
        .join('')}</g>
      <path class="sc-h1" d="M0 168C70 150 145 158 215 164S330 150 400 158V200H0Z"/>
      <g class="sc-trees"><rect class="sc-tk" x="58" y="146" width="3" height="12" rx="1"/><circle class="sc-tc" cx="59.5" cy="142" r="9"/><rect class="sc-tk" x="82" y="152" width="2.6" height="9" rx="1"/><circle class="sc-tc" cx="83.3" cy="148.5" r="6.5"/><rect class="sc-tk" x="372" y="146" width="2.6" height="10" rx="1"/><circle class="sc-tc" cx="373.3" cy="142.5" r="7"/></g>`;

  const clouds = mini
    ? cloud(7, 0.34, 46, -12, -14, 70)
    : cloud(30, 1.1, 80, -12, -60, 440) +
      cloud(56, 0.8, 115, -70, -60, 440) +
      cloud(18, 0.62, 150, -110, -60, 440);

  return `<svg class="sc-sky-svg" data-mini="${mini ? 1 : 0}" viewBox="0 0 ${c.w} ${c.h}" preserveAspectRatio="xMidYMid slice" ${
    mini ? 'aria-hidden="true" focusable="false"' : 'role="img" aria-label="Live astronomical sky"'
  }>
    <defs>
      <linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1">
        <stop class="sc-st0" offset="0"/>
        <stop class="sc-st1" offset=".45"/>
        <stop class="sc-st2" offset="${(c.hz / c.h).toFixed(2)}"/>
      </linearGradient>
      <radialGradient id="${u}g">
        <stop offset="0" stop-color="#fff3a6" stop-opacity=".95"/>
        <stop offset=".45" stop-color="#ffd23f" stop-opacity=".35"/>
        <stop offset="1" stop-color="#ffd23f" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${u}m">
        <stop offset="0" stop-color="#eef3ff" stop-opacity=".55"/>
        <stop offset="1" stop-color="#eef3ff" stop-opacity="0"/>
      </radialGradient>
      <clipPath id="${u}c"><path class="sc-mclip"/></clipPath>
    </defs>
    <rect width="${c.w}" height="${c.h}" fill="url(#${u}s)"/>
    <g class="sc-stars">${stars}</g>${mini ? '' : '<line class="sc-shoot" x1="300" y1="22" x2="318" y2="14"/>'}${arc}
    ${moon}${sun}
    <g class="sc-clouds">${clouds}</g>
    ${hills}
  </svg>`;
}

export function buildSolarArcPath(cfg: SceneGeometry, snapshot: SkySnapshot): string {
  const { sunrise, sunset } = snapshot.times;
  if (Number.isNaN(sunrise.getTime()) || Number.isNaN(sunset.getTime())) return '';
  const pts: Array<[number, number]> = [];
  for (let t = sunrise.getTime(); t <= sunset.getTime() + 1; t += 15 * 6e4) {
    const pos = SunCalc.getPosition(new Date(t), snapshot.loc.lat, snapshot.loc.lng);
    pts.push(
      projectBodyToScene(
        cfg,
        (pos.azimuth * 180) / Math.PI,
        (pos.altitude * 180) / Math.PI,
        snapshot.loc.lat,
      ),
    );
  }
  return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
}

export function describeSkySnapshot(s: SkySnapshot): string {
  const up = (name: string, alt: number, az: number) =>
    alt > 0
      ? `${name} ${Math.round(alt)}° above the horizon in the ${getCompassDirection(az + 180)}`
      : `${name} below the horizon`;
  return `${up('Sun', s.sunAlt, s.sunAz)}; ${up('moon', s.moonAlt, s.moonAz)}, ${getMoonPhaseName(s.phase).toLowerCase()}, ${Math.round(s.frac * 100)}% lit`;
}

export function paintSkySceneSvg(svg: SVGSVGElement | null, s: SkySnapshot): void {
  if (!svg) return;
  const isMini = svg.dataset.mini === '1';
  const cfg = SKY_SCENE_CFG[isMini ? 'mini' : 'big'];
  const p = getSkyPalette(s.sunAlt);
  const q = (sel: string) => svg.querySelector(sel);
  const all = (sel: string, fn: (el: Element) => void) => svg.querySelectorAll(sel).forEach(fn);

  const night = clamp01((-s.sunAlt - 2) / 10);
  const day = clamp01((s.sunAlt + 4) / 12);
  svg.style.setProperty('--night', night.toFixed(3));
  svg.style.setProperty('--day', day.toFixed(3));

  q('.sc-st0')?.setAttribute('stop-color', p.s0);
  q('.sc-st1')?.setAttribute('stop-color', p.s1);
  q('.sc-st2')?.setAttribute('stop-color', p.s2);
  q('.sc-h3')?.setAttribute('fill', p.h3);
  q('.sc-h2')?.setAttribute('fill', p.h2);
  q('.sc-h1')?.setAttribute('fill', p.h1);

  all('.sc-ho', (e) => e.setAttribute('fill', p.ho));
  all('.sc-ro', (e) => e.setAttribute('fill', p.ro));
  all('.sc-cloud', (e) => e.setAttribute('fill', p.cl));
  all('.sc-wb', (e) => e.setAttribute('fill', mixHex('#bfe0f5', '#1c2045', night)));
  all('.sc-tc', (e) => e.setAttribute('fill', mixHex(p.h1, '#0d1a12', 0.22)));
  all('.sc-tk', (e) => e.setAttribute('fill', mixHex('#7a5236', '#16142a', night)));

  q('.sc-sdisc')?.setAttribute('fill', mixHex('#ff8c3a', '#ffd23f', clamp01((s.sunAlt + 1) / 12)));

  const [sx, sy] = projectBodyToScene(cfg, s.sunAz, s.sunAlt, s.loc.lat);
  const [mx, my] = projectBodyToScene(cfg, s.moonAz, s.moonAlt, s.loc.lat);
  q('.sc-sun')?.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`);
  q('.sc-moon')?.setAttribute('transform', `translate(${mx.toFixed(1)} ${my.toFixed(1)})`);

  const rot = ((Math.atan2(sy - my, sx - mx) * 180) / Math.PI).toFixed(1);
  const lit = buildMoonLitPath(cfg.mr, s.frac);
  for (const sel of ['.sc-mlit', '.sc-mclip']) {
    const el = q(sel);
    if (el) {
      el.setAttribute('d', lit);
      el.setAttribute('transform', `rotate(${rot})`);
    }
  }

  const mdark = q('.sc-mdark');
  if (mdark) {
    mdark.setAttribute('fill', mixHex('#dfe6f5', '#262b55', night));
    mdark.setAttribute('fill-opacity', (0.22 + 0.68 * night).toFixed(2));
  }
  q('.sc-mlit')?.setAttribute('fill-opacity', (0.72 + 0.28 * night).toFixed(2));
  q('.sc-mglow')?.setAttribute('opacity', (s.frac * night).toFixed(2));

  const arc = q('.sc-sarc') as SVGPathElement | null;
  if (arc) {
    const dayKey = `${isoDay(s.date)}|${s.loc.lat.toFixed(2)}|${s.loc.lng.toFixed(2)}`;
    if (arc.dataset.day !== dayKey) {
      arc.dataset.day = dayKey;
      arc.setAttribute('d', buildSolarArcPath(cfg, s));
    }
    arc.setAttribute('stroke', `rgba(255,255,255,${(0.6 - 0.42 * night).toFixed(2)})`);
  }

  if (!isMini) {
    svg.setAttribute('aria-label', describeSkySnapshot(s));
  }
}

export function buildScrubberGradient(now: Date, lat: number, lng: number): string {
  return Array.from({ length: 25 }, (_, h) => {
    const d = new Date(now);
    d.setHours(h, 0, 0, 0);
    const alt = getSunAltitudeDeg(d, lat, lng);
    return `${getSkyPalette(alt).s1} ${((h / 24) * 100).toFixed(1)}%`;
  }).join(', ');
}
