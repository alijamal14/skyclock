# Graph Report - skyclock  (2026-12-31)

## Corpus Check
- 73 files · ~78,053 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 3)

## Summary
- 758 nodes · 1945 edges · 33 communities (23 shown, 10 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e0c6191d`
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
- cities.ts
- weather.ts
- exports
- author
- StorageAdapter
- repository
- main.ts
- createSchedule
- i18n/index.ts
- features
- suncalc
- topojson-client
- @types/d3-geo@^3.1.0
- @types/geojson@^7946.0.16
- @types/topojson-specification@^1.0.5
- typescript@^5.8.2
- world-atlas

## God Nodes (most connected - your core abstractions)
1. `mountSkyClock()` - 101 edges
2. `createCalendar()` - 42 edges
3. `escHtml()` - 37 edges
4. `openPopover()` - 31 edges
5. `iconSvg()` - 28 edges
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
- `languages` --calls--> `getLocalePack()`  [EXTRACTED]
  demo/language-picker.ts → src/i18n/index.ts
- `paintHero()` --calls--> `getSkySnapshot()`  [EXTRACTED]
  demo/main.ts → src/astronomy.ts
- `group()` --calls--> `escHtml()`  [EXTRACTED]
  src/calendar.ts → src/icons.ts

## Import Cycles
- None detected.

## Communities (33 total, 10 thin omitted)

### Community 0 - "astronomy.ts"
Cohesion: 0.11
Nodes (34): boundary(), buildMoonLitPath(), clamp01(), COMPASS_DIRS, COMPASS_KEYS, days, getCompassDirection(), getCompassKey() (+26 more)

### Community 1 - "mountSkyClock"
Cohesion: 0.08
Nodes (80): getPolarDayState(), getSunPhaseCategory(), solarDay(), altitude(), light(), getRelativeZone(), getTimeZoneInfo(), isoDay() (+72 more)

### Community 2 - "vite"
Cohesion: 0.14
Nodes (7): @playwright/test@^1.51.1, vite@^6.2.5, vite-plugin-dts@^4.5.3, @playwright/test, vite, vite-plugin-dts, directory

### Community 3 - "pages.yml"
Cohesion: 0.07
Nodes (30): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+22 more)

### Community 4 - "src/index.ts"
Cohesion: 0.06
Nodes (47): paintHero(), PlaygroundState, resolveDynamicTheme(), CalendarOptions, zoneOptions(), getLocalTimeZone(), inferLocationFromTimeZone(), defineSkyClock() (+39 more)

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
Cohesion: 0.10
Nodes (19): devDependencies, d3-geo@^3.1.1, happy-dom@^17.4.4, ical.js@^2.2.1, publint@^0.3.12, tom-select@^2.7.0, @types/node@^26.6.12, @types/suncalc@^1.9.0 (+11 more)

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
Cohesion: 0.07
Nodes (67): calendarLabel(), calendarCopy(), copy, fields, createCalendar(), bindControls(), bindDays(), turn() (+59 more)

### Community 14 - "cities.ts"
Cohesion: 0.11
Nodes (26): getMoonIllumination(), getSubSolarAndLunarPoints(), wrapLongitude(), DEFAULT_CITY_IDS, formatClockParts(), formatShortTime(), FORMATTER_CACHE, getFormatter() (+18 more)

### Community 16 - "weather.ts"
Cohesion: 0.07
Nodes (41): bindHours(), go(), tick(), index(), resize(), stop(), sync(), civilDate() (+33 more)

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
Nodes (54): browserLanguage(), enhanceLanguage(), activate(), choose(), close(), filter(), open(), position() (+46 more)

### Community 22 - "createSchedule"
Cohesion: 0.44
Nodes (8): createSchedule(), check(), deliver(), read(), schedule(), syncState(), write(), dueAt()

### Community 23 - "i18n/index.ts"
Cohesion: 0.12
Nodes (27): CompassKey, DayPartKey, MoonPhaseKey, EN_LOCALE, EN_MESSAGES, detectEnvironmentLocale(), getRegisteredLocales(), listeners (+19 more)

### Community 24 - "features"
Cohesion: 0.36
Nodes (7): features(), close(), copy(), loadCalendar(), loadWeather(), names(), show()

## Knowledge Gaps
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `mountSkyClock()` connect `mountSkyClock` to `astronomy.ts`, `src/index.ts`, `calendar.ts`, `cities.ts`, `main.ts`, `i18n/index.ts`, `features`?**
  _High betweenness centrality (0.115) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `mountSkyClock()` (e.g. with `getLocation()` and `showHover()`) actually correct?**
  _`mountSkyClock()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `astronomy.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10897435897435898 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `devDependencies` to `astronomy.ts`, `src/index.ts`, `package.json`, `calendar.ts`, `cities.ts`, `weather.ts`, `i18n/index.ts`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `createCalendar()` (e.g. with `close()` and `refresh()`) actually correct?**
  _`createCalendar()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `mountSkyClock` be split into smaller, more focused modules?**
  _Cohesion score 0.07690509583917718 - nodes in this community are weakly interconnected._
- **Why does `escHtml()` connect `mountSkyClock` to `src/index.ts`, `calendar.ts`, `cities.ts`, `weather.ts`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._