import type { SkyClockDirection, SkyClockLocaleCode, SkyClockMessages } from './i18n/types';
import type { StorageKeyMap } from './storage';

export type { SkyClockDirection, SkyClockLocaleCode, SkyClockMessages, StorageKeyMap };

export type BuiltInThemeMode = 'system' | 'light' | 'dark' | 'dynamic';
export type ThemeMode = BuiltInThemeMode | 'auto';
export type ResolvedTheme = 'light' | 'dark';
export type SkyClockVariant = 'default' | 'glass';
export type SkyClockGlassTint =
  | 'auto'
  | 'clear'
  | 'frost'
  | 'obsidian'
  | 'emerald'
  | 'ocean'
  | 'amethyst'
  | 'amber'
  | 'rose';
export type SkyClockAlign = 'auto' | 'left' | 'right';
export type ClockFormat = '12' | '24';
export type SkyClockTab = 'sky' | 'world' | 'calendar' | 'weather';
export type SunPhase = 'day' | 'tw' | 'night' | 'na';
export type PolarDayState = 'normal' | 'midnight-sun' | 'polar-night';

export type IconName =
  | 'calendar'
  | 'weather'
  | 'sun'
  | 'moon'
  | 'sunrise'
  | 'sunset'
  | 'monitor'
  | 'globe'
  | 'clock'
  | 'pin'
  | 'locate'
  | 'search'
  | 'eye'
  | 'eye-off'
  | 'x'
  | 'refresh'
  | 'branch'
  | 'check';

export interface SkyLocation {
  name: string;
  lat: number;
  lng: number;
  tz?: string;
  id?: string;
  src: 'device' | 'tz' | 'approx' | 'custom';
}

export interface CityEntry {
  id: string;
  name: string;
  country: string;
  tz: string;
  lat: number | null;
  lng: number | null;
  pin?: boolean;
}

export interface FollowModeOption {
  /** Card title shown in the theme radio group (e.g. "Workspace", "Branch", "App"). */
  label: string;
  /** Short subtitle under the label (default: "App default"). */
  hint?: string;
  /** Built-in icon name (default: "branch"). */
  icon?: IconName;
  /** Resolves the external light/dark theme on demand. */
  resolve: () => ResolvedTheme;
  /** Optional custom explanatory HTML/text shown below the theme cards when active. */
  note?: () => string;
}

export interface SunTimesResult {
  sunrise: Date;
  sunset: Date;
  solarNoon: Date;
  nadir: Date;
  dawn: Date;
  dusk: Date;
  nauticalDawn: Date;
  nauticalDusk: Date;
  nightEnd: Date;
  night: Date;
  goldenHourEnd: Date;
  goldenHour: Date;
}

export interface SkySnapshot {
  date: Date;
  loc: SkyLocation;
  sunAlt: number;
  sunAz: number;
  moonAlt: number;
  moonAz: number;
  frac: number;
  phase: number;
  times: SunTimesResult;
}

export interface ThemeChangeDetail {
  mode: ThemeMode;
  resolved: ResolvedTheme;
}

export interface SkyClockOptions {
  /**
   * Prefix for localStorage keys (default: `'skyclock'`).
   * Set to `null` to disable browser persistence completely.
   */
  storagePrefix?: string | null;
  /**
   * Override just the theme localStorage key (useful when migrating an existing app).
   */
  storageKey?: string;
  /**
   * Override individual localStorage keys (`theme`, `daylight`, `tab`, `clockFormat`, `location`, `worldClocks`).
   */
  storageKeys?: Partial<StorageKeyMap>;
  /**
   * Initial theme mode when no preference is stored.
   * Defaults to `'auto'` when `follow` is configured, otherwise `'system'`.
   */
  defaultMode?: ThemeMode;
  /**
   * Automatically apply the resolved theme attribute/class to `themeTarget` (default: `true`).
   */
  manageDocument?: boolean;
  /**
   * Element receiving theme attributes/classes (default: `document.documentElement`).
   */
  themeTarget?: HTMLElement;
  /**
   * Dataset attribute key set on `themeTarget` (default: `'theme'`, setting `data-theme="light|dark"`).
   * Set to `null` to disable dataset attributes.
   */
  themeAttribute?: string | null;
  /**
   * CSS class toggled on `themeTarget` when resolved theme is `'dark'` (default: `'dark'`).
   * Set to `null` to disable class toggling.
   */
  darkClass?: string | null;
  /**
   * Visual preset: `'default'` adapts to light/dark tokens; `'glass'` renders a translucent glass theme.
   */
  variant?: SkyClockVariant;
  /**
   * Built-in color palette when `variant` is `'glass'` (default: `'auto'`).
   * `'auto'` adapts between light frosted glass and dark obsidian glass following the resolved theme.
   * `'clear'` provides high-transparency adaptive glass for vivid or media backdrops.
   */
  tint?: SkyClockGlassTint;
  /**
   * Optional space-separated CSS class name(s) applied to the trigger root and portaled surfaces
   * (`popover`, `hover` card, and `status` toast) so per-instance `--sc-*` variables propagate cleanly.
   */
  className?: string;
  /**
   * Horizontal alignment of popover & hover card relative to the button (default: `'auto'`).
   */
  align?: SkyClockAlign;
  /**
   * Enable the optional "Use my location" browser Geolocation button (default: `true`).
   */
  allowGeolocation?: boolean;
  /**
   * Enable the World Clock tab & hover world clocks list (default: `true`).
   */
  worldClock?: boolean;
  /**
   * Enable the Natural Earth day/night SVG map inside the World Clock tab (default: `true`).
   */
  worldMap?: boolean;
  /** Enable the monthly daylight calendar. Defaults to false. */
  calendar?: boolean;
  secondaryCalendar?: 'persian' | 'islamic-civil' | 'hebrew' | 'chinese' | false;
  calendarFeeds?: boolean;
  /** Enable local events and reminders. Also enables Calendar. */
  planner?: boolean;
  /** Optional event storage namespace. storagePrefix: null always wins. */
  plannerKey?: string;
  /** Host-supplied data or a consent-gated provider. Off by default. */
  weather?: import('./weather').WeatherSource | false;
  /**
   * Default 12h or 24h clock format when none is stored (default: `'12'`).
   */
  defaultClockFormat?: ClockFormat;
  /**
   * Default cities shown in the World Clock tab on first visit (city IDs or full `CityEntry` objects).
   */
  defaultCities?: Array<string | CityEntry>;
  /**
   * Extra custom cities merged into the searchable city catalog.
   */
  extraCities?: CityEntry[];
  /**
   * Optional custom location override instead of timezone/geolocation inference.
   */
  location?: { tz?: string; name: string; lat: number; lng: number } | null;
  /**
   * Optional BCP 47 locale tag (e.g. `'en'`, `'ur'`, `'ar'`, `'es'`, `'ja'`).
   * Import `'skyclock/locales'` or an individual `'skyclock/locales/<code>'` pack to enable non-English copy.
   */
  locale?: SkyClockLocaleCode | (string & {});
  /**
   * Override text direction (`'ltr'`, `'rtl'`, or `'auto'`).
   * Defaults to the active locale's direction (`'rtl'` for Urdu and Arabic).
   */
  dir?: SkyClockDirection;
  /**
   * Optional partial message overrides merged on top of the active locale pack.
   */
  messages?: Partial<SkyClockMessages>;
  /**
   * Optional extra first theme card that follows an external/server setting (e.g. "Branch" or "Workspace").
   */
  follow?: FollowModeOption | null;
  /**
   * Element where the fixed popover and hover tooltip are mounted (default: `document.body`).
   */
  portalTarget?: HTMLElement;
  /**
   * Callback fired whenever the selected mode or resolved light/dark theme changes.
   */
  onThemeChange?: (detail: ThemeChangeDetail) => void;
  /**
   * Callback fired whenever the user toggles between 12h and 24h clock formats.
   */
  onClockFormatChange?: (format: ClockFormat) => void;
  /**
   * Optional callback for status notifications (e.g. sunrise/sunset theme switch).
   * If omitted, SkyClock displays a subtle built-in status toast.
   */
  onNotice?: (message: string) => void;
}

export interface SkyClockController {
  getMode(): ThemeMode;
  getResolvedTheme(): ResolvedTheme;
  setMode(mode: ThemeMode, options?: { animate?: boolean }): void;
  getClockFormat(): ClockFormat;
  setClockFormat(format: ClockFormat): void;
  open(tab?: SkyClockTab): void;
  close(): void;
  setLocale?(locale?: string, dir?: SkyClockDirection): void;
  refresh(): void;
  destroy(): void;
}

export interface ApplyStoredThemeOptions {
  location?: SkyClockOptions['location'];
  storagePrefix?: string | null;
  storageKey?: string;
  storageKeys?: Partial<StorageKeyMap>;
  defaultMode?: BuiltInThemeMode;
  themeTarget?: HTMLElement;
  themeAttribute?: string | null;
  darkClass?: string | null;
}
