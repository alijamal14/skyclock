# SkyClock

**A zero-dependency astronomical sky theme switcher (`System` · `Light` · `Dark` · `Dynamic` sunrise-to-sunset) and interactive day/night world clock widget — available as a Vanilla JS library and `<sky-clock>` Web Component.**

[![CI](https://github.com/alijamal14/skyclock/actions/workflows/ci.yml/badge.svg)](https://github.com/alijamal14/skyclock/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/skyclock.svg)](https://www.npmjs.com/package/skyclock)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

[**Live Interactive Playground →**](https://alijamal14.github.io/skyclock/)

| Sky & Theme (Light) | Sky & Theme (Dark) | Day / Night World Map | Liquid Glass Variant |
| :---: | :---: | :---: | :---: |
| ![Sky Light](docs/screenshots/sky-light.png) | ![Sky Dark](docs/screenshots/sky-dark.png) | ![World Map](docs/screenshots/world-map.png) | ![Liquid Glass](docs/screenshots/sky-glass.png) |

---

## Features

- **Live Astronomical Sky Scene:** Real-time sun & moon altitude/azimuth, lunar phase & illumination tilt, 6-stop twilight sky palette, twinkling stars, drifting clouds, and glowing village windows at dusk — rendered in crisp inline SVG.
- **Interactive 24-Hour Scrubber:** Drag across the day to preview sunrise, golden hour, solar noon, dusk, and night, with a smooth arc-sweep return to the current time.
- **4 + 1 Theme Modes:** `System` (OS preference), `Light`, `Dark`, `Dynamic` (switches automatically at local sunrise and sunset), plus an optional custom `follow` mode (e.g., follow workspace/org/server default). Uses the **View Transitions API** when supported and syncs both `data-theme="dark|light"` and Tailwind's `.dark` class.
- **Day / Night World Clock & Natural Earth Map:** Lazy-loaded SVG world map with exact solar terminator, civil/nautical/astronomical twilight bands, sub-solar & sub-lunar markers, night-side city lights, hover-linked pins, ±12-hour meeting-planner time shift slider, rolling odometer digits, and search across 85+ curated cities + every IANA time zone.
- **Rich Hover Tooltip Card:** Hovering or keyboard-focusing the header button reveals a translucent card with full date, live seconds, pinned world clocks (up to 6), and countdown to next sunrise or sunset.
- **Liquid Glass Preset:** Built-in `variant="glass"` translucent theme for dark dashboards, floating docks, TV boards, and kiosks.
- **100% Client-Side & Privacy-First:** Zero runtime dependencies, zero backend, zero API keys, zero network requests. Optional geolocation rounds to ~10 km and never leaves `localStorage`.
- **Accessible by Design:** Full ARIA `tablist`/`tabpanel`, `radiogroup`, `combobox`/`listbox`, `tooltip`, keyboard navigation, smart viewport-aware positioning, and `prefers-reduced-motion` support.

---

## Installation

```bash
npm install skyclock
```

Or drop it straight into any HTML page via CDN (no bundler required):

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/skyclock/dist/skyclock.css" />
<script src="https://cdn.jsdelivr.net/npm/skyclock/dist/skyclock.global.js"></script>

<sky-clock></sky-clock>
```

---

## Quick Start

### 1. Web Component (`<sky-clock>`)

Works in plain HTML, Astro, ASP.NET Razor, React 19, Vue, Svelte, HTMX, and any web framework:

```ts
import 'skyclock/style.css';
import 'skyclock/element';
```

```html
<!-- Adaptive Light / Dark widget -->
<sky-clock></sky-clock>

<!-- Liquid Glass variant -->
<sky-clock variant="glass" align="right"></sky-clock>

<!-- Sky & Theme only (disables World Clock tab) -->
<sky-clock world-clock="false"></sky-clock>
```

Listen for theme changes using standard DOM events:

```js
document.querySelector('sky-clock').addEventListener('skyclock:theme', (e) => {
  console.log('Theme changed:', e.detail); // { mode: 'dynamic', resolved: 'dark' }
});
```

### 2. Vanilla JS / TypeScript API (`mountSkyClock`)

```ts
import { mountSkyClock, applyStoredTheme } from 'skyclock';
import 'skyclock/style.css';

// Optional: prevent light/dark flash on initial load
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

### 3. Custom "Follow" Mode (Optional 5th Theme Card)

For apps, workspaces, or kiosk displays that have an admin/server default theme while still allowing local overrides:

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

## Options Reference (`SkyClockOptions`)

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `storagePrefix` | `string \| null` | `'skyclock'` | `localStorage` key prefix. Pass `null` to disable persistence. |
| `storageKey` | `string` | `undefined` | Override only the theme storage key (handy for migrating existing apps). |
| `defaultMode` | `'system' \| 'light' \| 'dark' \| 'dynamic' \| 'auto'` | `'system'` (or `'auto'` with `follow`) | Initial mode when no preference is saved. |
| `manageDocument` | `boolean` | `true` | Automatically update `data-theme`, `data-theme-pref`, and `.dark` on `themeTarget`. |
| `themeTarget` | `HTMLElement` | `document.documentElement` | Target element for theme attribute/class updates. |
| `themeAttribute` | `string \| null` | `'theme'` | `data-*` attribute set on `themeTarget`. Pass `null` to skip. |
| `darkClass` | `string \| null` | `'dark'` | Class toggled on `themeTarget` when dark. Pass `null` to skip. |
| `variant` | `'default' \| 'glass'` | `'default'` | Adaptive light/dark surface or dark translucent Liquid Glass preset. |
| `align` | `'auto' \| 'left' \| 'right'` | `'auto'` | Popover horizontal alignment relative to trigger button. |
| `allowGeolocation` | `boolean` | `true` | Show the optional "Use my location" geolocation refinement control. |
| `worldClock` | `boolean` | `true` | Show the World Clock tab and pinned hover clocks. |
| `worldMap` | `boolean` | `true` | Render the lazy-loaded Natural Earth day/night SVG world map. |
| `defaultClockFormat` | `'12' \| '24'` | `'12'` | Default time format when none is saved. |
| `defaultCities` | `Array<string \| CityEntry>` | London, New York, Tokyo | Cities shown on first visit. |
| `extraCities` | `CityEntry[]` | `[]` | Additional custom cities merged into the searchable catalog. |
| `location` | `{ name, lat, lng } \| null` | `null` | Fixed coordinates override (disables timezone/geolocation inference). |
| `follow` | `FollowModeOption \| null` | `null` | Adds a 5th theme card that follows an external light/dark resolver. |
| `portalTarget` | `HTMLElement` | `document.body` | Container element for the fixed popover and hover tooltip. |
| `onThemeChange` | `({ mode, resolved }) => void` | `undefined` | Callback fired whenever theme mode or resolved theme changes. |
| `onNotice` | `(message: string) => void` | Built-in toast | Custom handler for status messages (sunrise/sunset switch, limits). |

### `<sky-clock>` HTML Attributes

`variant`, `mode`, `storage-prefix` (`"none"` disables storage), `storage-key`, `align`, `clock-format`, `manage-document`, `allow-geolocation`, `world-clock`, `world-map`, `default-cities` (comma-separated city IDs).

---

## Styling & CSS Custom Properties

Override any `--sc-*` token on `:root` or `.sc-root` / `.sc-popover` / `.sc-hover`:

```css
:root {
  --sc-primary: #10b981;
  --sc-primary-text: #059669;
  --sc-radius: 18px;
  --sc-z-popover: 10010;
}
```

---

## Credits & License

- **SkyClock:** MIT License © 2026 Ali Jamal — see [LICENSE](./LICENSE).
- **SunCalc:** BSD-2-Clause © Vladimir Agafonkin.
- **d3-geo, d3-array, topojson-client, world-atlas:** ISC © Mike Bostock (Natural Earth 1:110m public-domain vector data).

Full third-party license texts are included in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
