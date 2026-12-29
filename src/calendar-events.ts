import { isValidTimeZone } from './cities';
import { MINUTE } from './calendar-time';

export interface Appointment {
  id: string;
  title: string;
  day: string;
  zone: string;
  // All-day dates do not move when the user changes zones.
  at: number | null;
  lead: number | null;
  alerted?: boolean;
  dismissed?: boolean;
}

interface Schedule {
  events: Appointment[];
  notifications: boolean;
}

function valid(e: Appointment): boolean {
  return Boolean(e && typeof e.id === 'string' && /^[\w-]{1,100}$/.test(e.id)
    && typeof e.title === 'string' && e.title.trim() && e.title.length <= 100
    && typeof e.zone === 'string' && isValidTimeZone(e.zone)
    && typeof e.day === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(e.day)
    && Number.isFinite(Date.parse(e.day))
    && (e.at === null || (Number.isSafeInteger(e.at) && Math.abs(e.at) < 3e14))
    && (e.lead === null || (e.at !== null && [0, 5, 15, 30, 60].includes(e.lead))));
}

export function dueAt(e: Appointment): number {
  return e.lead === null || e.at === null ? Infinity : e.at - e.lead * MINUTE;
}

const temporary = new WeakMap<HTMLElement, Map<string | null, Schedule>>();
const sync = 'skyclock:planner-sync';

interface ScheduleOptions {
  host: HTMLElement;
  storageKey: string | null;
  signal: AbortSignal;
  changed: () => void;
  alert: (events: Appointment[]) => string;
}

/** Keep one pending timeout per planner. Re-read before a write so other tabs' events survive. */
export function createSchedule({ host, storageKey: key, changed, alert, signal }: ScheduleOptions) {
  let memory = temporary.get(host);
  if (!memory) {
    memory = new Map();
    temporary.set(host, memory);
  }
  let state: Schedule = memory.get(key) ?? { events: [], notifications: false };
  let persistent = key !== null && !memory.has(key);
  let timeout = 0;
  let writing = false;

  function read() {
    if (!persistent || key === null) return;
    try {
      const saved = localStorage.getItem(key);
      if (!saved) {
        state = { events: [], notifications: false };
        return;
      }
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed.events)) throw new Error('Invalid event list');
      state = { events: parsed.events.filter(valid), notifications: parsed.notifications === true };
    } catch {
      persistent = false;
    }
  }

  function write() {
    if (persistent && key !== null) {
      try {
        if (state.events.length || state.notifications) localStorage.setItem(key, JSON.stringify(state));
        else localStorage.removeItem(key);
        // Storage events only fire in other documents.
        writing = true;
        window.dispatchEvent(new CustomEvent(sync, { detail: key }));
      } catch {
        persistent = false;
      } finally {
        writing = false;
      }
    }
    if (!persistent) memory!.set(key, state);
    changed();
  }

  function schedule() {
    clearTimeout(timeout);
    if (signal.aborted) return;
    const next = state.events.reduce((t, e) => e.alerted ? t : Math.min(t, dueAt(e)), Infinity);
    if (!Number.isFinite(next)) return;
    timeout = window.setTimeout(check, Math.max(0, Math.min(2_147_000_000, next - Date.now())));
  }

  function check() {
    if (signal.aborted) return;
    // Serialize simultaneous wakeups when two tabs are open on the same origin.
    if (persistent && navigator.locks?.request) {
      void navigator.locks.request('skyclock:reminders:' + key, () => deliver()).catch(() => deliver());
    } else deliver();
  }

  function deliver() {
    if (signal.aborted) return;
    read();
    const now = Date.now();
    const due = state.events.filter(event => !event.alerted && dueAt(event) <= now);
    if (due.length) {
      for (const event of due) event.alerted = true;
      write();
      // Old reminders stay in the agenda. Do not replay notifications on resume.
      const recent = due.filter(event => now - dueAt(event) < MINUTE);
      if (recent.length) {
        const label = alert(recent);
        if (state.notifications && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            // Keep private appointment titles off the OS lock screen.
            new Notification('SkyClock', { body: label, tag: 'skyclock-' + recent[0]!.id });
          } catch { /* Browser notifications can be unavailable on mobile. */ }
        }
      }
    }
    schedule();
  }

  function syncState() {
    if (!persistent) return;
    read();
    schedule();
    changed();
  }

  read();
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) syncState();
  }, { signal });
  window.addEventListener(sync, e => {
    if (!writing && (e as CustomEvent).detail === key) syncState();
  }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { syncState(); check(); }
  }, { signal });
  signal.addEventListener('abort', () => clearTimeout(timeout), { once: true });
  schedule();

  return {
    get events() { return state.events; },
    get persistent() { return persistent; },
    get notifications() { return state.notifications; },
    setNotifications(enabled: boolean) {
      read();
      state.notifications = enabled;
      write();
    },
    save(event: Appointment) {
      read();
      state.events = state.events.filter(e => e.id !== event.id);
      state.events.push(event);
      write();
      schedule();
    },
    remove(id: string) {
      read();
      state.events = state.events.filter(e => e.id !== id);
      write();
      schedule();
    },
    dismiss(id: string) {
      read();
      const event = state.events.find(e => e.id === id);
      if (event) event.dismissed = true;
      write();
    },
  };
}
