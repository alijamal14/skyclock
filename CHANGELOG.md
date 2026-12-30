# Changelog

All notable changes to `skyclock` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

- Add direct month and year selection, weekly navigation, focused wheel and touch input, secondary calendars, Tom Select zones, inline time selection and notification switches.
- Add optional ICS import and public calendar subscriptions, selected-day weather, UV and precipitation, and accessible forecast paging.
- Fix translucent World results overlapping saved clocks. Restore sky fact icons and animate disclosure with reduced-motion support.

## [1.2.0] - 2026-12-31

### Added
- Opt-in monthly daylight calendar (`calendar`) and personal planner (`planner`, `plannerKey`) with DST repeated/skipped hour handling, local event persistence with in-memory fallback, missed/upcoming reminder surfacing, cross-tab sync, and optional browser notifications.
- Opt-in weather forecasts (`weather`: `'open-meteo'`, custom `WeatherProvider`, or host-supplied `WeatherForecast`) with explicit per-city/provider consent, C/F toggle, hourly strip, 7-day outlook, and illustrated sky weather layers.
- Searchable sky location picker, automatic reset and an optional IANA time zone for fixed locations.
- Localized public demo and city search across 12 languages, searchable desktop language picker (native select on narrow/touch screens), independent widget language selection, standalone language scripts and controller locale updates.
- Reproducible documentation screenshots (including `calendar.png` and `weather.png`), Node SSR smoke test (`tools/check-ssr.mjs` via `lint:pkg`), local verification and graph update commands.
- Dual-publishing of scoped `@alijamal14/skyclock` to GitHub Packages in `.github/workflows/release.yml` alongside unscoped `skyclock` on npmjs.com.

### Changed
- The illustrated village, daylight path and compact theme cards replace the previous panel. Sky details collapse on small screens.
- The sky follows the selected city. The clock and Here row stay on device time. The meeting planner shifts all world views together.
- Popover opening/closing animations anchor to the trigger button and handle rapid reversals smoothly.

### Fixed
- Group simultaneous reminders, label event times across zones and distinguish repeated hours in the agenda.
- Keep compact tabs readable on narrow screens and show actual city dates in calendar previews.
- Glass theme text contrast (meeting WCAG 4.5:1 across all 9 tints), reduced-motion compliance, reduced idle timer work when seconds are hidden, and Node SSR-safe imports without DOM globals.
- Polar transitions, daylight saving previews, long summer arcs, distant-city countdowns and hidden daylight events.
- Keyboard focus wrapping, spoken time format, narrow phone labels, map legend collisions and invalid page locale handling.
- Explicit storage opt-out now takes precedence over key overrides. Switching languages retains the active theme and clock format.

## [1.1.0] - 2026-12-28

### Added
- Landscape depth gradients across distant, mid, and foreground hills, atmospheric horizon haze, soft ground shadow ellipses under cottages and trees, 3 distinct organic cloud shapes with subtle lower shading, and softer layered elevation shadows.
- `storageKeys` option (`Partial<StorageKeyMap>`) on `mountSkyClock()` and `applyStoredTheme()` for overriding individual `localStorage` keys (`theme`, `daylight`, `tab`, `clockFormat`, `location`, `worldClocks`) during migrations.
- `onClockFormatChange` callback, `skyclock:format` DOM event, and `getClockFormat()` / `setClockFormat(format)` methods on both the controller and `<sky-clock>` Web Component.

## [1.0.0] - 2026-12-27

### Added
- Initial open-source release of **SkyClock** (`skyclock`).
- Framework-agnostic `mountSkyClock(target, options)` API and `<sky-clock>` Web Component (`skyclock/element`), plus self-contained browser CDN bundle (`dist/skyclock.global.js`).
- Animated SVG astronomical sky scene with continuous unit-sphere East-West sun/moon projection (no equatorial jump), polar midnight-sun and polar-night detection/arc handling, lunar illumination phase, 6-stop twilight palette, 24-hour interactive scrubber, and smooth arc sweep.
- Theme engine supporting `System`, `Light`, `Dark`, `Dynamic` (sunrise-to-sunset), optional custom `follow` mode, selected-mode checkmark badge, View Transitions API, Tailwind `.dark` + `data-theme` syncing, and `applyStoredTheme()` FOUC bootstrap helper.
- Lazy-loaded Natural Earth SVG day/night world map with exact solar terminator, twilight bands, night-side city lights, sub-solar/lunar markers, ±12h meeting-planner time shift slider, rolling odometer clocks, and searchable global city/IANA timezone catalog.
- Opt-in 12-language i18n and RTL support (`en` built-in plus `ur`, `ar`, `es`, `fr`, `de`, `pt`, `zh`, `ja`, `hi`, `tr`, `bn` via `skyclock/locales` and `skyclock/locales/*`), with automatic RTL layout for Urdu/Arabic and LTR isolation on digits, maps, and solar paths.
- Adaptive Light/Dark and Liquid Glass (`variant="glass"`) visual presets with 9 built-in palettes (`auto`, `clear`, `frost`, `obsidian`, `emerald`, `ocean`, `amethyst`, `amber`, `rose`), scoped `--sc-*` CSS custom properties, and reduced-transparency / high-contrast fallbacks.
- Multi-instance isolation, smart viewport-aware popover/tooltip positioning, container-query responsive sky labels down to 320px, uncropped short-screen (`1280x650`) sky view, WCAG dialog focus entry/trapping/restore, full ARIA keyboard accessibility, and `prefers-reduced-motion` support.
