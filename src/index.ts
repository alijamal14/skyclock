import './styles/skyclock.css';

export { mountSkyClock } from './skyclock';
export { SkyClockElement, defineSkyClock } from './element';
export { applyStoredTheme, applyThemeToElement, getSystemTheme } from './theme';
export {
  buildMoonLitPath,
  getCompassDirection,
  getDayPart,
  getMoonIllumination,
  getMoonPhaseName,
  getSkyPalette,
  getSkySnapshot,
  getSubSolarAndLunarPoints,
  getSunAltitudeDeg,
  getSunPhaseCategory,
  getSunTimes,
  resolveDynamicTheme,
} from './astronomy';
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
  ResolvedTheme,
  SkyClockAlign,
  SkyClockController,
  SkyClockGlassTint,
  SkyClockOptions,
  SkyClockTab,
  SkyClockVariant,
  SkyLocation,
  SkySnapshot,
  SunPhase,
  SunTimesResult,
  ThemeChangeDetail,
  ThemeMode,
} from './types';
