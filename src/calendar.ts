import { controls as labels } from './control-labels';
import { bindPickers, enhanceSelect } from './pickers';
import { sources } from './sources';
import { buildMoonLitPath, getMoonIllumination, getMoonPhaseKey, solarDay } from './astronomy';
import { CURATED_CITIES, getLocalTimeZone } from './cities';
import { formatCompactDuration, resolveLocaleConfig } from './i18n';
import { escHtml as esc, iconSvg } from './icons';
import type { SkyLocation } from './types';
import { calendarCopy } from './calendar-copy';
import { createSchedule, type Appointment } from './calendar-events';
import { addDays, addMonths, dayIn, MINUTE, offsetLabel, possibleTimes, timeIn } from './calendar-time';

let jumpId = 0;
interface CalendarOptions {
  host: HTMLElement;
  planner: boolean;
  secondary?: import('./types').SkyClockOptions['secondaryCalendar'];
  feeds?: boolean;
  storageKey: string | null;
  locale: () => string;
  location: () => SkyLocation;
  use12h?: () => boolean;
  preview: (date: Date) => void;
  notify: (text: string) => void;
  weather: (date: Date) => string;
  signal: AbortSignal;
}

export function calendarLabel(locale: string): string {
  return calendarCopy(locale).calendar;
}

function weekStart(locale: string): number {
  try {
    const data = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    return (data.getWeekInfo?.()?.firstDay ?? data.weekInfo?.firstDay ?? 1) % 7;
  } catch {
    return 1;
  }
}

function zoneOptions(zone: string): string {
  const zones = Intl.supportedValuesOf?.('timeZone') ?? CURATED_CITIES.map((city) => city.tz);
  return Array.from(new Set([zone, getLocalTimeZone(), 'UTC', ...zones]))
    .map((name) => `<option value="${esc(name)}">${esc(name.replaceAll('_', ' '))}</option>`)
    .join('');
}

export function createCalendar(ctx: CalendarOptions) {
  const { signal } = ctx;
  let root: HTMLElement | undefined;
  let locale = ctx.locale();
  let m = resolveLocaleConfig(locale).messages;
  let words = calendarCopy(locale);
  let zone = '';
  let date = '';
  let time = '';
  let chosen: number | undefined;
  let editing: Appointment | null | undefined;
  let refreshTimer = 0;
  let denied = false;

  const schedule = ctx.planner
    ? createSchedule({
        ...ctx,
        changed: refresh,
        alert(events) {
          const reminder = calendarCopy(ctx.locale()).reminder;
          const count = new Intl.NumberFormat(ctx.locale()).format(events.length);
          const label = events.length > 1 ? reminder + ' × ' + count : reminder;
          ctx.notify(events.length > 1 ? label : label + ' · ' + events[0]!.title);
          return label;
        },
      })
    : null;

  const find = <T extends HTMLElement = HTMLElement>(query: string) => root!.querySelector<T>(query)!;
  const skyZone = () => ctx.location().tz ?? getLocalTimeZone();
  const instant = () => (chosen === undefined ? null : new Date(chosen));
  const dayLabel = (day: string, options: Intl.DateTimeFormatOptions) =>
    !Number.isFinite(Date.parse(day))
      ? '—'
      : new Date(day).toLocaleDateString(locale, { ...options, timeZone: 'UTC', calendar: 'gregory' });
  const clock = (at: Date, tz: string) =>
    Number.isFinite(+at)
      ? at.toLocaleTimeString(locale, {
          timeZone: tz,
          hour: 'numeric',
          minute: '2-digit',
          hour12: ctx.use12h?.(),
        })
      : '—';
  const onDay = (event: Appointment) => (event.at === null ? event.day : dayIn(new Date(event.at), zone));

  let week = false;
  let secondary = ctx.secondary || '';
  const pref = ctx.storageKey && ctx.storageKey + ':secondary';
  if (ctx.secondary === undefined && pref)
    try {
      secondary = localStorage.getItem(pref) || '';
    } catch {
      /* private storage */
    }
  let dispose = () => {};
  let disposeAlt = () => {};
  let disposeLead = () => {};
  let disposeOffset = () => {};
  const disposeAll = () => {
    dispose();
    disposeAlt();
    disposeLead();
    disposeOffset();
    dispose = disposeAlt = disposeLead = disposeOffset = () => {};
  };
  const feeds = ctx.feeds
    ? sources(ctx.storageKey, ctx.signal, () => {
        if (root && editing === undefined) draw();
      })
    : null;
  const shift = (n: number) => (week ? addDays(date, n * 7) : addMonths(date, n));
  let lastWheel = 0,
    distance = 0,
    locked = false;
  function daysHtml() {
    const t = labels(locale);
    const choices = ['persian', 'islamic-civil', 'hebrew', 'chinese'].filter(
      (calendar) => new Intl.DateTimeFormat(locale, { calendar }).resolvedOptions().calendar === calendar,
    );
    const names = new Intl.DisplayNames(locale, { type: 'calendar' });
    const range = week
      ? new Intl.DateTimeFormat(locale, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
          calendar: 'gregory',
        })
      : null;
    const alt = choices.includes(secondary)
      ? new Intl.DateTimeFormat(locale, {
          calendar: secondary,
          timeZone: 'UTC',
          month: 'short',
          day: 'numeric',
        })
      : null;
    const extras = feeds?.days(zone);
    const first = week ? date : date.slice(0, 7) + '-01';
    const firstWeekday = weekStart(locale);
    const offset = (new Date(first).getUTCDay() - firstWeekday + 7) % 7;
    const isoWeek = (iso: string) => {
      const d = new Date(iso);
      const dayNum = d.getUTCDay() || 7;
      d.setUTCDate(d.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
      return Math.ceil(((+d - +yearStart) / 86400000 + 1) / 7);
    };
    const titleRange =
      week && Number(date.slice(0, 4)) < 9999
        ? range?.formatRange(new Date(addDays(first, -offset)), new Date(addDays(first, 6 - offset)))
        : undefined;
    const numeral = new Intl.NumberFormat(locale);
    const weekBadge = week && titleRange ? `<span class="sc-week-num">W${numeral.format(isoWeek(date))}</span>` : '';
    const month = (day: string) => dayLabel(day, { month: 'long', year: 'numeric' });
    const today = dayIn(new Date(), zone);
    const marked = new Set(schedule?.events.map(onDay));
    const headings = Array.from({ length: 7 }, (_, i) => {
      const day = addDays('2024-01-07', i + firstWeekday);
      return `<span title="${esc(dayLabel(day, { weekday: 'long' }))}">${esc(dayLabel(day, { weekday: 'narrow' }))}</span>`;
    });
    const days = [];
    for (let i = -offset; i < (week ? 7 : 42) - offset; i++) {
      const day = addDays(first, i);
      if (!week && !day.startsWith(first.slice(0, 7))) {
        if (i > 0) break;
        days.push('<span></span>');
        continue;
      }
      if (!/^[1-9][0-9]{3}-/.test(day)) {
        days.push('<span></span>');
        continue;
      }
      const full = dayLabel(day, { dateStyle: 'full' });
      const other = alt?.format(new Date(day));
      days.push(`<button type="button" data-cal-date="${day}" aria-label="${esc(full + (other ? ' · ' + other : ''))}" aria-pressed="${day === date}"
        tabindex="${day === date ? 0 : -1}"${day === today ? ' aria-current="date"' : ''}${marked.has(day) || extras?.has(day) ? ' data-has-event' : ''}>
        ${numeral.format(Number(day.slice(8)))}${other ? `<small>${esc(other)}</small>` : ''}</button>`);
    }
    return `<div class="sc-cal-head">
      <button type="button" data-jump aria-expanded="false" aria-live="polite">${esc(titleRange ?? month(date))}${weekBadge}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg></button>
      <button type="button" data-cal-today>${esc(m.today)}</button>
      ${[-1, 1].map((step) => `<button type="button" data-step="${step}" aria-label="${esc(dayLabel(shift(step), { dateStyle: 'long' }))}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${step < 0 ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'}"/></svg></button>`).join('')}
    </div>
    <div class="sc-jump" hidden>
      <div><button data-year="-1" aria-label="${t.prev}">−</button><input type="number" min="1000" max="9999" required inputmode="numeric" aria-label="${t.year}" value="${date.slice(0, 4)}"><button data-year="1" aria-label="${t.next}">+</button></div>
      ${Array.from({ length: 12 }, (_, i) => `<button data-month="${i}" aria-pressed="${i === Number(date.slice(5, 7)) - 1}">${esc(dayLabel(`2024-${String(i + 1).padStart(2, '0')}-01`, { month: 'short' }))}</button>`).join('')}
    </div>
    <div class="sc-view"><button data-week aria-pressed="${week}">${t.week}</button><button data-monthly aria-pressed="${!week}">${t.month}</button>
    <select data-alt aria-label="${words.calendar} +">${['', ...choices].map((c) => `<option value="${c}" ${secondary === c ? 'selected' : ''}>${c ? esc(names.of(c) || c) : '+ ' + words.calendar + ' · ' + words.none}</option>`).join('')}</select></div>
    <div class="sc-cal-grid" data-weekly="${week}"  role="group" aria-label="${esc(titleRange ?? month(date))}">${headings.join('')}${days.join('')}</div>`;
  }

  function drawFacts() {
    const at = instant();
    const facts = find('[data-cal-facts]');
    facts.hidden = !at;
    if (!at) return;
    const loc = ctx.location();
    const tz = skyZone();
    const day = solarDay(at, { ...loc, tz });
    const { fraction, phase } = getMoonIllumination(at);
    const mark =
      day.state === 'normal'
        ? formatCompactDuration(day.daylight, m)
        : day.state === 'polar-night'
          ? m.polarNight
          : m.polarDay;
    const forecast = ctx.weather(at);
    const label = m.places?.[loc.name] ?? loc.name;
    facts.innerHTML = `<div class="sc-cal-place">${iconSvg('pin')}${esc(label)} · ${esc(dayLabel(dayIn(at, tz), { dateStyle: 'medium' }))}</div>
      <div class="sc-cal-sun">
        <span>${iconSvg('sunrise')} ${esc(m.sunrise)} <bdi>${esc(clock(day.times.sunrise, tz))}</bdi></span>
        <span>${iconSvg('sunset')} ${esc(m.sunset)} <bdi>${esc(clock(day.times.sunset, tz))}</bdi></span>
        <span>${iconSvg('sun')} ${esc(mark)}</span>
        <span><svg aria-hidden="true" class="sc-i" viewBox="-9 -9 18 18"><circle r="8" fill="currentColor" opacity=".18" stroke="none"/><path fill="currentColor" stroke="none" d="${buildMoonLitPath(8, fraction)}" transform="rotate(${phase < 0.5 ? 0 : 180})"/></svg>
        ${esc(m.moonPhases[getMoonPhaseKey(phase)])}</span>
      </div>${forecast ? `<div class="sc-cal-forecast">${esc(forecast)}</div>` : ''}`;
  }

  function selectTime() {
    const allDay = Boolean(find<HTMLInputElement>('[data-cal-all]')?.checked);
    const options = possibleTimes(date, time, zone);
    if (!options.includes(chosen!)) chosen = options.length === 1 ? options[0] : undefined;
    const warning = find('[data-cal-warning]');
    warning.hidden = allDay || options.length === 1;
    warning.innerHTML =
      options.length < 2
        ? esc(words.gap)
        : `<label>${esc(words.repeat)}<select data-cal-offset dir="ltr">
      <option value="">${esc(words.choose)}</option>
      ${options.map((at) => `<option value="${at}"${at === chosen ? ' selected' : ''}>${offsetLabel(at, zone)}</option>`).join('')}
      </select></label>`;
    const offset = find<HTMLSelectElement>('[data-cal-offset]');
    const toggle = () => {
      find<HTMLButtonElement>('[data-cal-preview], [data-cal-save]').disabled =
        !date || (!allDay && chosen === undefined);
      if (editing === undefined) drawFacts();
    };
    disposeOffset();
    if (offset) {
      offset.value = chosen === undefined ? '' : String(chosen);
      offset.onchange = () => {
        chosen = offset.value ? Number(offset.value) : undefined;
        toggle();
      };
      disposeOffset = enhanceSelect(offset);
    }
    toggle();
  }

  function controls() {
    return `<div class="sc-cal-controls">
      <label>${esc(words.time)}<input dir="ltr" data-cal-time type="time" value="${time}"></label>
      <label>${esc(m.timeZoneLabel)}<select dir="ltr" data-cal-zone>${zoneOptions(zone)}</select></label>
    </div><div role="alert" data-cal-warning hidden></div>`;
  }

  function bindControls() {
    const input = find<HTMLInputElement>('[data-cal-time]');
    input.oninput = () => {
      time = input.value;
      selectTime();
    };
    const selector = find<HTMLSelectElement>('[data-cal-zone]');
    dispose = bindPickers(input, selector, locale, ctx.use12h?.() ?? true, words, () => date, m.now);
    selector.onchange = () => {
      zone = selector.value;
      selectTime();
      if (editing === undefined) {
        if (feeds) feeds.mount(find('[data-sources]'), locale, zone, date);
        refreshDays();
        drawAgenda();
      }
    };
    selectTime();
  }

  function refreshDays() {
    const buttons = root!.querySelectorAll<HTMLButtonElement>('[data-cal-date]');
    const marked = new Set(schedule?.events.map(onDay));
    const today = dayIn(new Date(), zone);
    buttons.forEach((b) => {
      const day = b.dataset.calDate!;
      b.toggleAttribute('data-has-event', marked.has(day) || !!feeds?.days(zone).has(day));
      if (day === today) b.setAttribute('aria-current', 'date');
      else b.removeAttribute('aria-current');
    });
  }

  function showDay(day: string, focus: string) {
    if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(day)) return;
    const sameMonth = !week && !feeds && date.slice(0, 7) === day.slice(0, 7);
    date = day;
    chosen = undefined;
    if (sameMonth) {
      root!.querySelectorAll<HTMLButtonElement>('[data-cal-date]').forEach((b) => {
        const active = b.dataset.calDate === day;
        b.setAttribute('aria-pressed', String(active));
        b.tabIndex = active ? 0 : -1;
      });
      selectTime();
      drawAgenda();
    } else draw();
    find(focus)?.focus({ preventScroll: true });
  }

  function bindDays() {
    const jump = find('.sc-jump'),
      title = find('[data-jump]'),
      grid = find('.sc-cal-grid');
    const year = find<HTMLInputElement>('.sc-jump input');
    const id = 'sc-jump-' + ++jumpId;
    title.setAttribute('aria-controls', id);
    jump.id = id;
    const toggle = (open: boolean) => {
      jump.hidden = !open;
      grid.hidden = open;
      title.setAttribute('aria-expanded', String(open));
      if (open) {
        year.value = date.slice(0, 4);
        year.focus();
        year.select();
      } else title.focus();
    };
    const updateYear = () => {
      find<HTMLButtonElement>('[data-year="-1"]').disabled = year.valueAsNumber <= 1000;
      find<HTMLButtonElement>('[data-year="1"]').disabled = year.valueAsNumber >= 9999;
    };
    year.oninput = updateYear;
    title.onclick = () => {
      toggle(jump.hidden);
      updateYear();
    };
    jump.onkeydown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        toggle(false);
      }
      if (e.key === 'Enter' && e.target === year && year.reportValidity())
        find('.sc-jump [aria-pressed=true]').focus();
      const btn = (e.target as HTMLElement).dataset.month;
      const delta: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -3, ArrowDown: 3 };
      if (btn && delta[e.key]) {
        e.preventDefault();
        const step = delta[e.key]!;
        find(
          `[data-month="${(Number(btn) + 12 + (Math.abs(step) === 1 && getComputedStyle(grid).direction === 'rtl' ? -step : step)) % 12}"]`,
        ).focus();
      }
    };
    jump.onclick = (e) => {
      const { month, year: step } = (e.target as HTMLElement).dataset;
      if (step) year.value = String(Math.max(1000, Math.min(9999, Number(year.value) + Number(step))));
      if (step) updateYear();
      if (month !== undefined && year.reportValidity()) {
        toggle(false);
        showDay(
          addMonths(
            date,
            (Number(year.value) - Number(date.slice(0, 4))) * 12 +
              Number(month) -
              Number(date.slice(5, 7)) +
              1,
          ),
          '[data-jump]',
        );
      }
    };
    for (const key of ['week', 'monthly'])
      find('[data-' + key + ']').onclick = () => {
        week = key === 'week';
        draw();
        find('[data-' + key + ']').focus({ preventScroll: true });
      };
    const alt = find<HTMLSelectElement>('[data-alt]');
    alt.onchange = () => {
      secondary = alt.value;
      try {
        if (pref) localStorage.setItem(pref, secondary);
      } catch {
        /* private storage */
      }
      draw();
      find('[data-alt]')?.focus({ preventScroll: true });
    };
    disposeAlt = enhanceSelect(alt);
    const turn = (n: number) => {
      const target = shift(n);
      if (!/^[1-9][0-9]{3}-/.test(target)) return false;
      showDay(target, '[data-cal-date][aria-pressed=true]');
      return true;
    };
    grid.onwheel = (e) => {
      if (
        !grid.contains(document.activeElement) ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        Math.abs(e.deltaX) >= Math.abs(e.deltaY)
      )
        return;
      const now = performance.now();
      if (now - lastWheel > 180 || distance * e.deltaY < 0 || e.deltaMode !== 0) {
        distance = 0;
        locked = false;
      }
      lastWheel = now;
      distance += e.deltaY * (e.deltaMode === 0 ? 1 : 60);
      if (!locked && Math.abs(distance) >= 60) {
        locked = turn(Math.sign(distance));
        if (!locked) return;
      }
      e.preventDefault();
    };
    let start: Touch | undefined;
    grid.ontouchstart = (e) => {
      start = e.touches.length === 1 ? e.touches[0] : undefined;
    };
    grid.ontouchcancel = () => {
      start = undefined;
    };
    grid.ontouchend = (e) => {
      if (!start) return;
      const end = e.changedTouches[0]!,
        dx = start.clientX - end.clientX;
      if (Math.abs(dx) > 44 && Math.abs(dx) > 1.5 * Math.abs(start.clientY - end.clientY)) {
        e.preventDefault();
        turn(Math.sign(dx) * (getComputedStyle(grid).direction === 'rtl' ? -1 : 1));
      }
      start = undefined;
    };
    find('[data-cal-today]').onclick = () => showDay(dayIn(new Date(), zone), '[data-cal-today]');
    root!.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => {
      b.disabled = !/^[1-9][0-9]{3}-/.test(shift(Number(b.dataset.step)));
      b.onclick = () => showDay(shift(Number(b.dataset.step)), `[data-step="${b.dataset.step}"]`);
    });
    root!.querySelectorAll<HTMLButtonElement>('[data-cal-date]').forEach((b) => {
      const focus = '[data-cal-date][aria-pressed=true]';
      b.onclick = () => showDay(b.dataset.calDate!, focus);
      b.onkeydown = (e) => {
        const right = getComputedStyle(b).direction === 'rtl' ? -1 : 1;
        const step: Record<string, number> = {
          ArrowLeft: -right,
          ArrowRight: right,
          ArrowDown: 7,
          ArrowUp: -7,
        };
        const next =
          e.key === 'PageDown'
            ? e.shiftKey
              ? addMonths(date, 12)
              : shift(1)
            : e.key === 'PageUp'
              ? e.shiftKey
                ? addMonths(date, -12)
                : shift(-1)
              : step[e.key]
                ? addDays(date, step[e.key]!)
                : null;
        if (!next) return;
        e.preventDefault();
        showDay(next, focus);
      };
    });
    find('[data-cal-preview]').onclick = () => {
      const at = instant();
      if (at) ctx.preview(at);
    };
  }

  function editor(event: Appointment | null) {
    editing = event;
    const original = { date, time, zone, chosen };
    if (event) {
      date = event.day;
      zone = event.zone;
      if (event.at !== null) {
        time = timeIn(new Date(event.at), zone);
        chosen = event.at;
      }
    }
    const lead = event?.lead ?? null;
    const minutes = new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute', unitDisplay: 'short' });
    disposeAll();
    feeds?.close();
    root!.innerHTML = `<div class="sc-cal-edit">
      <strong>${esc(event ? words.edit : words.event)}</strong>
      <label>${esc(words.title)}<input required dir="auto" maxlength="100" data-cal-title value="${esc(event?.title)}" autocomplete="off"></label>
      <label>${esc(words.date)}<input required type="date" data-cal-day value="${date}" min="1000-01-01" max="9999-12-31"></label>
      <label class="sc-cal-tick"><input type="checkbox" role="switch" data-cal-all${event?.at === null ? ' checked' : ''}>${esc(words.allDay)}</label>
      <div data-cal-timed>${controls()}
        <label>${esc(words.reminder)}<select data-cal-lead>
          <option value="">${esc(words.none)}</option>
          ${[0, 5, 15, 30, 60]
            .map((n) => {
              const unit = minutes.format(n);
              const label = locale.startsWith('ar') ? words.before + ' ' + unit : unit + ' ' + words.before;
              return `<option value="${n}"${lead === n ? ' selected' : ''}>${esc(n ? label : words.atStart)}</option>`;
            })
            .join('')}
        </select></label>
      </div>
      <small>${esc(schedule!.persistent ? words.stored : words.temporary)}</small>
      <div class="sc-cal-actions">
        <button type="button" data-cal-cancel>${esc(words.cancel)}</button>
        ${event ? `<button type="button" data-cal-delete>${esc(words.remove)}</button>` : ''}
        <button type="button" data-cal-save class="sc-cal-action">${esc(words.save)}</button>
      </div>
    </div>`;
    const title = find<HTMLInputElement>('[data-cal-title]');
    const day = find<HTMLInputElement>('[data-cal-day]');
    const all = find<HTMLInputElement>('[data-cal-all]');
    const leadSelect = find<HTMLSelectElement>('[data-cal-lead]');
    leadSelect.value = lead === null ? '' : String(lead);
    disposeLead = enhanceSelect(leadSelect);
    all.onchange = () => {
      find('[data-cal-timed]').hidden = all.checked;
      selectTime();
    };
    find('[data-cal-timed]').hidden = all.checked;
    day.oninput = () => {
      date = day.validity.valid ? day.value : '';
      selectTime();
    };
    bindControls();
    const done = (cancel: boolean) => {
      if (cancel) ({ date, time, zone, chosen } = original);
      if (!time) time = '12:00';
      editing = undefined;
      draw();
      find('[data-cal-add]').focus({ preventScroll: true });
    };
    find('[data-cal-cancel]').onclick = () => done(true);
    if (event)
      find('[data-cal-delete]').onclick = () => {
        schedule!.remove(event.id);
        done(true);
      };
    find('[data-cal-save]').onclick = () => {
      title.value = title.value.trim();
      if (!title.reportValidity() || !day.reportValidity() || (!all.checked && chosen === undefined)) return;
      const at = all.checked ? null : chosen!;
      const nextLead = all.checked || leadSelect.value === '' ? null : Number(leadSelect.value);
      const changedTime = at !== event?.at || nextLead !== event?.lead;
      schedule!.save({
        id: event?.id ?? crypto.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(16).slice(2),
        title: title.value,
        day: date,
        at,
        zone,
        lead: nextLead,
        alerted: !changedTime && event?.alerted,
        dismissed: !changedTime && event?.dismissed,
      });
      done(false);
    };
    title.focus();
  }

  function drawAgenda() {
    if (!root || !schedule || editing !== undefined) return;
    const agenda = find('[data-cal-agenda]');
    if (!agenda) return;
    const now = Date.now();
    const today = dayIn(new Date(now), zone);
    const events = [...schedule.events].sort(
      (a, b) => onDay(a).localeCompare(onDay(b)) || (a.at ?? 0) - (b.at ?? 0),
    );
    const due = events.filter((e) => e.alerted && !e.dismissed);
    const selected = events.filter((e) => onDay(e) === date && !due.includes(e));
    const upcoming = events
      .filter((e) => !due.includes(e) && onDay(e) !== date && (e.at === null ? e.day > today : e.at > now))
      .slice(0, 3);
    const row = (event: Appointment) => {
      const short = { month: 'short', day: 'numeric' } as const;
      const localTime = (at: number, tz: string) => {
        const instant = new Date(at);
        const day = dayIn(instant, tz);
        const offset =
          possibleTimes(day, timeIn(instant, tz), tz).length > 1 ? ' ' + offsetLabel(at, tz) : '';
        return dayLabel(day, short) + ' · ' + clock(instant, tz) + offset + ' · ' + tz;
      };
      const when =
        event.at === null
          ? dayLabel(event.day, short) + ' · ' + words.allDay
          : localTime(event.at, zone) +
            (zone === event.zone ? '' : ' (' + localTime(event.at, event.zone) + ')');
      const countdown =
        event.at !== null && event.at > now
          ? ' · ' + formatCompactDuration(Math.ceil((event.at - now) / MINUTE), m)
          : '';
      const caption = when + countdown;
      return `<div class="sc-cal-item"><button type="button" data-cal-edit="${esc(event.id)}">
        <span class="sc-sr-only">${esc(words.edit)} </span><bdi>${esc(event.title)}</bdi><small>${esc(caption)}</small></button>
        ${due.includes(event) ? `<button type="button" data-cal-dismiss="${esc(event.id)}" aria-label="${esc(words.dismiss)}">${iconSvg('x')}</button>` : ''}</div>`;
    };
    const group = (title: string, items: Appointment[]) =>
      items.length ? `<strong>${esc(title)}</strong>` + items.map(row).join('') : '';
    const active = agenda.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    const focusId = active?.dataset.calEdit ?? active?.dataset.calDismiss;
    agenda.innerHTML =
      group(words.missed, due) +
      group(dayLabel(date, { dateStyle: 'medium' }), selected) +
      group(words.upcoming, upcoming);
    agenda.querySelectorAll<HTMLElement>('[data-cal-edit]').forEach((el) => {
      el.onclick = () => editor(events.find((e) => e.id === el.dataset.calEdit)!);
    });
    agenda.querySelectorAll<HTMLElement>('[data-cal-dismiss]').forEach((el) => {
      el.onclick = () => schedule.dismiss(el.dataset.calDismiss!);
    });
    if (focusId) {
      const selector = active?.dataset.calEdit ? 'data-cal-edit' : 'data-cal-dismiss';
      (find(`[${selector}="${focusId}"]`) ?? find('[data-cal-add]')).focus({ preventScroll: true });
    }
    find('[data-cal-storage]').textContent = schedule.persistent ? words.stored : words.temporary;
    const checkbox = find<HTMLInputElement>('[data-cal-notify]');
    checkbox.checked =
      schedule.notifications && typeof Notification !== 'undefined' && Notification.permission === 'granted';
    const warning = find('[data-cal-denied]');
    warning.hidden = !(denied || (schedule.notifications && !checkbox.checked));
    clearTimeout(refreshTimer);
    if (
      events.some((event) => event.at !== null && event.at > now) &&
      !document.hidden &&
      !root.closest('[hidden]')
    ) {
      refreshTimer = window.setTimeout(drawAgenda, MINUTE - (now % MINUTE));
    }
  }

  function draw() {
    disposeAll();
    feeds?.close();
    root!.innerHTML = `${daysHtml()}${controls()}
      <div data-sources></div><div data-cal-facts></div>
      <div class="sc-cal-actions">
        <button type="button" data-cal-preview class="sc-cal-action">${iconSvg('sun')}${esc(m.preview)}</button>
        ${schedule ? `<button type="button" data-cal-add>＋ ${esc(words.event)}</button>` : ''}
      </div>
      ${
        schedule
          ? `<div data-cal-agenda></div>
        <label class="sc-cal-tick"><input type="checkbox" role="switch" data-cal-notify>${esc(words.notifications)}</label>
        <small data-cal-denied role="status" hidden>${esc(words.denied)}</small>
        <small data-cal-storage></small>`
          : ''
      }`;
    feeds?.mount(find('[data-sources]'), locale, zone, date);
    bindDays();
    bindControls();
    if (!schedule) return;
    drawAgenda();
    find('[data-cal-add]').onclick = () => editor(null);
    const check = find<HTMLInputElement>('[data-cal-notify]');
    check.onchange = async () => {
      let allowed = false;
      check.disabled = true;
      const requested = check.checked;
      check.checked = false;
      check.setAttribute('aria-busy', 'true');
      if (requested && typeof Notification !== 'undefined') {
        try {
          allowed =
            Notification.permission === 'granted' ||
            (Notification.permission === 'default' && (await Notification.requestPermission()) === 'granted');
        } catch {
          /* Unsupported in this context. Keep in-widget reminders. */
        }
      }
      if (signal.aborted) return;
      check.disabled = false;
      check.removeAttribute('aria-busy');
      denied = requested && !allowed;
      schedule.setNotifications(allowed);
    };
  }

  function refresh() {
    if (!root || editing !== undefined) return;
    refreshDays();
    drawAgenda();
    drawFacts();
  }

  function close() {
    clearTimeout(refreshTimer);
    disposeAll();
    feeds?.close();
    root = undefined;
    editing = undefined;
  }

  signal.addEventListener('abort', close, { once: true });
  return {
    render(panel: HTMLElement, selected: Date | null) {
      close();
      locale = ctx.locale();
      m = resolveLocaleConfig(locale).messages;
      words = calendarCopy(locale);
      zone = skyZone();
      const at = selected ?? new Date();
      date = dayIn(at, zone);
      time = timeIn(at, zone);
      chosen = Math.floor(+at / MINUTE) * MINUTE;
      root = document.createElement('div');
      root.className = 'sc-cal';
      panel.replaceChildren(root);
      draw();
    },
    refresh,
    close,
  };
}
