import { controls } from './control-labels';
import { calendarCopy } from './calendar-copy';
import { escHtml as esc } from './icons';
import { dayIn, timeIn, possibleTimes, addDays } from './calendar-time';

type Entry = { id: string; title: string; start: string; end: string; at?: number; until?: number };
type Source = {
  name: string;
  url?: string;
  updated: number;
  hidden?: boolean;
  auto?: boolean;
  entries: Entry[];
  zone: string;
};
const LIMIT = 512 * 1024;
export async function parseCalendar(text: string, zone: string, anchor: string) {
  if (text.length > LIMIT || !/^BEGIN:VCALENDAR/im.test(text)) throw Error();
  const { default: I } = await import('ical.js');
  const root = new I.Component(I.parse(text.trim()));
  const components = root.getAllSubcomponents('vevent');
  if (components.length > 2000) throw Error();
  const latest = new Map<string, typeof root>();
  for (const c of components) {
    const uid = c.getFirstPropertyValue('uid');
    if (!uid) throw Error();
    const key = JSON.stringify([uid, String(c.getFirstPropertyValue('recurrence-id'))]);
    const prior = latest.get(key);
    if (
      !prior ||
      Number(c.getFirstPropertyValue('sequence')) >= Number(prior.getFirstPropertyValue('sequence'))
    )
      latest.set(key, c);
  }
  const events = [...latest.values()].map((c) => new I.Event(c, { exceptions: [] }));
  const result: Entry[] = [];
  const horizon = Number(anchor.slice(0, 4)) + 5;
  let budget = 12000;
  for (const event of events) {
    if (event.isRecurrenceException() || event.component.getFirstPropertyValue('status') === 'CANCELLED')
      continue;
    for (const ex of events)
      if (ex.uid === event.uid && ex.isRecurrenceException()) event.relateException(ex);
    const rule = event.component.getFirstPropertyValue('rrule');
    if (rule && /FREQ=(SECONDLY|MINUTELY|HOURLY)|BYSECOND|BYMINUTE|BYHOUR/i.test(String(rule))) throw Error();
    const iter = event.iterator();
    for (let occurrence = iter.next(); occurrence; occurrence = iter.next()) {
      if (--budget < 0 || result.length >= 4000) throw Error();
      if (event.isRecurring() && occurrence.year > horizon) break;
      const { item, startDate: start, endDate: end } = event.getOccurrenceDetails(occurrence);
      if (item.component.getFirstPropertyValue('status') === 'CANCELLED') continue;
      const entry: Entry = {
        id: JSON.stringify([event.uid, occurrence.toString()]),
        title: String(item.summary || event.summary || '—').slice(0, 180),
        start: start.toString().slice(0, 10),
        end: end.toString().slice(0, 10),
      };
      if (!start.isDate) {
        const localZone = String(item.component.getFirstProperty('dtstart')?.getParameter('tzid') || zone);
        const instant = (t: typeof start) => {
          if (t.zone.tzid !== 'floating') return t.toUnixTime() * 1000;
          const iso = t.toString();
          const at = possibleTimes(iso.slice(0, 10), iso.slice(11, 16), localZone)[0];
          if (at === undefined) throw Error();
          return at + t.second * 1000;
        };
        entry.at = instant(start);
        entry.until = instant(end);
      }
      result.push(entry);
      if (!event.isRecurring()) break;
    }
  }
  return result;
}

async function download(url: string, signal: AbortSignal) {
  const target = new URL(url);
  if (target.protocol !== 'https:' || target.username || target.password) throw Error();
  const response = await fetch(target, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    redirect: 'error',
  });
  if (!response.ok || !response.body) throw Error();
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let bytes = 0,
    text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    if ((bytes += value.length) > LIMIT) {
      await reader.cancel();
      throw Error();
    }
    text += decoder.decode(value, { stream: true });
  }
}

export function sources(key: string | null, signal: AbortSignal, redraw: () => void) {
  const id = key && key + ':sources';
  let list: Source[] = [];
  if (id)
    try {
      const saved = JSON.parse(localStorage.getItem(id) || '[]');
      if (Array.isArray(saved)) list = saved.filter((s) => Array.isArray(s?.entries));
    } catch {
      /* temporary */
    }
  let timer = 0,
    job = new AbortController(),
    cacheZone = '',
    cache = new Map<string, Entry[]>();
  function close() {
    clearTimeout(timer);
    job.abort();
  }
  signal.addEventListener('abort', close);
  function days(zone: string) {
    if (cacheZone === zone) return cache;
    cacheZone = zone;
    cache = new Map();
    let remaining = 24000;
    for (const s of list)
      if (!s.hidden)
        for (const e of s.entries) {
          const start = e.at == null ? e.start : dayIn(new Date(e.at), zone);
          const end = e.until == null ? e.end : addDays(dayIn(new Date(e.until - 1), zone), 1);
          for (let d = start; remaining > 0 && (d === start || d < end); d = addDays(d, 1)) {
            remaining--;
            if (!cache.has(d)) cache.set(d, []);
            cache.get(d)!.push(e);
          }
        }
    return cache;
  }
  function mount(host: HTMLElement, locale: string, zone: string, date: string) {
    close();
    job = new AbortController();
    const active = job.signal,
      w = calendarCopy(locale),
      t = controls(locale);
    let revision = 0;
    const action = (name: string, label: string) =>
      `<button type="button" data-src="${name}">${esc(label)}</button>`;
    host.innerHTML = `${(days(zone).get(date) || []).map((e) => `<div class="sc-cal-item">${e.at == null ? '' : timeIn(new Date(e.at), zone)} ${esc(e.title)}</div>`).join('')}
      <details><summary>${t.load} .ics · ${t.subscribe}</summary>
      <label>${t.load} · ${esc(zone)}<input type="file" accept=".ics,text/calendar"></label>
      <small>${t.notice}</small><label>${w.title}<input data-source-title maxlength="80" autocomplete="off"></label><label>${t.url}<input type="url" placeholder="https://…" autocomplete="off"></label>
      ${action('subscribe', t.subscribe!)}<div role="status"></div>
      ${list
        .map(
          (
            s,
            i,
          ) => `<div data-source="${i}"><b>${esc(s.name)}</b> · ${s.entries.length}<small>${new Date(s.updated).toLocaleString(locale)}</small>
      ${action('toggle', s.hidden ? t.show! : t.hide!)}${action('delete', w.remove)}
      ${s.url ? action('refresh', t.refresh!) + action('auto', t.auto + ' ' + (s.auto ? '✓' : '○')) : ''}</div>`,
        )
        .join('')}</details>`;
    const status = host.querySelector<HTMLElement>('[role=status]')!;
    const commit = (next: Source[]) => {
      if (active.aborted) return;
      try {
        if (id) localStorage.setItem(id, JSON.stringify(next));
      } catch {
        status.textContent = w.temporary;
        return;
      }
      list = next;
      cacheZone = '';
      redraw();
    };
    async function preview(file?: File, prior?: Source) {
      const request = ++revision;
      try {
        status.textContent = '…';
        if (file && file.size > LIMIT) throw Error();
        const url = file
          ? undefined
          : prior?.url || host.querySelector<HTMLInputElement>('[type=url]')!.value.trim();
        const name =
          file?.name ||
          prior?.name ||
          host.querySelector<HTMLInputElement>('[data-source-title]')!.value.trim() ||
          new URL(url!).hostname;
        const old = prior || list.find((s) => (url ? s.url === url : !s.url && s.name === name));
        const entries = await parseCalendar(
          file ? await file.text() : await download(url!, active),
          old?.zone || zone,
          date,
        );
        if (active.aborted || request !== revision || !host.isConnected) return;
        if (!entries.length && !prior) throw Error();
        const next = { ...old, name, url, entries, updated: Date.now(), zone: old?.zone || zone };
        const save = () => commit(old ? list.map((s) => (s === old ? next : s)) : [...list, next]);
        if (prior) {
          save();
          return;
        }
        const dates = entries.map((e) => e.start).sort(),
          ids = new Set(old?.entries.map((e) => e.id));
        status.textContent = `${name} · ${dates[0]} – ${dates.at(-1)} · ${entries.length} (${old ? t.refresh : t.load} · = ${entries.filter((e) => ids.has(e.id)).length})`;
        const btn = document.createElement('button');
        btn.textContent = w.save;
        btn.onclick = save;
        status.append(btn);
      } catch {
        if (!active.aborted && request === revision)
          status.textContent = '⚠ ' + t.load + ' · ' + w.none + ' (.ics)';
      }
    }
    const file = host.querySelector<HTMLInputElement>('[type=file]')!;
    file.onchange = () => {
      if (file.files?.[0]) void preview(file.files[0]);
    };
    host.onclick = (e) => {
      const el = e.target as HTMLElement,
        op = el.dataset.src;
      if (op === 'subscribe') {
        void preview();
        return;
      }
      const item = list[Number(el.closest<HTMLElement>('[data-source]')?.dataset.source)];
      if (!item) return;
      if (op === 'refresh') void preview(undefined, item);
      if (op === 'delete' && window.confirm(w.remove + ' · ' + item.name + '?'))
        commit(list.filter((s) => s !== item));
      if (op === 'toggle' || op === 'auto')
        commit(
          list.map((s) =>
            s !== item ? s : op === 'auto' ? { ...s, auto: !s.auto } : { ...s, hidden: !s.hidden },
          ),
        );
    };
    timer = window.setInterval(async () => {
      if (!host.isConnected || document.hidden || host.querySelector('details')?.open) return;
      const pending = list.filter((s) => s.auto && s.url && Date.now() - s.updated >= 3600000);
      const next = [...list];
      for (const source of pending) {
        if (active.aborted) return;
        try {
          const entries = await parseCalendar(await download(source.url!, active), source.zone, date);
          next[list.indexOf(source)] = { ...source, entries, updated: Date.now() };
        } catch {
          /* Keep the last good snapshot. */
        }
      }
      if (next.some((s, i) => s !== list[i]) && !host.querySelector('details')?.open) commit(next);
    }, 3600000);
  }
  return { mount, days, close };
}
