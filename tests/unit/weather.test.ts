import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWeather, weatherLabel, type WeatherForecast, type WeatherSource } from '../../src/weather';
import type { SkyLocation } from '../../src/types';

const now = Date.parse('2027-01-14T20:20:00Z');
const city: SkyLocation = { name: 'Karachi', lat: 24.865, lng: 67.014, tz: 'Asia/Karachi', src: 'device' };
const forecast: WeatherForecast = {
  lat: city.lat, lng: city.lng, updatedAt: now,
  current: { code: 61, temperature: 24, wind: 20, humidity: 82, apparent: 26 },
  hourly: [{ time: now + 3600000, temperature: 23, code: 45, rain: 23 }],
  daily: [{ date: '2027-01-15', min: 18, max: 26, code: 61 }],
};

function setup(source: WeatherSource, cityOverride = city, locale = 'en') {
  const ctrl = new AbortController();
  const loc = { ...cityOverride };
  const panel = document.createElement('section');
  const stage = document.createElement('div');
  const change = vi.fn();
  const weather = createWeather({
    source, locale: () => locale, location: () => loc, changed: change, signal: ctrl.signal,
  });
  weather.render(panel);
  function click(key: string) {
    panel.querySelector<HTMLButtonElement>(`[data-wx="${key}"]`)!.click();
  }
  return { weather, panel, stage, loc, click, ctrl, change };
}

describe('Optional weather', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('uses the location date, converts units, and keeps supplied data entirely offline', () => {
    const { weather, panel, stage, click } = setup(forecast);
    expect(panel.textContent).toContain('Karachi');
    expect(panel.textContent).toContain('24°');
    expect(panel.textContent).toContain('23%');
    expect(weather.summary(new Date())).toBe('Rain · 18° – 26°C');
    expect(weather.summary(new Date(now + 86400000))).toBe('');
    click('units');
    expect(weather.summary(new Date())).toContain('64° – 79°F');
    weather.decorate(stage, new Date());
    expect(stage.dataset.clouds).toBe('rain');
    weather.decorate(stage, new Date(now + 3600000));
    expect(stage.dataset.clouds).toBe('fog');
    weather.decorate(stage, new Date(now + 7200000));
    expect(stage.dataset.clouds).toBeUndefined();
    expect(stage.querySelector('.sc-wx-layer')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('groups all available hours by local date, preserving zero UV and rain',()=>{
    const {panel,click}=setup({...forecast,hourly:Array.from({length:48},(_,i)=>({time:now+i*3600000,temperature:22,code:0,uv:0,rain:0,precipitation:0})),daily:[{date:'2027-01-16',min:10,max:22,code:0}]});
    click('2027-01-16');
    expect(panel.querySelectorAll('.sc-wx-hours>span')).toHaveLength(24);
    expect(panel.querySelector('.sc-wx-hours')?.textContent).toContain('UV 0');
    click('units');
    expect(panel.querySelector('[data-wx="2027-01-16"]')?.getAttribute('aria-pressed')).toBe('true');
    click('rolling');
    expect(panel.querySelector('[data-wx=rolling]')).toBeNull();
  });

  it('rejects mismatched locations, rejects malformed results and escapes credits', () => {
    expect(setup({ ...forecast, lat: 0 }).panel.textContent).toContain('No forecast');
    expect(setup({ ...forecast, current: { code: 5, temperature: NaN } }).panel.textContent).toContain('No forecast');
    const { panel } = setup({ ...forecast, attribution: '<img src="x">' });
    expect(panel.querySelector('img')).toBeNull();
    expect(panel.textContent).toContain('<img src="x">');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('labels old observations and excludes them from the live sky and calendar', () => {
    const { panel, weather, stage } = setup({ ...forecast, updatedAt: now - 3700000 });
    expect(panel.textContent).toContain('out of date');
    expect(weather.summary(new Date())).toBe('');
    weather.decorate(stage, new Date());
    expect(stage.dataset.clouds).toBeUndefined();
  });

  it('does not treat offset-only estimates as cities', () => {
    const { panel } = setup('open-meteo', { ...city, src: 'approx' });
    expect(panel.querySelector('[data-wx=allow]')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('requires explicit provider consent and sends only rounded coordinates and the zone', async () => {
    const load = vi.fn().mockResolvedValue(forecast);
    const { panel, click, weather } = setup({ name: 'Local weather', load });
    expect(panel.textContent).toContain('Local weather');
    expect(panel.textContent).toContain('Karachi');
    weather.refresh();
    expect(load).not.toHaveBeenCalled();
    click('allow');
    await vi.advanceTimersByTimeAsync(1);
    expect(load).toHaveBeenCalledWith({ lat: 24.9, lng: 67, tz: 'Asia/Karachi' }, expect.anything());
    expect(weather.summary(new Date())).toContain('Rain');
    weather.refresh();
    expect(load).toHaveBeenCalledTimes(1);
    click('stop');
    expect(weather.summary(new Date())).toBe('');
    expect(panel.querySelector('[data-wx=allow]')).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('aborts outstanding requests on a location change and ignores late results', async () => {
    let finish!: (data: WeatherForecast) => void;
    const load = vi.fn().mockReturnValue(new Promise<WeatherForecast>(done => { finish = done; }));
    const { click, loc, panel, weather, ctrl } = setup({ name: 'Weather', load });
    click('allow');
    loc.lng = 0;
    loc.name = 'Somewhere else';
    weather.refresh();
    expect(load.mock.calls[0]![1].aborted).toBe(true);
    finish(forecast);
    await vi.advanceTimersByTimeAsync(1);
    expect(weather.summary(new Date())).toBe('');
    expect(load).toHaveBeenCalledTimes(1);
    expect(panel.textContent).toContain('Somewhere else');
    click('allow');
    ctrl.abort();
    expect(load.mock.calls[1]![1].aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('recovers from errors and rejects late responses after timeout', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockReturnValueOnce(new Promise(() => {})).mockResolvedValue(forecast);
    const { panel, click, weather } = setup({ name: 'Forecast', load });
    click('allow');
    await vi.advanceTimersByTimeAsync(1);
    expect(panel.textContent).toContain('No forecast');
    click('retry');
    await vi.advanceTimersByTimeAsync(15001);
    expect(load.mock.calls[1]![1].aborted).toBe(true);
    expect(panel.textContent).toContain('Try again');
    click('retry');
    await vi.advanceTimersByTimeAsync(1);
    expect(weather.summary(new Date())).toContain('Rain');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('parses Open-Meteo epoch seconds into local days without sending credentials', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true, json: async () => ({
        utc_offset_seconds: 18000,
        current: { time: now / 1000, weather_code: 3, temperature_2m: 17 },
        daily: {
          time: [Date.parse('2027-01-14T19:00Z') / 1000],
          weather_code: [1], temperature_2m_min: [8], temperature_2m_max: [18],
        },
        hourly: { time: [(now + 3600000) / 1000], temperature_2m: [17], weather_code: [1], precipitation_probability: [0] },
      }),
    } as Response);
    const { panel, click, weather } = setup('open-meteo');
    expect(fetch).not.toHaveBeenCalled();
    click('allow');
    await vi.advanceTimersByTimeAsync(1);
    const [url, options] = vi.mocked(fetch).mock.calls[0]!;
    expect(String(url)).toContain('latitude=24.9&longitude=67&timezone=Asia%2FKarachi');
    expect(options?.credentials).toBe('omit');
    expect(options?.referrerPolicy).toBe('no-referrer');
    expect(panel.querySelector('a')?.textContent).toBe('Open-Meteo');
    expect(weather.summary(new Date())).toBe('Partly cloudy · 8° – 18°C');
  });

  it.each(['en', 'ur', 'ar', 'es', 'fr', 'de', 'pt', 'zh', 'ja', 'hi', 'tr', 'bn'])('renders translated labels in %s', locale => {
    const { panel } = setup(forecast, city, locale);
    expect(weatherLabel(locale)).toBeTruthy();
    expect(panel.querySelectorAll('.sc-wx-icon').length).toBe(3);
    expect(panel.textContent).not.toContain('undefined');
  });
});
