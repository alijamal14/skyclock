# Graph Report - skyclock  (2026-12-29)

## Corpus Check
- 68 files · ~64,329 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 3)

## Summary
- 714 nodes · 1817 edges · 36 communities (28 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 23 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3beb9ad7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- astronomy.ts
- mountSkyClock
- vite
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
- calendar.ts
- @playwright/test
- weather.ts
- exports
- author
- vitest
- repository
- main.ts
- createSchedule
- i18n/index.ts
- features
- cities.ts
- language-picker.ts
- enhanceLanguage
- setSiteLanguage
- syncPlaygroundUI
- buildSkySceneSvg
- @types/d3-geo@^3.1.0
- @types/geojson@^7946.0.16
- @types/node@^26.6.12
- @types/topojson-specification@^1.0.5

## God Nodes (most connected - your core abstractions)
1. `mountSkyClock()` - 101 edges
2. `createCalendar()` - 38 edges
3. `escHtml()` - 34 edges
4. `openPopover()` - 31 edges
5. `iconSvg()` - 26 edges
6. `solarDay()` - 25 edges
7. `SkyClockElement` - 21 edges
8. `paintSkySceneSvg()` - 21 edges
9. `buildPopoverHtml()` - 21 edges
10. `fmtMsg()` - 19 edges

## Surprising Connections (you probably didn't know these)
- `paintHero()` --calls--> `paintSkySceneSvg()`  [EXTRACTED]
  demo/main.ts → src/scene.ts
- `localizeFollow()` --calls--> `mountSkyClock()`  [EXTRACTED]
  demo/main.ts → src/skyclock.ts
- `enhanceLanguage()` --calls--> `getLocalePack()`  [EXTRACTED]
  demo/language-picker.ts → src/i18n/index.ts
- `filter()` --calls--> `getLocalePack()`  [EXTRACTED]
  demo/language-picker.ts → src/i18n/index.ts
- `setSiteLanguage()` --calls--> `getLocalePack()`  [EXTRACTED]
  demo/main.ts → src/i18n/index.ts

## Import Cycles
- None detected.

## Communities (36 total, 8 thin omitted)

### Community 0 - "astronomy.ts"
Cohesion: 0.11
Nodes (26): boundary(), clamp01(), COMPASS_DIRS, COMPASS_KEYS, days, getCompassDirection(), getCompassKey(), getDayPart() (+18 more)

### Community 1 - "mountSkyClock"
Cohesion: 0.06
Nodes (91): buildMoonLitPath(), getPolarDayState(), getSkyPalette(), getSubSolarAndLunarPoints(), getSunAltitudeDeg(), getSunPhaseCategory(), solarDay(), altitude() (+83 more)

### Community 2 - "vite"
Cohesion: 0.18
Nodes (5): vite@^6.2.5, vite-plugin-dts@^4.5.3, vite, vite-plugin-dts, directory

### Community 3 - "pages.yml"
Cohesion: 0.07
Nodes (30): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+22 more)

### Community 4 - "src/index.ts"
Cohesion: 0.07
Nodes (42): PlaygroundState, resolveDynamicTheme(), SolarDay, zoneOptions(), getLocalTimeZone(), defineSkyClock(), parseBoolAttr(), SkyClockElement (+34 more)

### Community 5 - "release.yml"
Cohesion: 0.07
Nodes (30): NODE_AUTH_TOKEN, jobs, publish, publish-github-packages, name, on, push, contents (+22 more)

### Community 6 - "compilerOptions"
Cohesion: 0.10
Nodes (20): compilerOptions, declaration, declarationMap, esModuleInterop, exactOptionalPropertyTypes, isolatedModules, lib, module (+12 more)

### Community 7 - "package.json"
Cohesion: 0.11
Nodes (18): bugs, url, description, engines, node, files, homepage, jsdelivr (+10 more)

### Community 8 - "devDependencies"
Cohesion: 0.11
Nodes (19): devDependencies, d3-geo@^3.1.1, happy-dom@^17.4.4, publint@^0.3.12, suncalc@^1.9.0, topojson-client@^3.1.0, @types/suncalc@^1.9.0, @types/topojson-client@^3.1.5 (+11 more)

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

### Community 13 - "calendar.ts"
Cohesion: 0.10
Nodes (50): getMoonIllumination(), calendarLabel(), calendarCopy(), copy, fields, createCalendar(), bindControls(), bindDays() (+42 more)

### Community 14 - "@playwright/test"
Cohesion: 0.29
Nodes (3): @playwright/test@^1.51.1, @playwright/test, light()

### Community 16 - "weather.ts"
Cohesion: 0.08
Nodes (35): CalendarOptions, Context, SkyLocation, civilDate(), createWeather(), draw(), load(), locationKey() (+27 more)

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
Cohesion: 0.06
Nodes (32): ACCENT_TOKENS, AccentKey, BackdropKey, cardSwatches, CodeFormat, DEFAULT_PG_STATE, demoGlass, extraOptions (+24 more)

### Community 22 - "createSchedule"
Cohesion: 0.38
Nodes (9): createSchedule(), check(), deliver(), read(), schedule(), syncState(), write(), dueAt() (+1 more)

### Community 23 - "i18n/index.ts"
Cohesion: 0.13
Nodes (25): CompassKey, DayPartKey, MoonPhaseKey, EN_LOCALE, EN_MESSAGES, getRegisteredLocales(), listeners, LOCALE_REGISTRY (+17 more)

### Community 24 - "features"
Cohesion: 0.36
Nodes (7): features(), close(), copy(), loadCalendar(), loadWeather(), names(), show()

### Community 25 - "cities.ts"
Cohesion: 0.16
Nodes (22): CURATED_CITIES, DEFAULT_CITY_IDS, formatClockParts(), formatShortTime(), FORMATTER_CACHE, getFormatter(), getSupportedTimeZones(), getTimeZoneInfo() (+14 more)

### Community 27 - "language-picker.ts"
Cohesion: 0.39
Nodes (6): browserLanguage(), highlight(), languages, normalize(), siteCopy, getLocalePack()

### Community 28 - "enhanceLanguage"
Cohesion: 0.46
Nodes (8): enhanceLanguage(), activate(), choose(), close(), filter(), open(), position(), syncMode()

### Community 29 - "setSiteLanguage"
Cohesion: 0.25
Nodes (7): localizeFollow(), paintHero(), setSiteLanguage(), syncSiteLanguage, updateStatus(), getSkySnapshot(), getSunTimes()

### Community 30 - "syncPlaygroundUI"
Cohesion: 0.50
Nodes (4): buildSnippet(), setPressedGroup(), syncPlaygroundUI(), syncWidgetLanguage

## Knowledge Gaps
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `mountSkyClock()` connect `mountSkyClock` to `astronomy.ts`, `src/index.ts`, `calendar.ts`, `main.ts`, `i18n/index.ts`, `features`, `cities.ts`, `setSiteLanguage`, `buildSkySceneSvg`?**
  _High betweenness centrality (0.122) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `mountSkyClock()` (e.g. with `getLocation()` and `showHover()`) actually correct?**
  _`mountSkyClock()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `astronomy.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11182795698924732 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `vitest` to `mountSkyClock`, `src/index.ts`, `package.json`, `calendar.ts`, `weather.ts`, `i18n/index.ts`, `cities.ts`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `createCalendar()` (e.g. with `close()` and `refresh()`) actually correct?**
  _`createCalendar()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `mountSkyClock` be split into smaller, more focused modules?**
  _Cohesion score 0.06303092082908597 - nodes in this community are weakly interconnected._
- **Why does `suncalc` connect `devDependencies` to `astronomy.ts`, `package.json`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._