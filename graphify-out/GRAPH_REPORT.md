# Graph Report - skyclock  (2026-12-29)

## Corpus Check
- 51 files · ~48,721 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 3)

## Summary
- 548 nodes · 1326 edges · 28 communities (20 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b5d9e43e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- astronomy.ts
- mountSkyClock
- cities.ts
- pages.yml
- src/index.ts
- release.yml
- compilerOptions
- package.json
- devDependencies
- steps
- body
- body
- scripts
- StorageAdapter
- vite
- SkyClockElement
- exports
- author
- vitest
- repository
- main.ts
- suncalc
- i18n/index.ts
- topojson-client
- @types/geojson@^7946.0.16
- @types/topojson-client@^3.1.5
- @types/topojson-specification@^1.0.5

## God Nodes (most connected - your core abstractions)
1. `mountSkyClock()` - 96 edges
2. `openPopover()` - 28 edges
3. `escHtml()` - 24 edges
4. `buildPopoverHtml()` - 22 edges
5. `solarDay()` - 21 edges
6. `SkyClockElement` - 20 edges
7. `paintSkySceneSvg()` - 20 edges
8. `fmtMsg()` - 19 edges
9. `compilerOptions` - 19 edges
10. `iconSvg()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `paintHero()` --calls--> `getSkySnapshot()`  [EXTRACTED]
  demo/main.ts → src/astronomy.ts
- `paintHero()` --calls--> `getLocalTimeZone()`  [EXTRACTED]
  demo/main.ts → src/cities.ts
- `paintHero()` --calls--> `inferLocationFromTimeZone()`  [EXTRACTED]
  demo/main.ts → src/cities.ts
- `paintHero()` --calls--> `paintSkySceneSvg()`  [EXTRACTED]
  demo/main.ts → src/scene.ts
- `localizeFollow()` --calls--> `mountSkyClock()`  [EXTRACTED]
  demo/main.ts → src/skyclock.ts

## Import Cycles
- None detected.

## Communities (28 total, 8 thin omitted)

### Community 0 - "astronomy.ts"
Cohesion: 0.11
Nodes (33): boundary(), buildMoonLitPath(), clamp01(), COMPASS_DIRS, COMPASS_KEYS, days, getCompassDirection(), getCompassKey() (+25 more)

### Community 1 - "mountSkyClock"
Cohesion: 0.08
Nodes (75): getPolarDayState(), getSunPhaseCategory(), solarDay(), altitude(), light(), getRelativeZone(), getZoneOffsetMinutes(), isoDay() (+67 more)

### Community 2 - "cities.ts"
Cohesion: 0.10
Nodes (30): getMoonIllumination(), getSubSolarAndLunarPoints(), wrapLongitude(), CURATED_CITIES, DEFAULT_CITY_IDS, formatClockParts(), formatShortTime(), FORMATTER_CACHE (+22 more)

### Community 3 - "pages.yml"
Cohesion: 0.07
Nodes (30): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+22 more)

### Community 4 - "src/index.ts"
Cohesion: 0.11
Nodes (42): PlaygroundState, resolveDynamicTheme(), SolarDay, getLocalTimeZone(), defineSkyClock(), getLocalePack(), getRegisteredLocales(), normalizeBaseLocale() (+34 more)

### Community 5 - "release.yml"
Cohesion: 0.11
Nodes (17): jobs, publish, name, on, push, permissions, contents, id-token (+9 more)

### Community 6 - "compilerOptions"
Cohesion: 0.10
Nodes (20): compilerOptions, declaration, declarationMap, esModuleInterop, exactOptionalPropertyTypes, isolatedModules, lib, module (+12 more)

### Community 7 - "package.json"
Cohesion: 0.11
Nodes (18): bugs, url, description, engines, node, files, homepage, jsdelivr (+10 more)

### Community 8 - "devDependencies"
Cohesion: 0.12
Nodes (17): devDependencies, d3-geo@^3.1.1, happy-dom@^17.4.4, publint@^0.3.12, @types/d3-geo@^3.1.0, @types/node@^26.6.12, @types/suncalc@^1.9.0, typescript@^5.8.2 (+9 more)

### Community 9 - "steps"
Cohesion: 0.13
Nodes (14): jobs, verify, name, on, pull_request, push, branches, run (+6 more)

### Community 10 - "body"
Cohesion: 0.15
Nodes (12): description, label, placeholder, body, attributes, id, type, validations (+4 more)

### Community 11 - "body"
Cohesion: 0.17
Nodes (11): description, label, body, attributes, id, type, validations, description (+3 more)

### Community 12 - "scripts"
Cohesion: 0.13
Nodes (15): scripts, build, build:cdn, build:demo, build:lib, dev, docs:screenshots, graph:update (+7 more)

### Community 14 - "vite"
Cohesion: 0.14
Nodes (8): @playwright/test@^1.51.1, vite@^6.2.5, vite-plugin-dts@^4.5.3, @playwright/test, vite, vite-plugin-dts, ALL_LOCALES, directory

### Community 16 - "SkyClockElement"
Cohesion: 0.12
Nodes (3): parseBoolAttr(), SkyClockElement, SkyClockController

### Community 17 - "exports"
Cohesion: 0.25
Nodes (8): import, types, exports, ./element, ./locales, ./style.css, import, types

### Community 18 - "author"
Cohesion: 0.50
Nodes (4): author, email, name, url

### Community 20 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 21 - "main.ts"
Cohesion: 0.05
Nodes (41): siteCopy, ACCENT_TOKENS, AccentKey, BackdropKey, buildSnippet(), cardSwatches, CodeFormat, DEFAULT_PG_STATE (+33 more)

### Community 23 - "i18n/index.ts"
Cohesion: 0.14
Nodes (25): CompassKey, DayPartKey, MoonPhaseKey, EN_LOCALE, EN_MESSAGES, detectEnvironmentLocale(), listeners, LOCALE_REGISTRY (+17 more)

## Knowledge Gaps
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `mountSkyClock()` connect `mountSkyClock` to `astronomy.ts`, `cities.ts`, `src/index.ts`, `SkyClockElement`, `main.ts`, `i18n/index.ts`?**
  _High betweenness centrality (0.133) - this node is a cross-community bridge._
- **Should `astronomy.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1106612685560054 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `vitest` to `astronomy.ts`, `cities.ts`, `src/index.ts`, `package.json`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Should `mountSkyClock` be split into smaller, more focused modules?**
  _Cohesion score 0.08319327731092437 - nodes in this community are weakly interconnected._
- **Why does `suncalc` connect `suncalc` to `astronomy.ts`, `package.json`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `cities.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10241820768136557 - nodes in this community are weakly interconnected._
- **Should `pages.yml` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._