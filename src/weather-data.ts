/** Metric weather data. Temperatures use °C, wind uses km/h and codes use WMO numbers. */
interface Conditions {
  temperature: number;
  code: number;
}

export interface WeatherForecast {
  lat: number;
  lng: number;
  /** Unix timestamp in milliseconds. */
  updatedAt: number;
  current: Conditions & { humidity?: number; wind?: number; apparent?: number };
  /** Start of each hour, in Unix milliseconds. Rain probability is a percentage. */
  hourly?: Array<Conditions & { time: number; rain?: number }>;
  /** Calendar dates in the forecast location, formatted YYYY-MM-DD. */
  daily?: Array<{ date: string; min: number; max: number; code: number }>;
  /** Plain text credit for the source. */
  attribution?: string;
}

export interface WeatherProvider {
  /** This name is displayed before requesting consent. */
  name: string;
  load(place: { lat: number; lng: number; tz: string }, signal: AbortSignal): Promise<WeatherForecast>;
}

export type WeatherSource = 'open-meteo' | WeatherProvider | WeatherForecast;

export function category(code: number): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  if (code >= 95) return 6;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 5;
  if (code >= 51) return 4;
  if (code >= 45) return 3;
  if (code >= 3) return 2;
  return code === 0 ? 0 : 1;
}

const validConditions = (c: Conditions) => c && Number.isFinite(c.temperature) && Number.isFinite(c.code);

/** Reject malformed or mismatched results before they can reach the sky or calendar. */
export function normalizeForecast(data: WeatherForecast, place: { lat: number; lng: number }): WeatherForecast | null {
  if (!data || !Number.isFinite(data.lat) || !Number.isFinite(data.lng) ||
    Math.abs(place.lat - data.lat) > .15 || Math.abs(place.lng - data.lng) > .15 ||
    !Number.isFinite(data.updatedAt) || !Number.isFinite(+new Date(data.updatedAt)) ||
    data.updatedAt > Date.now() + 60000 || !validConditions(data.current)) return null;
  return {
    ...data,
    hourly: Array.isArray(data.hourly) ? data.hourly.filter(h => validConditions(h) &&
      Number.isFinite(h.time) && Number.isFinite(+new Date(h.time))).sort((a, b) => a.time - b.time) : [],
    daily: Array.isArray(data.daily) ? data.daily.filter(d => d && /^\d{4}-\d{2}-\d{2}$/.test(d.date) &&
      Number.isFinite(Date.parse(d.date)) && Number.isFinite(d.min) && Number.isFinite(d.max) &&
      d.min <= d.max && Number.isFinite(d.code)).sort((a, b) => a.date.localeCompare(b.date)) : [],
  };
}

interface OpenMeteoResponse {
  current: {
    temperature_2m: number;
    weather_code: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    time: number;
  };
  hourly: {
    time: number[];
    temperature_2m: number[];
    weather_code: number[];
    precipitation_probability: number[];
  };
  daily: {
    time: number[];
    weather_code: number[];
    temperature_2m_min: number[];
    temperature_2m_max: number[];
  };
  utc_offset_seconds: number;
}

export const openMeteo: WeatherProvider = {
  name: 'Open-Meteo',
  async load({ lat, lng, tz }, signal) {
    const query = new URLSearchParams({
      latitude: String(lat), longitude: String(lng), timezone: tz,
      current: 'temperature_2m,weather_code,apparent_temperature,relative_humidity_2m,wind_speed_10m',
      hourly: 'temperature_2m,weather_code,precipitation_probability',
      daily: 'temperature_2m_min,temperature_2m_max,weather_code',
      timeformat: 'unixtime', forecast_days: '7',
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, {
      signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store',
    });
    if (!response.ok) throw new Error('Forecast unavailable');
    const { current, hourly, daily, utc_offset_seconds } = await response.json() as OpenMeteoResponse;
    return {
      lat, lng, updatedAt: current.time * 1000,
      current: {
        temperature: current.temperature_2m, code: current.weather_code,
        apparent: current.apparent_temperature, humidity: current.relative_humidity_2m, wind: current.wind_speed_10m,
      },
      hourly: hourly.time.map((time, i) => ({
        time: time * 1000, temperature: hourly.temperature_2m[i]!, code: hourly.weather_code[i]!,
        rain: hourly.precipitation_probability[i],
      })),
      daily: daily.time.map((time, i) => ({
        // The API aggregates daily values at a fixed offset, even on DST transition days.
        date: new Date((time + utc_offset_seconds) * 1000).toISOString().slice(0, 10),
        min: daily.temperature_2m_min[i]!, max: daily.temperature_2m_max[i]!, code: daily.weather_code[i]!,
      })),
    };
  },
};
