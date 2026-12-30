import { expect, it } from 'vitest';
import { parseCalendar } from '../../src/sources';
import { normalizeForecast } from '../../src/weather-data';

const source = (body: string) =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'UID:1',
    'SUMMARY:São Paulo',
    body,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
it('imports recurring all-day events with exclusive ends and exclusions', async () => {
  const entries = await parseCalendar(
    source(
      'DTSTART;VALUE=DATE:20280228\nDTEND;VALUE=DATE:20280229\nRRULE:FREQ=DAILY;COUNT=3\nEXDATE;VALUE=DATE:20280229',
    ),
    'UTC',
    '2028-01-01',
  );
  expect(entries.map((e) => e.start)).toEqual(['2028-02-28', '2028-03-01']);
  expect(entries[0]?.end).toBe('2028-02-29');
});
it('preserves recurring New York civil time across DST', async () => {
  const entries = await parseCalendar(
    source('DTSTART;TZID=America/New_York:20270313T090000\nRRULE:FREQ=DAILY;COUNT=2'),
    'UTC',
    '2027-03-13',
  );
  expect(entries.map((e) => new Date(e.at!).getUTCHours())).toEqual([14, 13]);
});
it('rejects malformed and overly frequent calendars', async () => {
  for (const body of ['invalid', source('DTSTART:20270101T100000Z\nRRULE:FREQ=SECONDLY')])
    await expect(parseCalendar(body, 'UTC', '2027-01-01')).rejects.toThrow();
});
it('keeps real zeroes and omits malformed weather metrics', () => {
  const data = normalizeForecast(
    {
      lat: 0,
      lng: 0,
      updatedAt: Date.now(),
      current: { temperature: 0, code: 0 },
      hourly: [{ time: 0, temperature: 0, code: 0, rain: 0, uv: -1, precipitation: 0 }],
    },
    { lat: 0, lng: 0 },
  );
  expect(data?.hourly?.[0]).toMatchObject({ rain: 0, uv: undefined, precipitation: 0 });
});
