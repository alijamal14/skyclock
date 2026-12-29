import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCalendar } from '../../src/calendar';
import { calendarCopy } from '../../src/calendar-copy';
import { createSchedule, type Appointment } from '../../src/calendar-events';
import { addMonths, dayIn, possibleTimes, timeIn } from '../../src/calendar-time';

describe('calendar dates', () => {
  it('preserves the selected meeting instant across daylight boundaries and travel', () => {
    const at = possibleTimes('2027-01-15', '09:00', 'Asia/Karachi')[0]!;
    expect(timeIn(new Date(at), 'Europe/London')).toBe('04:00');
    expect(dayIn(new Date(at), 'America/Los_Angeles')).toBe('2027-01-14');
    const override = possibleTimes('2027-01-15', '09:00', 'Europe/London')[0]!;
    expect(timeIn(new Date(override), 'Asia/Karachi')).toBe('14:00');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
  });

  it('distinguishes skipped, repeated, half-hour and invalid local times', () => {
    expect(possibleTimes('2027-03-14', '02:30', 'America/New_York')).toEqual([]);
    expect(possibleTimes('2027-11-07', '01:30', 'America/New_York')).toEqual([
      Date.parse('2027-11-07T05:30Z'), Date.parse('2027-11-07T06:30Z'),
    ]);
    expect(possibleTimes('2027-04-04', '01:45', 'Australia/Lord_Howe')).toHaveLength(2);
    expect(possibleTimes('2027-02-30', '09:00', 'UTC')).toEqual([]);
    expect(possibleTimes('2027-01-15', '', 'UTC')).toEqual([]);
  });

  it('covers the 12 languages and falls back for other locales', () => {
    for (const locale of 'en ar ur fr es bn hi ja zh de pt tr'.split(' ')) {
      expect(Object.values(calendarCopy(locale)).every(Boolean)).toBe(true);
    }
    expect(calendarCopy('ur-PK').calendar).toBe('کیلنڈر');
    expect(calendarCopy('xx')).toEqual(calendarCopy('en'));
  });
});

describe('calendar and local reminders', () => {
  let abort: AbortController;
  const location = () => ({ name: 'Karachi', lat: 24.86, lng: 67.01, tz: 'Asia/Karachi', src: 'custom' as const });
  let host: HTMLDivElement;
  const options = () => ({
    host, signal: abort.signal, planner: true, storageKey: 'test:events', locale: () => 'en',
    location, weather: () => '', notify: vi.fn(), preview: vi.fn(),
  });
  const event = (at: number): Appointment => ({
    id: 'one', title: 'Meeting', day: '2027-01-15', at, lead: 0, zone: 'Asia/Karachi',
  });

  beforeEach(() => {
    host = document.createElement('div');
    abort = new AbortController();
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-15T04:00Z'));
    document.body.append(host);
  });

  afterEach(() => {
    abort.abort();
    host.remove();
    host.replaceChildren();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const input = (selector: string) => host.querySelector<HTMLInputElement>(selector)!;
  const click = (selector: string) => input(selector).click();

  it('previews the selected city without enabling the planner or writing storage', () => {
    const ctx = { ...options(), planner: false };
    createCalendar(ctx).render(host, null);
    expect(input('[data-cal-date="2027-01-15"]').getAttribute('aria-current')).toBe('date');
    expect(input('[data-cal-add]')).toBeNull();
    click('[data-cal-date="2027-01-16"]');
    click('[data-cal-preview]');
    expect(ctx.preview).toHaveBeenCalledWith(new Date('2027-01-16T04:00Z'));
    input('[data-cal-zone]').value = 'Europe/London';
    input('[data-cal-zone]').dispatchEvent(new Event('change'));
    click('[data-cal-preview]');
    expect(ctx.preview).toHaveBeenLastCalledWith(new Date('2027-01-16T09:00Z'));
    expect(localStorage.length).toBe(0);
  });

  it('handles temporary events, escapes user text, and allows editing and deleting', () => {
    const ctx = { ...options(), host: document.createElement('div'), storageKey: null };
    createCalendar(ctx).render(host, null);
    expect(input('[data-cal-storage]').textContent).toContain('Temporary');
    click('[data-cal-add]');
    input('[data-cal-title]').value = '<img src=x>';
    click('[data-cal-all]');
    click('[data-cal-save]');
    expect(input('[data-cal-edit]').textContent).toContain('<img src=x>');
    expect(host.querySelector('img')).toBeNull();
    click('[data-cal-edit]');
    input('[data-cal-title]').value = 'Birthday';
    click('[data-cal-save]');
    expect(input('[data-cal-edit]').textContent).toContain('Birthday');
    click('[data-cal-edit]');
    click('[data-cal-delete]');
    expect(input('[data-cal-edit]')).toBeNull();
    expect(localStorage.length).toBe(0);
  });

  it('does not request notification permission until users opt in and handles denial', async () => {
    const requestPermission = vi.fn().mockResolvedValue('denied');
    vi.stubGlobal('Notification', { permission: 'default', requestPermission });
    createCalendar(options()).render(host, null);
    expect(requestPermission).not.toHaveBeenCalled();
    click('[data-cal-notify]');
    await Promise.resolve();
    await Promise.resolve();
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(input('[data-cal-denied]').hidden).toBe(false);
    expect(input('[data-cal-notify]').checked).toBe(false);
  });

  it('requires an offset before saving a repeated wall time and retains the chosen instant', () => {
    const ctx = { ...options(), location: () => ({ ...location(), tz: 'America/New_York' }) };
    const cal = createCalendar(ctx);
    cal.render(host, new Date('2027-11-07T05:00:00Z'));
    click('[data-cal-add]');
    input('[data-cal-title]').value = 'Meeting';
    const time = input('[data-cal-time]');
    time.value = '01:30';
    time.dispatchEvent(new Event('input'));
    expect(input('[data-cal-save]').disabled).toBe(true);
    const offset = input('[data-cal-offset]');
    const expected = Date.parse('2027-11-07T06:30:00Z');
    offset.value = String(expected);
    offset.dispatchEvent(new Event('change'));
    click('[data-cal-save]');
    expect(JSON.parse(localStorage.getItem(ctx.storageKey)!).events[0].at).toBe(expected);
    ctx.location = () => ({ ...location(), tz: 'Europe/London' });
    cal.render(host, new Date(expected));
    const caption = input('[data-cal-edit]').textContent!;
    expect(caption).toContain('UTC-05:00');
    expect(caption.indexOf('Europe/London')).toBeGreaterThan(-1);
    expect(caption.indexOf('Europe/London')).toBeLessThan(caption.indexOf('America/New_York'));
    click('[data-cal-edit]');
    expect(input('[data-cal-zone]').value).toBe('America/New_York');
    expect(input('[data-cal-offset]').value).toBe(String(expected));
  });

  it('labels unsaved events as temporary when a write fails', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem() { throw new Error('Storage full'); } });
    const schedule = createSchedule({ ...options(), changed: vi.fn(), alert: vi.fn() });
    schedule.save(event(Date.now() + 60_000));
    expect(schedule.persistent).toBe(false);
    expect(schedule.events).toHaveLength(1);
  });

  it('sends only one reminder when several planners share storage, including a later tab', async () => {
    const alert = vi.fn(() => 'Reminder');
    const opts = { ...options(), changed: vi.fn(), alert };
    const a = createSchedule(opts);
    const b = createSchedule(opts);
    a.save(event(Date.now() + 3000));
    expect(b.events).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(4000);
    createSchedule(opts);
    await vi.advanceTimersByTimeAsync(500);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(b.events[0]?.alerted).toBe(true);
  });

  it('groups simultaneous reminders without dropping events or disclosing titles', async () => {
    const ctx = options();
    localStorage.setItem(ctx.storageKey, JSON.stringify({
      events: [event(Date.now()), { ...event(Date.now() + 900000), id: 'two', lead: 15 }],
    }));
    createCalendar(ctx).render(host, null);
    await vi.advanceTimersByTimeAsync(100);
    expect(ctx.notify).toHaveBeenCalledTimes(1);
    expect(ctx.notify.mock.calls[0]![0]).toMatch(/× 2/);
    expect(host.querySelectorAll('[data-cal-dismiss]')).toHaveLength(2);
  });

  it('lists overdue reminders on return without another notification', async () => {
    localStorage.setItem('test:events', JSON.stringify({ events: [event(Date.now() - 100000)] }));
    const ctx = options();
    createCalendar(ctx).render(host, null);
    await vi.advanceTimersByTimeAsync(100);
    expect(ctx.notify).not.toHaveBeenCalled();
    expect(input('[data-cal-agenda]').textContent).toContain('Reminders');
    click('[data-cal-dismiss]');
    expect(input('[data-cal-dismiss]')).toBeNull();
  });
});
