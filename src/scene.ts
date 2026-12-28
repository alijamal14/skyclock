import {
  buildMoonLitPath,
  clamp01,
  getCompassDirection,
  getCompassKey,
  getMoonPhaseKey,
  getMoonPhaseName,
  solarDay,
  getSkyPalette,
  getSunAltitudeDeg,
  mixHex,
  projectBodyToScene,
  type SceneGeometry,
} from './astronomy';

import type { SkyClockMessages, SkySnapshot } from './types';


export const SKY_SCENE_CFG: Record<'big' | 'mini', SceneGeometry> = {
  big: { w: 400, h: 200, hz: 112, top: 36, sr: 15, mr: 11 },
  mini: { w: 64, h: 36, hz: 23, top: 7, sr: 4.4, mr: 3.6 },
};

const CLOUD_PATHS = [
  'M6 16C1 16 0 10.5 4.5 9C5 4.5 10.5 2 14.5 4.8C17.5 0.5 25.5 0.5 28.5 5.6C33 4.8 36.8 8.2 35.2 12.2C38.5 13 37.8 16 34 16Z',
  'M5 14C1 14 0.5 9.8 4.8 8.8C6 5.2 11.2 3.8 15.2 6.2C18.5 2.5 26 2.8 29 6.8C33.5 6 38.5 8 39 11.2C41 12 40.2 14 37 14Z',
  'M4 11C1 11 0.5 8.2 3.8 7.5C6.2 4.5 12.5 4.2 16 6.2C19.5 3.6 25.8 4.4 28.2 7.2C31.5 6.8 35.2 8.2 34.8 11Z',
] as const;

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

  const cloud = (
    shapeIdx: 0 | 1 | 2,
    y: number,
    s: number,
    dur: number,
    del: number,
    fx: number,
    tx: number,
    op = 1,
  ) => {
    const d = CLOUD_PATHS[shapeIdx];
    const shade = mini
      ? ''
      : `<path class="sc-cloud-shade" transform="translate(0 1.6)" d="${d}"/>`;
    return `<g class="sc-drift" style="--dur:${dur}s;--del:${del}s;--fx:${fx}px;--tx:${tx}px"><g transform="translate(0 ${y}) scale(${s})" opacity="${op}">${shade}<path class="sc-cloud" d="${d}"/></g></g>`;
  };

  const arc = mini
    ? ''
    : '<path class="sc-sarc" fill="none" stroke-width="1.65" stroke-dasharray="2.5 5" stroke-linecap="round"/>';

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

  const hills = mini
    ? `<path class="sc-h2" fill="url(#${u}h2)" d="M0 25C12 21 22 22 32 24S52 21 64 23V36H0Z"/><path class="sc-h1" fill="url(#${u}h1)" d="M0 29C16 26 30 28 40 29S56 26 64 28V36H0Z"/>`
    : `<rect class="sc-haze" x="0" y="${c.hz - 26}" width="${c.w}" height="34" fill="url(#${u}hz)"/>
      <g transform="scale(1.06383)"><g class="sc-land" filter="url(#${u}dusk)"><path d="M0 110Q41 101 90 116T190 111T291 109T376 105V188H0Z" fill="#77babc" opacity=".45"/>
<path d="M0 115Q44 106 101 116T221 116T376 110V188H0Z" fill="url(#${u}va)"/>
<path d="M0 121Q66 125 128 133T272 125T376 120V188H0Z" fill="url(#${u}vb)"/>
<g fill="none" stroke="#337087" stroke-linecap="round" stroke-width="1.3"><path d="M211 83q4 -2 6 1 1 -4 5 -4"/><path d="M225 87q3 -2 5 1 0 -3 4 -3"/></g>
<use href="#${u}vtree" transform="translate(248 140) scale(1.18)"/><use href="#${u}vtree" transform="translate(259 137) scale(.85)"/>
<use href="#${u}vhome" transform="translate(268 142) scale(1.04)"/><use href="#${u}vhome" transform="translate(300 144) scale(.72)"/><use href="#${u}vhome" transform="translate(248 146) scale(.73)"/>
<path d="M0 152 Q35 133 109 142T246 143T376 137V188H0Z" fill="url(#${u}vc)"/>
<path d="M95 195 Q119 171 189 164 C249 159 221 149 268 144 Q244 149 241 156C232 171 163 166 143 195Z" fill="#f1da97" opacity=".87"/>
<use href="#${u}vtree" transform="translate(47 151) scale(1.5)"/><use href="#${u}vtree" transform="translate(66 148) scale(.97)"/><use href="#${u}vtree" transform="translate(337 144) scale(1.15)"/>
<path d="M0 154Q57 153 130 188H0Z" fill="#348f69"/><path d="M376 146 Q321 146 207 188 H376Z" fill="#19796e" opacity=".75"/>
</g><g fill="#ffda81" class="sc-lights" opacity="0"><rect x="282" y="129" width="3" height="4" rx=".6"/><rect x="296" y="130" width="3" height="4" rx=".6"/><rect x="258" y="136" width="3" height="4" rx=".6"/><rect x="267" y="137" width="3" height="4" rx=".6"/><rect x="311" y="136" width="3" height="4" rx=".6"/><rect x="320" y="136" width="3" height="4" rx=".6"/></g></g>`;

  const clouds = mini
    ? cloud(0, 8, 0.34, 46, -12, -14, 70, 0.92)
    : cloud(0, 52, 1.05, 88, -14, -64, 444, 0.9) +
      cloud(1, 46, 0.84, 122, -76, -64, 444, 0.78) +
      cloud(2, 42, 0.72, 158, -118, -64, 444, 0.62);

  return `<svg class="sc-sky-svg" data-mini="${mini ? 1 : 0}" viewBox="0 0 ${c.w} ${c.h}" preserveAspectRatio="xMidYMid slice" ${
    mini ? 'aria-hidden="true" focusable="false"' : 'role="img" aria-label="Live astronomical sky"'
  }>
    <defs>${mini ? '' : `<filter id="${u}dusk" color-interpolation-filters="sRGB">
      <feColorMatrix class="sc-dusk" type="matrix"/>
    </filter>
    <linearGradient id="${u}va" x2="0.65" y2=".9"><stop stop-color="#d6eaa1"/><stop offset="1" stop-color="#7abd99"/></linearGradient>
<linearGradient id="${u}vb" x2="0.5" y2="1"><stop stop-color="#a4d886"/><stop offset="1" stop-color="#50af87"/></linearGradient>
<linearGradient id="${u}vc" x2=".95" y2=".7"><stop stop-color="#64bd86"/><stop offset="1" stop-color="#268a79"/></linearGradient>
<g id="${u}vtree"><path stroke="#365e50" stroke-width="2" d="M0 0V-17"/><ellipse fill="#398b68" cy="-15" rx="6" ry="10"/><ellipse fill="#67ae67" cy="-18" cx="-2" rx="4" ry="7"/></g>
<g id="${u}vhome"><path d="M0 0V-18L10-29 20-18V0Z" fill="#fff4d9"/><path d="M20 0V-18H36V0Z" fill="#e4c5a2"/><path d="M9-29H27L39-17H20Z" fill="#d76449"/><path d="M-2-17L9-29 21-17" fill="none" stroke="#af4535" stroke-width="2.2" stroke-linejoin="round"/><path d="M4 0V-10H10V0 M12-14H16V-9H12Z M26-13H30V-8H26Z" fill="#507586"/></g>`}
      <linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1">
        <stop class="sc-st0" offset="0"/>
        <stop class="sc-st1" offset=".45"/>
        <stop class="sc-st2" offset="${(c.hz / c.h).toFixed(2)}"/>
      </linearGradient>
      <linearGradient id="${u}hz" x1="0" y1="0" x2="0" y2="1">
        <stop class="sc-hza" offset="0" stop-opacity="0"/>
        <stop class="sc-hza" offset="1" stop-opacity=".42"/>
      </linearGradient>
      <linearGradient id="${u}h3" x1="0" y1="0" x2="0" y2="1">
        <stop class="sc-h3a" offset="0"/>
        <stop class="sc-h3b" offset="1"/>
      </linearGradient>
      <linearGradient id="${u}h2" x1="0" y1="0" x2="0" y2="1">
        <stop class="sc-h2a" offset="0"/>
        <stop class="sc-h2b" offset="1"/>
      </linearGradient>
      <linearGradient id="${u}h1" x1="0" y1="0" x2="0" y2="1">
        <stop class="sc-h1a" offset="0"/>
        <stop class="sc-h1b" offset="1"/>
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
    <g class="sc-clouds">${clouds}</g>
    ${moon}${sun}
    ${hills}
  </svg>`;
}

// Direction represents elapsed daylight. Height and light still follow solar altitude.
function solarPoint(cfg: SceneGeometry, day: ReturnType<typeof solarDay>, ms: number, altitude: number) {
  const { sunrise, sunset } = day.times;
  const bounded = +sunrise < +sunset;
  const start = bounded ? +sunrise : day.start;
  const end = bounded ? +sunset : day.end;
  const progress = clamp01((ms - start) / (end - start));
  const x = cfg.w * (0.135 + progress * 0.73);
  const top = cfg.w > 100 ? 61 : cfg.top;
  const height = bounded
    ? Math.sin(progress * Math.PI) ** 0.85 * Math.sqrt(clamp01((altitude + 0.833) / 12))
    : Math.sqrt(clamp01((altitude + 0.833) / 60));
  return [x, cfg.hz - (cfg.hz - top) * height] as const;
}

export function buildSolarArcPath(cfg: SceneGeometry, s: SkySnapshot): string {
  const day = solarDay(s.date, s.loc);
  const path: string[] = [];
  const bounds = [day.start, ...day.events.map(e => +e.at), day.end];
  for (let i = 1; i < bounds.length; i++) {
    const start = bounds[i - 1]!, end = bounds[i]!;
    const alt = (ms: number) => getSunAltitudeDeg(new Date(ms), s.loc.lat, s.loc.lng);
    if (alt((start + end) / 2) <= -0.833) continue;
    for (let j = 0; j <= 64; j++) {
      const ms = start + (end - start) * j / 64;
      const [x, y] = solarPoint(cfg, day, ms, alt(ms));
      path.push(`${j ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
  }
  return path.join('');
}

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`,
  );
}

export function describeSkySnapshot(s: SkySnapshot, messages?: SkyClockMessages): string {
  if (messages) {
    const sunDesc =
      s.sunAlt > 0
        ? fillTemplate(messages.ariaSkySunAbove, {
            alt: Math.round(s.sunAlt),
            dir: messages.compass[getCompassKey(s.sunAz + 180)],
          })
        : messages.ariaSkySunBelow;
    const moonDesc =
      s.moonAlt > 0
        ? fillTemplate(messages.ariaSkyMoonAbove, {
            alt: Math.round(s.moonAlt),
            dir: messages.compass[getCompassKey(s.moonAz + 180)],
          })
        : messages.ariaSkyMoonBelow;
    const phase = messages.moonPhases[getMoonPhaseKey(s.phase)].toLowerCase();
    return fillTemplate(messages.ariaSkyScene, {
      sun: sunDesc,
      moon: moonDesc,
      phase,
      lit: Math.round(s.frac * 100),
    });
  }
  const up = (name: string, alt: number, az: number) =>
    alt > 0
      ? `${name} ${Math.round(alt)}° above the horizon in the ${getCompassDirection(az + 180)}`
      : `${name} below the horizon`;
  return `${up('Sun', s.sunAlt, s.sunAz)}; ${up('moon', s.moonAlt, s.moonAz)}, ${getMoonPhaseName(s.phase).toLowerCase()}, ${Math.round(s.frac * 100)}% lit`;
}

export function paintSkySceneSvg(
  svg: SVGSVGElement | null,
  s: SkySnapshot,
  messages?: SkyClockMessages,
): void {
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
  all('.sc-hza', (e) => e.setAttribute('stop-color', p.s2));
  q('.sc-haze')?.setAttribute('opacity', (0.35 + 0.65 * day).toFixed(2));
  q('.sc-h3a')?.setAttribute('stop-color', mixHex(p.h3, '#ffffff', 0.08 * day));
  q('.sc-h3b')?.setAttribute('stop-color', mixHex(p.h3, '#09111f', 0.14));
  q('.sc-h2a')?.setAttribute('stop-color', mixHex(p.h2, '#ffffff', 0.08 * day));
  q('.sc-h2b')?.setAttribute('stop-color', mixHex(p.h2, '#09111f', 0.14));
  q('.sc-h1a')?.setAttribute('stop-color', mixHex(p.h1, '#ffffff', 0.08 * day));
  q('.sc-h1b')?.setAttribute('stop-color', mixHex(p.h1, '#09111f', 0.14));

  all('.sc-ho', (e) => e.setAttribute('fill', p.ho));
  all('.sc-ro', (e) => e.setAttribute('fill', p.ro));
  all('.sc-cloud', (e) => e.setAttribute('fill', p.cl));
  all('.sc-cloud-shade', (e) => e.setAttribute('fill', mixHex(p.cl, p.s1, 0.24)));
  all('.sc-wb', (e) => e.setAttribute('fill', mixHex('#bfe0f5', '#1c2045', night)));
  all('.sc-tc', (e) => e.setAttribute('fill', mixHex(p.h1, '#0d1a12', 0.22)));
  all('.sc-tk', (e) => e.setAttribute('fill', mixHex('#7a5236', '#16142a', night)));

  q('.sc-sdisc')?.setAttribute('fill', mixHex('#ff8c3a', '#ffdb60', clamp01((s.sunAlt + 1) / 12)));

  const [sx, sy] = solarPoint(cfg, solarDay(s.date, s.loc), +s.date, s.sunAlt);
  const [mx, moonY] = projectBodyToScene(cfg, s.moonAz, s.moonAlt, s.loc.lat);
  const my = isMini ? moonY : Math.max(65, moonY);
  // Tint the actual village silhouette, leaving the stars and lit windows untouched.
  const dusk = 1 - day;
  q('.sc-dusk')?.setAttribute('values', [
    1 - 0.84 * dusk, 0, 0, 0, 0.04 * dusk,
    0, 1 - 0.81 * dusk, 0, 0, 0.05 * dusk,
    0, 0, 1 - 0.67 * dusk, 0, 0.13 * dusk,
    0, 0, 0, 1, 0,
  ].join(' '));
  q('.sc-lights')?.setAttribute('opacity', String(1 - day));
  const sunEl = q('.sc-sun') as SVGElement | null;
  const moonEl = q('.sc-moon') as SVGElement | null;
  if (sunEl) {
    sunEl.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`);
    sunEl.style.opacity = s.sunAlt > -0.833 ? '1' : '0';
  }
  if (moonEl) {
    moonEl.setAttribute('transform', `translate(${mx.toFixed(1)} ${my.toFixed(1)})`);
    moonEl.style.opacity = clamp01((s.moonAlt + 2) / 3).toFixed(2);
  }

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
  q('.sc-mlit')?.setAttribute('fill-opacity', (0.86 + 0.14 * night).toFixed(2));
  q('.sc-mglow')?.setAttribute('opacity', (s.frac * night).toFixed(2));

  const arc = q('.sc-sarc') as SVGPathElement | null;
  if (arc) {
    const dayKey = `${solarDay(s.date, s.loc).start}|${s.loc.lat.toFixed(2)}|${s.loc.lng.toFixed(2)}`;
    if (arc.dataset.day !== dayKey) {
      arc.dataset.day = dayKey;
      arc.setAttribute('d', buildSolarArcPath(cfg, s));
    }
    arc.setAttribute('stroke', `rgba(255,255,255,${(s.sunAlt > 0 ? 0.88 : 0.24).toFixed(2)})`);
  }

  if (!isMini) {
    svg.setAttribute('aria-label', describeSkySnapshot(s, messages));
  }
}

export function buildScrubberGradient(now: Date, lat: number, lng: number, tz?: string): string {
  const { start, end } = solarDay(now, { lat, lng, tz });
  return Array.from({ length: 25 }, (_, h) => {
    const d = new Date(start + (end - start) * h / 24);
    const alt = getSunAltitudeDeg(d, lat, lng);
    return `${getSkyPalette(alt).s1} ${((h / 24) * 100).toFixed(1)}%`;
  }).join(', ');
}
