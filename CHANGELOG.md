# Changelog

All notable changes to `skyclock` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-27

### Added
- Initial open-source release of **SkyClock** (`skyclock`).
- Framework-agnostic `mountSkyClock(target, options)` API and `<sky-clock>` Web Component (`skyclock/element`), plus self-contained browser CDN bundle (`dist/skyclock.global.js`).
- Animated SVG astronomical sky scene with real sun/moon positions, lunar illumination phase, 6-stop twilight palette, 24-hour interactive scrubber, and smooth arc sweep.
- Theme engine supporting `System`, `Light`, `Dark`, `Dynamic` (sunrise-to-sunset), optional custom `follow` mode, View Transitions API, Tailwind `.dark` + `data-theme` syncing, and `applyStoredTheme()` FOUC bootstrap helper.
- Lazy-loaded Natural Earth SVG day/night world map with exact solar terminator, twilight bands, night-side city lights, sub-solar/lunar markers, ±12h meeting-planner time shift slider, rolling odometer clocks, and searchable global city/IANA timezone catalog.
- Adaptive Light/Dark and Liquid Glass (`variant="glass"`) visual presets with scoped `--sc-*` CSS custom properties.
- Multi-instance isolation, smart viewport-aware popover/tooltip positioning, full ARIA keyboard accessibility, and `prefers-reduced-motion` support.
