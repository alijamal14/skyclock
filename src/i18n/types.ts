import type { CompassKey, DayPartKey, MoonPhaseKey } from '../astronomy';

export type SkyClockLocaleCode =
  | 'en'
  | 'ur'
  | 'ar'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'zh'
  | 'ja'
  | 'hi'
  | 'tr'
  | 'bn';

export type SkyClockDirection = 'ltr' | 'rtl' | 'auto';

export interface SkyClockMessages {
  nextLight?: string;
  nextDark?: string;
  close?: string;
  details?: string;
  skyLocation?: string;
  automatic?: string;
  places?: Record<string, string>;
  tabSky: string;
  tabWorld: string;
  ariaViews: string;
  ariaDialog: string;
  ariaDialogWithWorld: string;
  ariaClockFormat: string;
  ariaThemeGroup: string;
  ariaScrubber: string;
  ariaWorldShift: string;
  ariaWorldClocks: string;
  ariaSuggestions: string;
  ariaSearchCity: string;
  ariaWorldMap: string;
  ariaWorldMapLabel: string;
  ariaSkySunAbove: string;
  ariaSkySunBelow: string;
  ariaSkyMoonAbove: string;
  ariaSkyMoonBelow: string;
  ariaSkyScene: string;
  ariaTriggerTheme: string;
  ariaTriggerNow: string;
  ariaTriggerSuffix: string;
  ariaPinCity: string;
  ariaRemoveCity: string;
  pinShownTitle: string;
  pinHiddenTitle: string;
  removeCityTitle: string;
  modeAutoLabel: string;
  modeAutoHint: string;
  modeSystemLabel: string;
  modeSystemHint: string;
  modeLightLabel: string;
  modeLightHint: string;
  modeDarkLabel: string;
  modeDarkHint: string;
  modeDynamicLabel: string;
  modeDynamicHint: string;
  sunrise: string;
  sunset: string;
  solarNoon: string;
  daylight: string;
  litPercent: string;
  sunriseIn: string;
  sunsetIn: string;
  polarDay: string;
  polarNight: string;
  polarDayDetail: string;
  polarNightDetail: string;
  durationHM: string;
  durationH: string;
  durationM: string;
  preview: string;
  dragToPreview: string;
  backToNow: string;
  now: string;
  shiftPlanCall: string;
  here: string;
  youAreHere: string;
  localTime: string;
  today: string;
  tomorrow: string;
  yesterday: string;
  daysOffset: string;
  sameTime: string;
  addCityPlaceholder: string;
  noCityMatches: string;
  timeZoneLabel: string;
  hoverEmpty: string;
  hoverThemeSuffix: string;
  mapLoading: string;
  mapError: string;
  mapOverhead: string;
  legendDay: string;
  legendTwilight: string;
  legendNight: string;
  noteAuto: string;
  noteDynamic: string;
  noteDynamicPolarDay: string;
  noteDynamicPolarNight: string;
  noteSystem: string;
  noteFixed: string;
  noteWherePrefix: string;
  noteWhereDevice: string;
  noteWhereTz: string;
  noteWhereApprox: string;
  noteLocalCalc: string;
  useMyLocation: string;
  useTimeZoneInstead: string;
  yourLocation: string;
  geoUnsupported: string;
  geoUsing: string;
  geoDenied: string;
  noticeSunset: string;
  noticeSunrise: string;
  noticeMaxClocks: string;
  noticeMaxPins: string;
  dayParts: Record<DayPartKey, string>;
  moonPhases: Record<MoonPhaseKey, string>;
  phaseLabels: { day: string; tw: string; night: string; na: string };
  compass: Record<CompassKey, string>;
  resolvedLight: string;
  resolvedDark: string;
  unit12h: string;
  unit24h: string;
}

export interface SkyClockLocalePack {
  code: SkyClockLocaleCode;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  messages: SkyClockMessages;
}

export interface ResolvedLocaleConfig {
  code: string;
  dir: 'ltr' | 'rtl';
  messages: SkyClockMessages;
}
