import './styles/skyclock.css';

export type { WeatherSource, WeatherProvider, WeatherForecast } from './weather';

export { mountSkyClock } from './skyclock';
export { SkyClockElement, defineSkyClock } from './element';
export { applyStoredTheme, applyThemeToElement, getSystemTheme } from './theme';
export {
  buildMoonLitPath,
  getCompassDirection,
  getCompassKey,
  getDayPart,
  getDayPartKey,
  getMoonIllumination,
  getMoonPhaseKey,
  getMoonPhaseName,
  getPolarDayState,
  getSkyPalette,
  getSkySnapshot,
  getSubSolarAndLunarPoints,
  getSunAltitudeDeg,
  getSunPhaseCategory,
  getSunTimes,
  projectBodyToScene,
  resolveDynamicTheme,
} from './astronomy';
export {
  EN_LOCALE,
  EN_MESSAGES,
  fmtMsg,
  formatCompactDuration,
  getLocalePack,
  getRegisteredLocales,
  registerLocale,
  resolveLocaleConfig,
} from './i18n';
export {
  CURATED_CITIES,
  DEFAULT_CITY_IDS,
  formatClockParts,
  formatShortTime,
  getLocalTimeZone,
  getRelativeZone,
  getTimeZoneInfo,
  inferLocationFromTimeZone,
  isValidTimeZone,
  searchCities,
} from './cities';

export type {
  ApplyStoredThemeOptions,
  BuiltInThemeMode,
  CityEntry,
  ClockFormat,
  FollowModeOption,
  IconName,
  PolarDayState,
  ResolvedTheme,
  SkyClockAlign,
  SkyClockController,
  SkyClockDirection,
  SkyClockGlassTint,
  SkyClockLocaleCode,
  SkyClockMessages,
  SkyClockOptions,
  SkyClockTab,
  SkyClockVariant,
  SkyLocation,
  SkySnapshot,
  StorageKeyMap,
  SunPhase,
  SunTimesResult,
  ThemeChangeDetail,
  ThemeMode,
} from './types';
export type { CompassKey, DayPartKey, MoonPhaseKey } from './astronomy';
export type { ResolvedLocaleConfig, SkyClockLocalePack } from './i18n';
