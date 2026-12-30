# SkyClock

Sky-based theme switcher (`System`, `Light`, `Dark`, `Dynamic` sunrise/sunset) and day/night world clock. Works as a vanilla JS module or `<sky-clock>` Web Component, with no runtime dependencies.

[![CI](https://github.com/alijamal14/skyclock/actions/workflows/ci.yml/badge.svg)](https://github.com/alijamal14/skyclock/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/skyclock.svg)](https://www.npmjs.com/package/skyclock)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

[Live demo](https://ali.mk313.com/skyclock/) · [Changelog](./CHANGELOG.md) · [Development and deployment](./CONTRIBUTING.md)

The demo follows `main`. The updated panel, sky city picker, searchable language picker, optional calendar/planner/weather tabs, and standalone language scripts are available in the source build ahead of the next npm release. To try this revision locally, run `npm ci` and `npm run dev`.

| Sky & Theme (Light) | Sky & Theme (Dark) | Day / Night World Map |
| :---: | :---: | :---: |
| ![Sky Light](docs/screenshots/sky-light.png) | ![Sky Dark](docs/screenshots/sky-dark.png) | ![World Map](docs/screenshots/world-map.png) |

| Liquid Glass Variant | Calendar & Planner | Weather Forecast |
| :---: | :---: | :---: |
| ![Liquid Glass](docs/screenshots/sky-glass.png) | ![Calendar and Planner](docs/screenshots/calendar.png) | ![Weather Forecast](docs/screenshots/weather.png) |

---

## Features

- **Sky view:** Inline SVG scene with an illustrated sunrise-to-sunset timeline, a projected moon, lunar phase and tilt, twilight sky gradients, stars, clouds, polar midnight-sun/polar-night support, and lit house windows after dusk.
- **24-hour preview scrubber:** Drag across the day to preview sunrise, solar noon, dusk, and night, with an animated arc sweep back to the current time.
- **Theme modes:** `System` (OS preference), `Light`, `Dark`, `Dynamic` (switches automatically at local sunrise and sunset), plus an optional custom `follow` mode for apps that have a workspace or server default. Selected mode shows a crisp checkmark badge right next to the sky preview. Uses the View Transitions API when available and keeps `data-theme="dark|light"` and `.dark` in sync.
- **World clock & day/night map:** Lazy-loaded Natural Earth SVG map showing the solar terminator, civil/nautical/astronomical twilight bands, sub-solar and sub-lunar points, night-side city lights, and hover-linked pins. Includes a ±12h meeting-planner time shift slider, rolling odometer digits, and search across 85+ cities plus all IANA time zones.
- **12 languages & RTL (opt-in):** Built-in English (`en`) plus 11 tree-shakeable locale packs (`ur`, `ar`, `es`, `fr`, `de`, `pt`, `zh`, `ja`, `hi`, `tr`, `bn`) via `skyclock/locales` or individual `skyclock/locales/<code>` imports, with automatic RTL layout for Urdu and Arabic (clock digits, coastlines, and solar timeline stay LTR). The demo adds a searchable language picker with native select fallback on narrow/touch screens.
- **Calendar & personal planner (opt-in):** Enable `calendar` for a month and week daylight preview that drives both the sky and world clock for any date and time, handling polar conditions and DST repeated/skipped hours. Enable `planner` to add local browser events (with in-memory fallback when storage is unavailable), upcoming/missed reminders, cross-tab sync, and optional browser notifications.
- **Weather forecasts (opt-in):** Off by default. Enable `weather` with host-supplied `WeatherForecast` data (offline), a custom `WeatherProvider`, or `'open-meteo'` with explicit per-city and per-provider user consent. Displays current conditions, C/F toggle, hourly strip, 7-day outlook, and illustrated sky weather layers.
- **Hover card:** Hovering or focusing the button shows the full date, live seconds, up to 6 pinned world clocks, and the countdown to the next sunrise or sunset.
- **Liquid glass variant:** Optional `variant="glass"` preset with specular bezel rims, concentric capsule controls, `prefers-reduced-transparency` / `prefers-contrast` fallbacks, and 9 built-in palettes (`auto`, `clear`, `frost`, `obsidian`, `emerald`, `ocean`, `amethyst`, `amber`, `rose`).
- **Local-only core & SSR-safe imports:** Core sky, world clock, and local calendar features run in the browser with no backend, API keys, or external requests. Optional geolocation rounds coordinates to ~10 km and stores them only in `localStorage`. Optional weather only contacts an external provider (such as Open-Meteo) after explicit user consent for the selected city and provider. Entry points (`skyclock`, `skyclock/element`, `skyclock/locales`) import cleanly in Node SSR without DOM globals.
- **Keyboard, responsive & accessibility:** Dialog focus entry and Tab/Shift+Tab trapping, ARIA `tablist`/`tabpanel`, `radiogroup`, `combobox`/`listbox`, `tooltip`, Escape handling with focus restoration, container-query label adaptation down to `320px` phones, uncropped short-screen (`1280x650`) sky layout, and `prefers-reduced-motion` support.

---

## Installation

```bash
npm install skyclock
```

Or load the standalone bundle directly from a CDN:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/skyclock/dist/skyclock.css" />
<script src="https://cdn.jsdelivr.net/npm/skyclock/dist/skyclock.global.js"></script>

<sky-clock></sky-clock>
```

---

## Quick Start

### 1. Web Component (`<sky-clock>`)

Works in plain HTML, Astro, ASP.NET Razor, React 19, Vue, Svelte, and HTMX:

```ts
import 'skyclock/style.css';
import 'skyclock/element';
```

```html
<!-- Adaptive Light / Dark widget -->
<sky-clock></sky-clock>

<!-- Adaptive Liquid Glass (defaults to tint="auto": light frost / dark obsidian) -->
<sky-clock variant="glass" align="right"></sky-clock>

<!-- High-transparency adaptive Clear glass or branded tint -->
<sky-clock variant="glass" tint="clear"></sky-clock>
<sky-clock variant="glass" tint="ocean"></sky-clock>

<!-- Sky & Theme only (disables World Clock tab) -->
<sky-clock world-clock="false"></sky-clock>
```

Listen for theme changes via standard DOM events:

```js
document.querySelector('sky-clock').addEventListener('skyclock:theme', (e) => {
  console.log('Theme changed:', e.detail); // { mode: 'dynamic', resolved: 'dark' }
});
```

### 2. Vanilla JS / TypeScript API (`mountSkyClock`)

```ts
import { mountSkyClock, applyStoredTheme } from 'skyclock';
import 'skyclock/style.css';

// Optional: sync stored theme before mount (for SPAs / JS entry points)
applyStoredTheme();

const clock = mountSkyClock('#header-clock', {
  variant: 'default',
  defaultMode: 'dynamic',
  defaultCities: ['london-europe-london', 'new-york-america-new-york', 'tokyo-asia-tokyo'],
  onThemeChange({ mode, resolved }) {
    console.log(mode, resolved);
  },
});

// Programmatic control
clock.open('world');
clock.setMode('dark', { animate: true });
clock.destroy(); // cleans up DOM nodes, observers, timers, and listeners
```

### Preventing Light/Dark Flash (FOUC) on Reload

Because module scripts execute after stylesheets paint, place this small inline script in `<head>` before your CSS to apply the saved theme before first paint (add `data-cfasync="false"` if your site uses Cloudflare Rocket Loader):

```html
<script data-cfasync="false">
  (function () {
    try {
      var m = localStorage.getItem('skyclock:theme') || 'system';
      var d = m === 'dynamic' ? localStorage.getItem('skyclock:daylight') : null;
      var r =
        m === 'dark' || m === 'light'
          ? m
          : d === 'dark' || d === 'light'
            ? d
            : matchMedia('(prefers-color-scheme: dark)').matches
              ? 'dark'
              : 'light';
      var el = document.documentElement;
      el.dataset.theme = r;
      el.dataset.themePref = m;
      el.classList.toggle('dark', r === 'dark');
    } catch (e) {}
  })();
</script>
```

### 3. Custom "Follow" Mode (Optional 5th Theme Card)

For apps, workspaces, or kiosk displays that have an admin or server default theme while still allowing local overrides:

```ts
mountSkyClock('#kiosk-clock', {
  variant: 'glass',
  manageDocument: false,
  allowGeolocation: false,
  follow: {
    label: 'Workspace',
    hint: 'Admin setting',
    icon: 'branch',
    resolve: () => serverConfig.theme, // 'light' | 'dark'
  },
  onThemeChange({ mode, resolved }) {
    applyCustomAppTheme(mode, resolved);
  },
});
```

---

### 4. Localization & RTL (12 Languages, Opt-In)

English (`en`) is built in with zero extra bytes. Import either a single locale pack or all 11 optional packs (`ur`, `ar`, `es`, `fr`, `de`, `pt`, `zh`, `ja`, `hi`, `tr`, `bn`):

```ts
// Single language (e.g. Urdu with automatic RTL)
import 'skyclock/locales/ur';
import 'skyclock/style.css';
import { mountSkyClock } from 'skyclock';

mountSkyClock('#header-clock', {
  locale: 'ur', // automatic dir="rtl" for ur & ar
});

// Or register all 12 languages at once:
// import 'skyclock/locales';
```

With the `<sky-clock>` element:

```html
<sky-clock locale="ar" dir="rtl"></sky-clock>
```

---

### Sky location, time and privacy

Open the location button in the sky to search for a city in English or the active language. **Automatic** clears the choice and returns to the device time zone estimate. Only the device-location button requests browser permission. A host-supplied location takes precedence. Supply an IANA time zone for a fixed sky outside the device zone.

```ts
import 'skyclock/style.css';
import 'skyclock/locales/ur';
import { mountSkyClock } from 'skyclock';

const clock = mountSkyClock('#header-clock', {
  location: { name: 'Lahore', lat: 31.55, lng: 74.34, tz: 'Asia/Karachi' },
  locale: 'ur',
  storagePrefix: null,
});
clock.setLocale?.('en');
```

The main clock and **Here** always follow the device. The chosen place controls the sky, countdown and Dynamic mode. Fixed coordinates without a zone use a nearby catalog match when available and otherwise the device zone. The preview spans the actual local day, including 23-hour and 25-hour days. On a repeated hour, the offset identifies the instant. Moving either slider leaves the active theme unchanged.

The existing location key stores rounded device coordinates or the chosen city, coordinates, ID and zone. Setting `storagePrefix: null` disables browser storage even when key overrides are provided. Existing mode, format, location and world clock keys are reused.

### Standalone language scripts

Serve matching files from the same package version. Load the global bundle before its language scripts. Registration updates connected clocks that requested that language.

```html
<link rel="stylesheet" href="./dist/skyclock.css">
<sky-clock locale="ar"></sky-clock>
<script src="./dist/skyclock.global.js"></script>
<script src="./dist/locales/ar.global.js"></script>
```

### Calendar, planner and weather

Calendar, Planner and Weather are opt-in. The ESM build splits them into separate chunks. The standalone browser bundle contains the modules and starts them only when enabled. Existing embeds keep their current tabs.

```html
<sky-clock calendar planner weather="open-meteo"></sky-clock>
```

```ts
import { mountSkyClock } from 'skyclock';
import 'skyclock/style.css';

mountSkyClock('#header-clock', {
  calendar: true,
  planner: true,
  plannerKey: 'my-app:planner', // optional; defaults to `${storagePrefix}:planner`
  weather: 'open-meteo', // or a custom WeatherProvider / host-supplied WeatherForecast
});
```

- **Storage & privacy:** The calendar alone stores no appointments and requests no notification permission. With `planner: true`, events are stored locally under `${storagePrefix}:planner` (or `plannerKey`); passing `storagePrefix: null` switches to temporary in-memory mode even when `plannerKey` is set.
- **Weather consent:** Weather stays off by default. External providers (`'open-meteo'` or a custom `WeatherProvider`) never fire network requests until the user explicitly approves the provider and selected sky city. Changing the provider or city, or remounting the widget, requires fresh approval. Only rounded coordinates and the time zone are sent; saved world cities and planner events are never included. Host-supplied `WeatherForecast` objects render offline without contacting any external service.
- **Provider terms:** If you enable Open-Meteo on a commercial or high-traffic site, review [Open-Meteo's usage terms](https://open-meteo.com/en/pricing).

The calendar starts in the sky city's time zone. Choose another zone to enter a meeting in that city's local time. **Preview** shows that instant in the sky and world clock. **Back to now** returns both to live time. The header, Dynamic theme and reminders always use real time.

Timed appointments keep their original instant when you travel. All-day events keep their date. Appointments are saved for this browser and site. Other scripts on that origin can read them. On shared devices, use temporary storage or configure a separate key for each account and remove saved data on sign-out. Keys separate records but do not control access.

Reminders appear in the widget. Users can also enable browser notifications where supported. Coincident reminders share one alert, and event titles stay out of system notifications. The page must be running for timely delivery. On return, check the calendar for missed reminders.

#### Navigate and compare calendars

With Calendar enabled, call `clock.open('calendar')` or select Calendar. Open the month heading to type a year and choose a month. Week and Month share the selected date. Focus a date before using the wheel, swipe horizontally, or press Page Up/Down. Hold Shift with Page Up/Down for years. The agenda scrolls independently.

Choose a secondary date beneath Gregorian days. Supported identifiers are `persian`, `islamic-civil` (tabular, not a local moon sighting), `hebrew` and `chinese` (lunisolar). Availability depends on browser Intl data. An explicit host value sets the initial display on each mount. Otherwise SkyClock remembers the last selection under the planner key plus `:secondary`. Event dates stay Gregorian.

Tom Select filters time zones by city, identifier or offset. Enter a time directly or open the clock for minute selection and Save. The inline editor keeps the existing time-zone and daylight-saving checks. The module build loads Tom Select and ical.js on demand. The standalone global build bundles them.

![Jump to a month](docs/screenshots/month-picker.png)

#### Import events or subscribe to public holidays

```html
<sky-clock calendar calendar-feeds secondary-calendar="persian"></sky-clock>
```

Enable `calendarFeeds: true` with Calendar or Planner. Expand Import, choose a local ICS file or enter a **public** HTTPS calendar URL and select Subscribe. Review the name, date range and occurrence count before saving. Local files stay on device. Subscribing contacts the provider directly without credentials. The server must allow browser CORS requests and cannot redirect. If blocked, download the ICS yourself and use file import.

The browser stores URLs and read-only occurrences under the planner key plus `:sources`. Never enter private token URLs. Null storage prefixes keep sources in memory for this instance. Reimporting a filename or URL replaces that source on confirmation. Hide, manually refresh or remove it without changing personal events. Automatic refresh is opt-in and runs hourly while the calendar view stays open. Failures retain the previous snapshot. Imported events never send reminders.

Limits per source include 512 KiB, 2,000 event components, 4,000 expanded occurrences and a recurrence horizon through the fifth year after the selected year. Subdaily rules are unsupported. Floating times use the selected zone at import. Use a specific UTC instant for ambiguous times. This is a read-only importer, not two-way calendar sync.

#### Supply weather from your app

Set `weather` to a forecast object or to a provider with a display name and a `load(place, signal)` function. For example, a host with an existing forecast can use the following shape.

```ts
import type { WeatherForecast } from 'skyclock';

const sample: WeatherForecast = {
  lat: 24.86, lng: 67.01, updatedAt: Date.now(),
  current: { temperature: 24, code: 1, humidity: 48, wind: 14 },
  attribution: 'Sample forecast',
};
mountSkyClock('#forecast', {
  location: { name: 'Karachi', lat: sample.lat, lng: sample.lng, tz: 'Asia/Karachi' },
  weather: sample,
});
```

Select an enabled forecast date for that local day's available hours. The 24 h control restores the rolling forecast. Use arrows, swipe, keyboard or drag the position rail. Hourly and daily records optionally include `rain` (probability in percent), `precipitation` (millimetres) and `uv` (UV index). Daily values represent maximum probability, total precipitation and maximum UV respectively. Missing values are omitted.

![Weather for a selected date](docs/screenshots/forecast-day.png)

Supply Celsius temperatures, WMO weather codes, percentages, wind in km/h and Unix milliseconds. Optional `hourly` rows contain `time`, `temperature`, `code` and optional `rain` probability. Optional `daily` rows contain a local `date` (YYYY-MM-DD), `min`, `max` and `code`. Use the observation timestamp for real forecasts. Stale or mismatched data must not drive the scene.

Custom providers receive `{ lat, lng, tz }` and an abort signal. Resolve to the same forecast shape. Keep provider keys on your server. Built-in requests use coordinates rounded to one decimal place, and users can stop updates in the Weather tab.

### Upgrading and rolling back

Replace the JS, optional language packs and CSS together. Existing custom elements, controller calls, storage prefixes and CSS variables continue to work. The layout inside the dialog has changed. Use the public styling variables for custom colors and spacing. Test Dynamic mode and any host-managed theme on a staging page. To roll back, restore all files from the previous release together. Earlier versions can read the coordinates of a selected city but may interpret them as device coordinates.

## Options Reference (`SkyClockOptions`)

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `storagePrefix` | `string \| null` | `'skyclock'` | `localStorage` key prefix. Pass `null` to disable persistence. |
| `storageKey` | `string` | `undefined` | Override only the theme storage key (useful when migrating existing apps). |
| `storageKeys` | `Partial<StorageKeyMap>` | `undefined` | Override individual `localStorage` keys (`theme`, `daylight`, `tab`, `clockFormat`, `location`, `worldClocks`). |
| `defaultMode` | `'system' \| 'light' \| 'dark' \| 'dynamic' \| 'auto'` | `'system'` (or `'auto'` with `follow`) | Initial mode when no preference is saved. |
| `manageDocument` | `boolean` | `true` | Automatically update `data-theme`, `data-theme-pref`, and `.dark` on `themeTarget`. |
| `themeTarget` | `HTMLElement` | `document.documentElement` | Target element for theme attribute/class updates. |
| `themeAttribute` | `string \| null` | `'theme'` | `data-*` attribute set on `themeTarget`. Pass `null` to skip. |
| `darkClass` | `string \| null` | `'dark'` | Class toggled on `themeTarget` when dark. Pass `null` to skip. |
| `variant` | `'default' \| 'glass'` | `'default'` | Adaptive light/dark surface or translucent glass preset. |
| `tint` | `'auto' \| 'clear' \| 'frost' \| 'obsidian' \| 'emerald' \| 'ocean' \| 'amethyst' \| 'amber' \| 'rose'` | `'auto'` (when glass) | Built-in palette for `variant="glass"`. `auto` adapts between light frost and dark obsidian; `clear` is high-transparency adaptive glass. |
| `className` | `string` | `undefined` | Space-separated CSS class(es) forwarded to the trigger root and portaled popover/tooltip/toast surfaces. |
| `align` | `'auto' \| 'left' \| 'right'` | `'auto'` | Popover horizontal alignment relative to the trigger button. |
| `allowGeolocation` | `boolean` | `true` | Show the optional "Use my location" geolocation control. |
| `worldClock` | `boolean` | `true` | Show the World Clock tab and pinned hover clocks. |
| `worldMap` | `boolean` | `true` | Render the lazy-loaded Natural Earth day/night SVG map. |
| `calendar` | `boolean` | `false` | Enable the month and week daylight preview calendar tab. |
| `secondaryCalendar` | string or false | unset | Initial secondary calendar identifier. |
| `calendarFeeds` | boolean | false | Enable ICS files and public HTTPS subscriptions. |
| `planner` | `boolean` | `false` | Enable local events and reminders (also enables `calendar`). |
| `plannerKey` | `string` | `undefined` | Custom `localStorage` key for planner events (`storagePrefix: null` still disables storage). |
| `weather` | `WeatherSource \| false` | `false` | Optional weather tab and sky effects: `'open-meteo'`, custom `WeatherProvider`, or offline host-supplied `WeatherForecast`. |
| `defaultClockFormat` | `'12' \| '24'` | `'12'` | Default time format when none is saved. |
| `defaultCities` | `Array<string \| CityEntry>` | London, New York, Tokyo | Cities shown on first visit. |
| `extraCities` | `CityEntry[]` | `[]` | Additional custom cities merged into the searchable catalog. |
| `location` | `{ name, lat, lng, tz? } \| null` | `null` | Fixed coordinates disable the picker. Pass an IANA time zone in `tz` for a remote location. |
| `locale` | `SkyClockLocaleCode \| string` | Auto (`document.documentElement.lang` / `navigator.language`) | Active BCP 47 locale. Import `skyclock/locales` or `skyclock/locales/<code>` for non-English packs. |
| `dir` | `'ltr' \| 'rtl' \| 'auto'` | Pack default (`'rtl'` for `ur`/`ar`) | Override text direction on trigger and portaled surfaces. |
| `messages` | `Partial<SkyClockMessages>` | `undefined` | Partial copy overrides merged on top of the active locale pack. |
| `follow` | `FollowModeOption \| null` | `null` | Adds a 5th theme card that follows an external light/dark resolver. |
| `portalTarget` | `HTMLElement` | `document.body` | Container element for the fixed popover and hover tooltip. |
| `onThemeChange` | `({ mode, resolved }) => void` | `undefined` | Callback fired whenever theme mode or resolved theme changes. |
| `onClockFormatChange` | `(format: '12' \| '24') => void` | `undefined` | Callback fired whenever the user toggles between `12h` and `24h` clock formats (also emits `skyclock:format`). Controller and `<sky-clock>` expose `getClockFormat()` and `setClockFormat()`. |
| `onNotice` | `(message: string) => void` | Built-in toast | Custom handler for status messages (sunrise/sunset switch, limits). |

### `<sky-clock>` HTML Attributes

`variant`, `tint`, `surface-class`, `mode`, `locale`, `dir`, `storage-prefix` (`"none"` disables storage), `storage-key`, `align`, `clock-format`, `manage-document`, `allow-geolocation`, `world-clock`, `world-map`, `calendar`, `planner`, `planner-key`, `weather` (`"open-meteo"`), `default-cities` (comma-separated city IDs).

---

## Styling & CSS Custom Properties

Override any `--sc-*` token on `:root`, `.sc-root` / `.sc-popover` / `.sc-hover`, or pass a custom `className` (`surface-class` on `<sky-clock>`) so overrides follow the popover and hover card into `document.body`:

```css
.my-theme {
  --sc-primary: #10b981;
  --sc-primary-text: #059669;
  --sc-radius: 18px;
  --sc-z-popover: 10010;
}
```

When `variant="glass"` is active, you can also customize `--sc-glass-blur`, `--sc-glass-sat`, `--sc-glass-bg-1`, `--sc-glass-bg-2`, `--sc-glass-glow-1`, `--sc-glass-glow-2`, `--sc-glass-arrow`, `--sc-glass-border`, `--sc-glass-rim-tl`, `--sc-glass-rim-br`, `--sc-glass-btn-1`, `--sc-glass-btn-2`, and `--sc-glass-sheen`. Glass surfaces automatically fall back to solid, high-contrast colors under `prefers-reduced-transparency: reduce` and `prefers-contrast: more`.

---

## Credits & License

- **SkyClock:** MIT License, Copyright (c) 2026 Ali Jamal. See [LICENSE](./LICENSE).
- **SunCalc:** BSD-2-Clause, Copyright (c) Vladimir Agafonkin.
- **d3-geo, d3-array, topojson-client, world-atlas:** ISC, Copyright (c) Mike Bostock (Natural Earth 1:110m public-domain vector data).

Full third-party license texts are included in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
