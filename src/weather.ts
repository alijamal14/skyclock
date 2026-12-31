import { controls } from './control-labels';
import { bindHours } from './hours';
import { getSunAltitudeDeg } from './astronomy';
import { getZoneParts } from './cities';
import { escHtml, iconSvg } from './icons';
import type { SkyLocation } from './types';
import {
  category,
  normalizeForecast,
  openMeteo,
  type WeatherForecast,
  type WeatherSource,
} from './weather-data';
import { weatherLabels } from './weather-i18n';

export type { WeatherForecast, WeatherProvider, WeatherSource } from './weather-data';

interface WeatherContext {
  source: WeatherSource;
  locale: () => string;
  location: () => SkyLocation;
  changed: () => void;
  signal: AbortSignal;
}

const HOUR = 3600000;

export function weatherLabel(locale: string): string {
  return weatherLabels(locale).tab;
}

function civilDate(date: Date, tz?: string) {
  const { y, mo, d } = getZoneParts(date, tz);
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function symbol(code: number, label: string, night = false) {
  const kind = category(code);
  const sun = night
    ? '<path fill="#fee8a3" d="M26 3a13 13 0 1 0 10 19A15 15 0 0 1 26 3Z"/>'
    : '<circle fill="#ffbd42" cx="21" cy="19" r="10"/><path stroke="#f8a81f" stroke-width="2.6" stroke-linecap="round" d="M21 2v3m0 28v3M4 19h3m28 0h3M9 7l2 2m20 20 2 2M9 31l2-2M31 9l2-2"/>';
  const cloud =
    '<path fill="#a0b5cf" d="M3 22q0-7 7-8c4-13 21-10 22 1 10 1 10 15 0 15H11q-8 0-8-8Z"/><path fill="#e7f4ff" d="M3 21q0-6 7-7c4-13 21-10 22 1 9 0 9 12 0 12H10q-7 0-7-6Z"/>';
  const detail =
    kind === 4
      ? '<path stroke="#45aaf2" stroke-width="2.8" stroke-linecap="round" d="M13 34l-2 4m10-4-2 4m10-4-2 4"/>'
      : kind === 5
        ? '<g fill="#70bef5"><circle cx="12" cy="35" r="2"/><circle cx="20" cy="38" r="2"/><circle cx="28" cy="35" r="2"/></g>'
        : kind === 6
          ? '<path fill="#ffb92c" d="M21 23h8l-7 8h4l-11 10 3-9h-4Z"/>'
          : kind === 3
            ? '<path fill="none" stroke="#a0b5cf" stroke-width="2.5" stroke-linecap="round" d="M5 34h22m-13 5h21"/>'
            : '';
  return `<svg class="sc-wx-icon" viewBox="0 0 42 42" role="img" aria-label="${escHtml(label)}">
    ${kind === 0 ? sun : kind === 1 ? '<g transform="translate(0 1) scale(.76)">' + sun + '</g><g transform="translate(5 9) scale(.88)">' + cloud + '</g>' : cloud}
    ${detail}</svg>`;
}

const effectNames = ['clear', 'partly', 'cloudy', 'fog', 'rain', 'snow', 'storm'] as const;

function weatherLayer(stage: HTMLElement, code?: number) {
  const kind = code == null ? null : category(code);
  const effect = kind == null ? undefined : effectNames[kind];
  if (stage.dataset.clouds === effect) return;
  stage.querySelector('.sc-wx-layer')?.remove();
  delete stage.dataset.clouds;
  if (!effect || kind == null) return;
  stage.dataset.clouds = effect;
  if (kind < 2) return;
  const layer = document.createElement('div');
  layer.className = 'sc-wx-layer';
  layer.setAttribute('aria-hidden', 'true');
  // Use staggered, deterministic particles so re-opening a preview doesn't cause a random flash.
  if (kind >= 4) {
    for (let i = 0; i < 35; i++) {
      const drop = document.createElement('i');
      drop.style.left = `${(i * 41) % 101}%`;
      drop.style.top = `${(i * 59) % 96}%`;
      drop.style.animationDuration = `${(kind === 5 ? 5 : 0.75) * (1 + (i % 8) / 10)}s`;
      drop.style.animationDelay = `-${i * 0.37}s`;
      layer.append(drop);
    }
  }
  const labels = stage.querySelector('.sc-stage-labels');
  stage.insertBefore(layer, labels);
}

function forecastHTML(
  data: WeatherForecast,
  locale: string,
  place: SkyLocation,
  fahrenheit: boolean,
  selected: string,
) {
  const { current } = data;
  const words = weatherLabels(locale);
  const today = civilDate(new Date(), place.tz);
  const digits = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const temp = (c: number) => `<bdi>${digits.format(fahrenheit ? c * 1.8 + 32 : c)}°</bdi>`;
  const time = new Intl.DateTimeFormat(locale, { timeZone: place.tz, hour: 'numeric', minute: '2-digit' });
  const date = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short', day: 'numeric' });
  const updated = new Intl.DateTimeFormat(locale, {
    timeZone: place.tz,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
  const night = (ts: number) => getSunAltitudeDeg(new Date(ts), place.lat, place.lng) < -0.833;
  const units = fahrenheit ? '°F' : '°C';
  const metrics = [
    [words.feels, Number.isFinite(current.apparent) && temp(current.apparent!)],
    [words.humidity, Number.isFinite(current.humidity) && `${digits.format(current.humidity!)}%`],
    [
      words.wind,
      Number.isFinite(current.wind) &&
        new Intl.NumberFormat(locale, {
          style: 'unit',
          unit: fahrenheit ? 'mile-per-hour' : 'kilometer-per-hour',
          maximumFractionDigits: 0,
        }).format(fahrenheit ? current.wind! / 1.609344 : current.wind!),
    ],
  ].filter(([, value]) => value);
  const labels = controls(locale);
  const hourly = selected
    ? data.hourly!.filter((h) => civilDate(new Date(h.time), place.tz) === selected)
    : (data.hourly ?? []).filter((h) => h.time > Date.now()).slice(0, 24);
  const covered = new Set(data.hourly?.map((h) => civilDate(new Date(h.time), place.tz)));
  const clock = (ts: number) =>
    hourly.some((h) => h.time !== ts && time.format(h.time) === time.format(ts))
      ? new Date(ts).toLocaleTimeString(locale, {
          hour: 'numeric',
          minute: '2-digit',
          timeZone: place.tz,
          timeZoneName: 'shortOffset',
        })
      : time.format(ts);
  const metricsText = (h: { rain?: number; uv?: number; precipitation?: number }) => {
    const amount = h.precipitation;
    const parts = [
      h.rain == null ? '' : labels.rain + ' ' + digits.format(h.rain) + '%',
      amount == null
        ? ''
        : new Intl.NumberFormat(locale, {
            style: 'unit',
            unit: fahrenheit ? 'inch' : 'millimeter',
            maximumFractionDigits: 2,
          }).format(fahrenheit ? amount / 25.4 : amount),
      h.uv == null ? '' : 'UV ' + h.uv.toLocaleString(locale),
    ].filter(Boolean);
    return parts.length ? `<small>${parts.map((v) => '<bdi>' + v + '</bdi>').join('')}</small>` : '';
  };
  const daily = data.daily?.filter((d) => d.date >= today).slice(0, 7) ?? [];
  const low = Math.min(...daily.map((d) => d.min));
  const high = Math.max(...daily.map((d) => d.max));
  const span = Math.max(1, high - low);
  return `<div class="sc-wx-card">
    <div class="sc-wx-now">${symbol(current.code, words.conditions[category(current.code)], night(data.updatedAt))}
      <strong>${temp(current.temperature)}</strong>
      <span><bdi>${escHtml(place.name)}</bdi><small>${words.conditions[category(current.code)]}</small></span>
      <button type="button" data-wx="units" aria-label="${units} / ${fahrenheit ? '°C' : '°F'}">${units}</button>
    </div>
    ${
      metrics.length
        ? `<div class="sc-wx-metrics">${metrics
            .map(([label, value]) => `<span>${label}<b>${value}</b></span>`)
            .join('')}</div>`
        : ''
    }
  </div>
  ${
    hourly.length
      ? `<div class="sc-hours-head"><strong>${words.hourly} ${selected ? date.format(new Date(selected)) : ''}</strong>
    ${selected ? `<button data-wx="rolling">↺ 24 h</button>` : ''}
    <span></span><button type="button" data-wx="prev" aria-label="${labels.prev}"><svg viewBox="0 0 16 16" aria-hidden="true" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3 5 8l5 5"/></svg></button><button type="button" data-wx="next" aria-label="${labels.next}"><svg viewBox="0 0 16 16" aria-hidden="true" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3l5 5-5 5"/></svg></button></div><div class="sc-wx-hours" tabindex="0" role="region" aria-label="${words.hourly}">
    ${hourly
      .map(
        (h) => `<span><bdi>${clock(h.time)}</bdi>
      ${symbol(h.code, words.conditions[category(h.code)], night(h.time))}
      <b>${temp(h.temperature)}</b>${metricsText(h)}</span>`,
      )
      .join('')}
    </div><input type="range" data-wx="rail" aria-label="${words.hourly}" min="0" value="0" hidden>`
      : ''
  }
  ${
    daily.length
      ? `<strong>${words.daily}</strong><div class="sc-wx-days">${daily
          .map(
            (d) => `<div class="sc-forecast-day">
      <button data-wx="${d.date}" aria-pressed="${selected === d.date}" ${covered.has(d.date) ? '' : 'disabled'}>${date.format(new Date(d.date))}</button>${symbol(d.code, words.conditions[category(d.code)])}
      ${temp(d.min)}<span aria-hidden="true" class="sc-wx-range"><i style="left:${((d.min - low) * 100) / span}%;width:${((d.max - d.min) * 100) / span}%"></i></span>
      <b>${temp(d.max)}</b>${metricsText(d)}</div>`,
          )
          .join('')}</div>`
      : ''
  }
  <small>${words.updated} · ${updated.format(data.updatedAt)}${data.attribution ? ` · ${escHtml(data.attribution)}` : ''}</small>`;
}

export function createWeather(ctx: WeatherContext) {
  const source = ctx.source;
  const provider = source === 'open-meteo' ? openMeteo : 'load' in source ? source : null;
  const hostData = typeof source === 'object' && 'current' in source ? source : null;
  let selected = '',
    dispose = () => {};
  let resetScroll = false;
  let approved = '';
  let key = '';
  let panel: HTMLElement | null = null;
  let request: AbortController | null = null;
  let lastAttempt = 0;
  let failed = false;
  let forecast: WeatherForecast | null = null;
  let fahrenheit = false;
  let view = '';
  let lastStale = false;

  const locationKey = () => {
    const p = ctx.location();
    return JSON.stringify([provider?.name, p.id, p.name, p.src, p.lat, p.lng, p.tz]);
  };
  function reset() {
    selected = '';
    request?.abort();
    request = null;
    failed = false;
    lastStale = false;
    approved = '';
    forecast = null;
    lastAttempt = 0;
    view = '';
  }
  ctx.signal.addEventListener('abort', () => dispose(), { once: true });
  ctx.signal.addEventListener(
    'abort',
    () => {
      panel = null;
      reset();
    },
    { once: true },
  );

  function syncPlace() {
    if (key === locationKey()) return;
    reset();
    key = locationKey();
    if (hostData) forecast = normalizeForecast(hostData, ctx.location());
  }

  function stale() {
    return failed || (!!forecast && Date.now() - forecast.updatedAt > HOUR);
  }

  function draw() {
    if (!panel || ctx.signal.aborted) return;
    const locale = ctx.locale();
    const w = weatherLabels(locale);
    const place = ctx.location();
    const here = key;
    const model = JSON.stringify([
      selected,
      key,
      locale,
      !!request,
      approved,
      !!forecast,
      failed,
      stale(),
      fahrenheit,
      Math.floor(Date.now() / 60000),
    ]);
    if (model === view) return;
    view = model;
    const action = (name: string, text: string) => `<button type="button" data-wx="${name}">${text}</button>`;
    let content = '';
    if (provider && !approved) {
      const ready =
        place.src !== 'approx' &&
        Number.isFinite(place.lat) &&
        Number.isFinite(place.lng) &&
        Math.abs(place.lat) <= 90 &&
        Math.abs(place.lng) <= 180 &&
        !!provider.name.trim();
      const consent = w.consent.replace(
        /\{(city|provider)\}/g,
        (_, field) => `<bdi>${escHtml(field === 'city' ? place.name : provider.name)}</bdi>`,
      );
      content = `<div class="sc-wx-intro">${symbol(2, w.tab)}
        <strong>${escHtml(place.name)}</strong>
        <p>${ready ? consent : w.chooseCity}</p>
        ${ready ? action('allow', w.allow) : ''}</div>`;
    } else {
      if (request) content += `<div role="status">${w.loading}</div>`;
      if (forecast) {
        if (stale()) content += `<div role="status">${w.stale}</div>`;
        if (
          selected &&
          (selected < civilDate(new Date(), place.tz) ||
            !forecast.hourly?.some((h) => civilDate(new Date(h.time), place.tz) === selected))
        )
          selected = '';
        content += forecastHTML(forecast, locale, place, fahrenheit, selected);
      } else if (!request) content += `<div role="status">${w.error}</div>`;
      if (provider) {
        content += `<div class="sc-wx-footer">
          ${provider === openMeteo ? '<a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>' : `<bdi>${escHtml(provider.name)}</bdi>`}
          ${!request && stale() ? action('retry', iconSvg('refresh') + ' ' + w.retry) : ''}
          ${action('stop', w.stop)}</div>`;
      }
    }
    const active = panel.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset.wx
      : null;
    const stripFocused = document.activeElement === panel.querySelector('.sc-wx-hours');
    dispose();
    const scroll = resetScroll ? 0 : (panel.querySelector('.sc-wx-hours')?.scrollLeft ?? 0);
    panel.innerHTML = `<div class="sc-wx">${content}</div>`;
    const strip = panel.querySelector<HTMLElement>('.sc-wx-hours');
    resetScroll = false;
    if (strip) dispose = bindHours(strip, scroll, locale, active === 'rail');
    if (stripFocused) strip?.focus({ preventScroll: true });
    const buttons = panel.querySelectorAll<HTMLButtonElement>('[data-wx]');
    buttons.forEach((button) => {
      button.onclick = () => {
        if (ctx.signal.aborted || here !== locationKey() || !panel?.contains(button)) return;
        const name = button.dataset.wx!;
        if (name === 'rolling' || /^\d{4}-/.test(name)) {
          selected = name === 'rolling' || selected === name ? '' : name;
          resetScroll = true;
          draw();
          if (!selected) panel.querySelector<HTMLElement>('.sc-wx-hours')?.focus();
          return;
        }
        switch (button.dataset.wx) {
          case 'allow':
            approved = here;
            void load();
            break;
          case 'stop':
            reset();
            draw();
            ctx.changed();
            break;
          case 'retry':
            void load();
            break;
          case 'units':
            fahrenheit = !fahrenheit;
            draw();
            ctx.changed();
            break;
        }
      };
    });
    if (active && active !== 'rail')
      (Array.from(buttons).find((b) => b.dataset.wx === active) ?? buttons[0])?.focus({
        preventScroll: true,
      });
  }

  async function load() {
    if (!provider || request || ctx.signal.aborted || !approved || approved !== locationKey()) return;
    const { lat, lng, tz } = ctx.location();
    lastAttempt = Date.now();
    const job = new AbortController();
    request = job;
    draw();
    const timeout = window.setTimeout(() => {
      if (request !== job) return;
      job.abort();
      request = null;
      failed = true;
      draw();
      ctx.changed();
    }, 15000);
    const clear = () => window.clearTimeout(timeout);
    job.signal.addEventListener('abort', clear, { once: true });
    try {
      const result = await provider.load(
        {
          lat: Math.round(lat * 10) / 10,
          lng: Math.round(lng * 10) / 10,
          tz: tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        job.signal,
      );
      if (job.signal.aborted || approved !== locationKey()) return;
      const valid = normalizeForecast(result, { lat, lng });
      if (!valid) throw new Error('Invalid forecast');
      forecast = valid;
      failed = false;
    } catch {
      if (!job.signal.aborted) failed = true;
    } finally {
      clear();
      if (request === job) {
        request = null;
        syncPlace();
        draw();
        ctx.changed();
      }
    }
  }

  function refresh() {
    if (ctx.signal.aborted) return;
    syncPlace();
    if (approved && Date.now() - lastAttempt >= 30 * 60000 && !document.hidden) void load();
    if (forecast && stale() !== lastStale) {
      lastStale = stale();
      ctx.changed();
    }
    draw();
  }

  return {
    render(target: HTMLElement) {
      panel = target;
      view = '';
      refresh();
    },
    close() {
      dispose();
      panel = null;
    },
    refresh,
    summary(date: Date): string {
      syncPlace();
      if (!forecast || stale() || ctx.signal.aborted) return '';
      const dateKey = civilDate(date, ctx.location().tz);
      const day = forecast.daily?.find((d) => d.date === dateKey);
      if (!day) return '';
      const fmt = new Intl.NumberFormat(ctx.locale(), { maximumFractionDigits: 0 });
      const temp = (n: number) => fmt.format(fahrenheit ? n * 1.8 + 32 : n);
      return `${weatherLabels(ctx.locale()).conditions[category(day.code)]} · ${temp(day.min)}° – ${temp(day.max)}°${fahrenheit ? 'F' : 'C'}`;
    },
    decorate(stage: HTMLElement, date: Date) {
      syncPlace();
      const valid = !ctx.signal.aborted && forecast && !stale() ? forecast : null;
      const hour = valid?.hourly?.find((h) => h.time <= +date && +date < h.time + HOUR);
      const live = Math.abs(+date - Date.now()) < 60000;
      weatherLayer(stage, live ? valid?.current.code : hour?.code);
    },
  };
}
