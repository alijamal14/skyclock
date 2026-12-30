# SkyClock controls upgrade

## Implementation brief for Gemini or Claude

Implement the following steps in order in the SkyClock repository. Check off each step after its acceptance tests pass. Use the existing widget and design tokens. The optional [interactive study](file:///C:/Users/ali/.codex/visualizations/2026/12/27/01a2b5b5-736c-7d80-b25a-dc1034ab574c/SkyClock-controls.html) and [visual reference](file:///C:/Users/ali/.codex/visualizations/2026/12/27/01a2b5b5-736c-7d80-b25a-dc1034ab574c/controls-grid.png) are local to the original workstation. The instructions below are self-contained.

The study places four components side by side for comparison. Keep the existing Sky, World, Calendar and Weather tabs in production. Use live widget data and translations throughout. Do not copy the prototype's fixed dates, English strings, IDs, sample data or global CSS.

### Compatibility requirements

- Preserve the vanilla JS and Web Component APIs, existing options, defaults, saved cities, planner records, storage keys and events. Keep Calendar, Planner and Weather opt-in and lazy-loaded. Only fetch weather or subscribed feeds after explicit opt-in. Only request notification permission from a direct user action.
- Keep the core free of new runtime dependencies. Lazy-load enhanced controls and calendar parsers only in features that use them. Sections 4C, 5A, 5B, 7A, 7B and 7C are required deliverables. Opt-in describes activation by end users, not implementation priority.
- Support all 12 locales (en, ur, ar, es, fr, de, pt, zh, ja, hi, tr, bn), light and dark themes, solid and glass surfaces, keyboard, touch, reduced motion and multiple widget instances.

## 1. Establish a baseline

- [ ] Review README.md, CONTRIBUTING.md, package.json and the existing tests. Run git status --short and preserve unrelated work. Install dependencies with npm ci if needed.
- [ ] Run npm run typecheck, npm test and npm run test:e2e. Record any existing failures. Use npm run dev for manual checks.
- [ ] Reproduce World search with “sa” in dark glass mode at 375 × 667 and 375 × 360. Capture the open list, selected item and focus after Shift+Tab. Capture the calendar header, sky disclosure, facts and hourly strip at 320px and desktop widths.
- [ ] Add failing regression cases first in tests/e2e/skyclock.spec.ts and tests/e2e/features.spec.ts. Use fixed dates, Karachi time and local forecast fixtures. Avoid live weather requests.

## 2. Fix World search readability first

**Files** — src/skyclock.ts, src/styles/skyclock.css, tests/e2e/skyclock.spec.ts

The existing .sc-wc-sug uses --sc-surface, which is only 8% opaque on dark glass. The menu already sits above the map. Increasing z-index alone cannot fix the bleed-through. Seven results can also extend above the visible popover.

- [ ] In the World panel markup, place the search field above a shared results area. While a query is active, replace the saved-city rows visually with the results list. Keep the map, time-shift control and saved data intact. Restore the prior list and scroll position when search ends.
- [ ] Remove absolute upward positioning from .sc-wc-sug. Use an opaque themed base such as --sc-bg, rounded edges, a distinct selected row and clear secondary text. Align city and country opposite local time and offset. Allow long names to wrap.
- [ ] Bound list height to available panel space. Allow internal vertical scrolling. Keep the field and active result visible when the software keyboard changes the viewport. Show a clear button, localized result count and empty state.
- [ ] In renderWorldSuggestions and wireWorldPanel, keep focus on the combobox. Synchronize aria-expanded, aria-controls, aria-activedescendant and aria-selected. Scroll the active option into view after every render. Support wrapping arrows, Enter, Escape, pointer and touch selection. Prevent double additions and accidental selection during a swipe.
- [ ] Close results when focus leaves the search group, including Shift+Tab. Let the first Escape dismiss search without closing SkyClock. Preserve the existing city limits, ranking, accent matching, pin behavior and time-shift calculations.

**Pass when** “sa” shows readable results with no underlying text. ArrowUp from the first match reveals the last. Enter adds exactly one city. Escape, clearing and Tab restore the saved list. Repeat on short screens, light glass and RTL.

## 3. Establish shared control styling and motion

**Files** — src/styles/skyclock.css, src/styles/calendar.css, src/styles/weather.css, src/icons.ts, src/types.ts

- [ ] Reuse existing theme tokens and SVG helpers. Add any missing chevrons to the typed icon set. Scope styles to SkyClock. Use logical spacing, 10–14px corner radii, consistent field heights and visible rounded focus rings.
- [ ] Define default, hover, pressed, selected, disabled, invalid and focus-visible states. Aim for 40–44px primary touch targets and comfortable spacing between compact controls. Check text contrast of at least 4.5:1 and essential control boundaries of 3:1.
- [ ] Use 150–180ms for menus, 200–220ms for disclosure and about 235ms for forecast paging, with gentle ease-out. Cancel interrupted transitions. Respect reduced motion in both CSS and JavaScript. Preserve native indicators in forced-colors mode.
- [ ] Add localized labels alongside each feature in src/i18n, src/calendar-copy.ts or src/weather-i18n.ts as appropriate. Use existing fallback conventions so custom message packs remain compatible.

**Pass when** keyboard focus remains visible, the host page is unaffected and opening two widgets produces no shared IDs or event handling.

## 4. Add direct month and year navigation

**Files** — src/calendar.ts, src/calendar-time.ts, src/styles/calendar.css, src/calendar-copy.ts, tests/unit/calendar.test.ts, tests/e2e/features.spec.ts

- [ ] In daysHtml, replace the static month heading with a button showing the localized month, year and down chevron. Connect it to the jump panel with aria-expanded and aria-controls. Retain Today and adjacent-month arrows in day view.
- [ ] In bindDays, make the heading toggle between the day grid and a month picker in the same space. Show an editable four-digit year between previous/next year buttons and 12 localized month buttons in three columns. Highlight the selected month only in its selected year.
- [ ] Keep the draft year separate from the selected date. Validate integer years 1000–9999, disable navigation beyond the bounds and show a localized invalid-year message. Enter in the year field moves focus to the month grid. Escape cancels and returns focus to the heading.
- [ ] On month selection, preserve the selected day where possible and clamp to the target month's final day. Use existing UTC civil-date helpers and showDay so the agenda, event markers, astronomical facts, preview and daylight-saving validation refresh together. Preserve the chosen time and zone. Today must follow the selected calendar zone.
- [ ] Support arrow navigation in the month grid, Enter/Space to choose, PageUp/Down for adjacent months in day view and Shift+PageUp/Down for years. Mirror horizontal keys in RTL. Restore focus after DOM redraws and announce the committed month.

**Pass when** November 2026 can jump directly to February 2032. January 31 clamps to February 28 or 29. February 29 survives a leap-year jump and clamps in a common year. Cancel leaves all values unchanged. Test both year boundaries and a zone where today differs from the device date.

### 4A. Add week view and deliberate calendar scrolling

**Reference review, 31 December 2026** — Smooth introduced navigation by week or month in [0.7.0](https://github.com/fursonek/smooth/blob/0b93af734ee2cc3ff02f89d10e24eb874bd22107/CHANGELOG.md). The latest release reviewed was [0.7.1](https://github.com/fursonek/smooth/releases/tag/v0.7.1). See its [wheel handling](https://github.com/fursonek/smooth/blob/0b93af734ee2cc3ff02f89d10e24eb874bd22107/crates/core/src/wheel.rs#L19) and [calendar layout](https://github.com/fursonek/smooth/blob/0b93af734ee2cc3ff02f89d10e24eb874bd22107/crates/shell/src/views/home.rs). The following steps adapt those ideas for a browser widget. The gesture thresholds and focus rules are SkyClock design choices.

- [ ] Keep Month as the default. Add a localized Week/Month switch to the Calendar tab, wrapping to a second row where necessary. Keep the jump heading, Today and arrows. Switching views preserves the selected day, time, zone and event markers. Week view shows seven consecutive dates using the locale's first weekday. Include both months or years in the accessible range when a week crosses a boundary.
- [ ] Route arrows, PageUp/Down, wheel and swipe through one navigation function. Advance by seven civil days in Week and one clamped calendar month in Month. Use addDays, addMonths and showDay. Never add a fixed number of elapsed hours across daylight-saving changes. Retain Shift+PageUp/Down for years. After a direct month jump return to the previously active view.
- [ ] On desktop, activate wheel navigation only over the focused date grid. Show a brief localized hint on focus. Wheel down advances and up goes back. Ignore zoom modifiers, horizontal gestures, inputs, pickers, the agenda and inactive panels. Leave normal page and popover scrolling intact outside the focused grid. Only cancel a cancelable event while handling a calendar gesture. Release at supported date boundaries.
- [ ] Normalize WheelEvent.deltaMode before comparing distances. Start with a threshold around 60 CSS pixels for continuous input. Accumulate small deltas, advance once, suppress inertial repeats and rearm after roughly 180ms of inactivity or a deliberate reversal. Honor distinct mouse notches where distinguishable. Avoid copying Windows-specific notch constants. Reset gesture state on blur, view change, tab change and teardown.
- [ ] On touch, allow a deliberate horizontal swipe across dates to turn the page. Preserve vertical scrolling and pinch zoom. Start with a 44px threshold and clear horizontal dominance. Mirror horizontal direction in RTL. Cancel on multi-touch or pointer cancellation and suppress the accidental date click after a successful swipe.
- [ ] Animate only the incoming dates with a short 8–12px slide and fade over 160–200ms. Keep the header, focus and selected date stable. Cancel stale motion on rapid navigation. Honor reduced motion and announce the new range once per committed change.

### 4B. Stabilize the calendar and separate agenda scrolling

- [ ] Reserve six date rows in Month view where height permits so the controls below stay still across four-, five- and six-row months. On short screens use the actual row count and prioritize access to dates and controls. Keep Week compact. Do not silently switch views when resizing.
- [ ] In drawAgenda, give a long selected-day list its own bounded scrolling region with a localized label and visible scroll affordance. Keep the heading and event actions reachable. Wheel, swipe and keyboard input inside this list must never turn the calendar. Keep the focused event visible after edits and refreshes. Reset the list to the top when changing days.
- [ ] Test the gesture state with deterministic timestamps in tests/unit/calendar.test.ts. In tests/e2e/features.spec.ts cover real wheel input, a burst of fine deltas followed by inertia, reversal, keyboard alternatives, touch cancellation, RTL, reduced motion, two widgets and a day with 20 events. Check zoom and ordinary page scrolling manually on a mouse and a precision trackpad.

**Pass when** one continuous swipe advances one period, two deliberate gestures advance twice, and scrolling through appointments leaves the date untouched. Verify December–January, leap February, a DST transition, a six-row month and a 375 × 360 viewport. Verify that changing the selected day does not move any saved event.

### 4C. Secondary calendars

**Files** — src/calendar.ts, src/calendar-copy.ts, src/styles/calendar.css, src/types.ts and a new isolated calendar-formatting helper.

- [ ] Add a localized secondary calendar selector with Off (default), Persian, Islamic, Hebrew and Chinese lunisolar. Identify the specific Islamic convention in the label. Chinese lunisolar is the initial interpretation of “lunar”. Keep moon phases as a separate astronomical feature.
- [ ] Persist the preference per widget using existing storage conventions. Support host configuration and document precedence. Never change stored event dates, reminder instants or the primary Gregorian navigation.
- [ ] Format each civil day using cached Intl.DateTimeFormat instances with an explicit calendar and UTC for the civil-date anchor. Verify resolvedOptions().calendar so unsupported choices cannot silently display Gregorian dates. Provide a tested lazy-loaded fallback for missing calendars or explicitly mark unavailable choices.
- [ ] In Week and Month, show the alternate day beneath the primary numeral. Mark month changes, leap months and year boundaries. Expose both full dates in the accessible name and selected-day summary. Allow taller rows without covering event dots or shrinking tap targets.
- [ ] Test against independently verified fixtures for Nowruz, an Islamic month boundary, Hebrew leap Adar and a Chinese leap month. Check RTL digits, midnight across zones, reload, unsupported engines and switching Off.

**Pass when** the same selected civil day retains its appointments and reminders through all four calendar changes.

## 5. Improve time zones, inputs and time entry

**Files** — demo/language-picker.ts, src/calendar.ts, src/calendar-time.ts, src/styles/calendar.css, tests/e2e/language.spec.ts, tests/e2e/features.spec.ts

- [ ] Review enhanceLanguage. Extract reusable search and keyboard logic into a small internal module where practical. Keep demo imports out of the library. Preserve the native select as the value source and fallback.
- [ ] Enhance the time-zone field in both calendar preview and event editing. Show the selected zone with a globe and chevron. Open a bounded opaque search panel with city, IANA name and UTC offset. Match spaces, underscores, accents, known city aliases and offsets. Preserve exact zone IDs.
- [ ] Use the selected date and valid instant to calculate offsets through the existing zone helpers. Recompute after date/time changes. Keep existing warnings and explicit choices for nonexistent or repeated local times. Do not silently guess an ambiguous instant.
- [ ] Support typing, arrow keys, Enter, Escape, outside dismissal, focus restoration, empty results and visible selection. Use the native fallback where an enhanced menu cannot fit. Close and clean up listeners on redraw, tab changes and destroy.
- [ ] Use the enhanced time picker below with minute precision and a native fallback. Keep native date entry. Style labels, field backgrounds, borders, validation and focus consistently. Stack fields on narrow screens. Retain simple native selects for reminder intervals and repeated-time choices.

**Pass when** Karachi, São Paulo, America/New_York and UTC+05:00 can be found. Changing zones updates the correct form without losing an unsaved title. Verify spring gaps and autumn repeats in New York, all-day events, keyboard use and native fallback.

### 5A. Replace the platform dropdown and time popup

The screenshots show a long black zone list and a gray three-column time popup escaping the dark panel. Build the enhanced controls into SkyClock's themed surface. Styling the closed field alone does not resolve either issue.

- [ ] Start with [Tom Select](https://tom-select.js.org/docs/) for time zones and searchable language fields. Use single selection, disable free-form creation, search across aliases and offsets, cap the visible results and keep the selected row visible. Preserve language auto-selection and native names. Reuse the existing language picker if it matches the same acceptance tests with less code.
- [ ] Evaluate [timepicker-ui](https://www.npmjs.com/package/timepicker-ui) first for a compact embedded time picker. Compare its inline and wheel modes with a segmented hour/minute editor. Choose the best fit after testing keyboard access, mobile usability, RTL, theming, focus containment, bundle size and cleanup. Record the choice and any reason for substituting another library.
- [ ] Provide direct numeric entry plus a clock button. Open a themed picker with aligned hour and minute columns, a clear selected row, scroll snapping and an AM/PM control only in 12-hour mode. Support arrows, touch, typing, Now, Apply and Escape/Cancel. Keep edits provisional until committed. Now uses the selected zone and preserves the selected date.
- [ ] Keep values in canonical HH:mm format. Follow the widget's 12/24-hour preference. Preserve every minute, including 03:57 AM in the screenshot. Reuse selectTime and possibleTimes for validation. Test noon, midnight, 23:59, DST gaps, repeated times, cancel and all-day toggling.
- [ ] Mount overlays inside the active widget's focus boundary. Use opaque themed surfaces, reposition above or below the field and switch to an in-panel sheet on cramped screens. Prevent clipping, duplicate focus stops, nested Escape conflicts and accidental calendar navigation during wheel gestures.
- [ ] Pin compatible versions in the lockfile, review licenses and notices, scope vendor styles, bundle locally and check SSR, CDN and module builds. Keep native controls functional when enhancement fails. Dispose instances and listeners on redraw and destroy.

### 5B. Upgrade toggles and input fields

- [ ] Replace the tiny Browser notifications checkbox and All day control with styled native checkbox switches. Give each a labeled, clickable row at least 44px high, a roughly 40 × 24px track and a clearly positioned thumb. Mirror movement in RTL. Use a 160ms transition with reduced-motion support.
- [ ] Preserve Space activation, focus rings and forced-colors visibility. Make off, on, pending, disabled and denied states distinguishable without color alone. Show the notification switch as on only after permission is granted and the preference saved. Explain denial and retain in-widget reminders. Never prompt on load.
- [ ] Apply a consistent field style to event title, search, date, time, year, reminder, time zone and subscription URL. Include persistent labels, useful placeholders, clear actions where appropriate, inline errors linked by aria-describedby and visible invalid states. Use 16px text on mobile where needed to prevent zoom.
- [ ] Test label clicks, keyboard, disabled controls, permission dismissal, reload, long translations, 200% zoom, light and dark glass, and 320px width. Confirm each switch fires once and form drafts survive redraws.

## 6. Animate sky details and restore the four facts

**Files** — src/skyclock.ts, src/styles/skyclock.css, src/icons.ts, tests/e2e/skyclock.spec.ts

- [ ] Replace the text caret in .sc-disclose with a rotating SVG chevron. Use a full-width rounded button, clock icon, localized label and visible hover/focus states.
- [ ] Update the expand handler to animate .sc-more using a grid wrapper or measured height. Remove hidden before opening. Prevent focus entering collapsed content immediately and apply hidden when closing finishes. Handle rapid toggles, reduced motion and interrupted animations without stale callbacks.
- [ ] Preserve adaptive initial expansion, retained state, preview reset, calendar-driven opening and floating-panel positioning. Keep the button visible as height changes.
- [ ] Consolidate conflicting .sc-facts and glass overrides. Remove the rule hiding SVGs and the leftover inset lines. Build a compact 2 × 2 layout with a warm sunrise icon, coral sunset, blue daylight and the actual illuminated moon phase. Put a quieter label above a larger tabular value. Use one column when content cannot fit.

**Pass when** repeated toggles never clip content or strand focus. Long translations, polar day/night, full moon and unavailable sunrise/sunset remain readable. The scrubber and Back to now still work.

## 7. Upgrade hourly forecast navigation

**Files** — src/weather.ts, src/styles/weather.css, src/weather-i18n.ts, tests/e2e/features.spec.ts

- [ ] Keep the native horizontal scroller and proximity snapping. Add rounded previous/next buttons and a localized visible range such as “1–6 of 24” beside Hourly. Derive counts from actual forecast data.
- [ ] Measure the container and fit whole cards, approximately six on desktop and four on a narrow phone. Recalculate on resize without losing the first visible hour. Hide navigation when everything fits and disable unavailable directions.
- [ ] Page by one visible group with a short ease-out. Support one-hour arrow steps, PageUp/Down, Home and End. Preserve native swipes, horizontal trackpad motion and normal vertical page scrolling. Cancel programmatic motion on direct interaction.
- [ ] Add a slim draggable position rail with a generous hit area and a thumb proportional to the visible fraction. Give it a localized accessible name and value. Hide the native scrollbar only when the replacement is working. Keep a usable fallback for forced colors and failed enhancement.
- [ ] Synchronize the rail, range and buttons on scrolling. Normalize RTL offsets. Preserve scroll location and focus across forecast refreshes and unit changes. Disconnect observers and cancel animation frames on teardown.

**Pass when** 0, 1, 4, 7 and 24 hours all behave correctly. Users can reach the last card by mouse, keyboard and swipe. Refreshing mid-scroll does not reset the view. Reduced motion makes button paging immediate.

### 7A. Hourly forecast for the selected day

**Files** — src/weather-data.ts, src/weather.ts, src/weather-i18n.ts, src/styles/weather.css and weather tests.

- [ ] Preserve the rolling next 24 hours by default. Turn daily rows with hourly coverage into accessible selection buttons. Show the selected date, selected row and a localized return-to-now action. Keep the selected date when changing units or refreshing while coverage remains.
- [ ] Group the full provider series by local date in the weather location before slicing. Use timestamp order and distinguish repeated hours by offset. Handle 23/25-hour DST days, half-hour zones, partial days and missing forecasts. Never fill missing hours with invented data.
- [ ] Reset the strip and controls when switching days. Maintain focus on the selected daily row. Verify keyboard and touch navigation, the last forecast day and a refresh crossing midnight.

### 7B. UV index and precipitation

- [ ] Extend provider types with optional hourly UV index, precipitation probability and amount, plus daily maximum UV, maximum probability and total amount. Update validation, Open-Meteo field mapping and fixtures. Keep old custom providers working. Fetch supported fields together in the existing authorized request.
- [ ] Show labeled UV values and rain chance alongside the relevant hour or day. Distinguish probability (%) from accumulated precipitation (mm or inches) and state the time period. Keep dense hourly cards readable by placing secondary values in an accessible details view.
- [ ] Preserve real zeroes, omit unavailable metrics, validate ranges and convert amounts only once. Prefer provider daily summaries. Never sum probabilities or label incomplete totals as full-day measurements.
- [ ] Test 0%, 100%, no UV, fractional amounts, metric/imperial switching, offline cache, invalid values and legacy providers. Verify no fetch before consent.

### 7C. Import calendars and subscribe to holidays

**Files** — src/calendar.ts, src/calendar-events.ts, src/calendar-copy.ts, src/storage.ts, src/types.ts and new isolated ICS parsing and feed modules.

- [ ] Add separate Import .ics and Subscribe to holidays actions. Explain the difference between a one-time copy and a linked read-only source. Keep both disabled until the host enables the calendar integration. Document configuration, storage, privacy and removal.
- [ ] Use a maintained RFC 5545 parser such as ical.js behind a lazy import. Parse local files on device. Bound file size, recurrence expansion, event count and processing time. Treat event text as untrusted plain text. Ignore embedded alarms, attachments and automatic external loads.
- [ ] Preview the source, date range, event count, duplicates and errors before confirmation. Preserve all-day exclusive end dates, timed durations, TZID, UTC and floating times. Ask for a source zone if ambiguous. Support RRULE, RDATE, EXDATE, overrides and cancellations with bounded expansion around the visible range.
- [ ] Deduplicate by source, UID and RECURRENCE-ID. Respect revisions. Keep imported data separate from existing planner records and allow undo by import batch. Leave reminders off for imported items unless explicitly enabled.
- [ ] Support user-supplied HTTPS holiday ICS feeds with a source name and region. Preview before subscribing. Use credential-free requests, timeouts, size limits and CORS-compatible sources. Offer local file import when a browser blocks a feed. Never route private links through a public proxy or log secret URLs.
- [ ] Provide manual refresh, opt-in periodic refresh while open, last successful sync, stale/error states, hide/show and unsubscribe. Retain the last valid snapshot on failure. Apply updates atomically. Removing one source must leave personal events and other subscriptions intact.
- [ ] Add offline fixtures for recurring events across DST, leap days, Unicode, malformed or oversized files, duplicate imports, updated and cancelled events, network failure and unsubscribe. Mock all network traffic in tests.

**Pass when** importing the same file twice creates no duplicates, recurring holidays stay on the intended local day, failed refresh preserves the last good list, and unsubscribing stops requests.

### 7D. Host integration example

- [ ] Demonstrate the existing open('calendar') API for hosts that want a clock shortcut. Preserve the default trigger and verify the Calendar feature is enabled.

## 8. Verify and hand off

- [ ] Run npm run verify. Resolve new failures and report any baseline failures separately. Playwright currently runs Chromium. Check Firefox, Safari and real touch devices where available, and identify any untested platforms.
- [ ] Test widths of 320, 375, 410 and 1280px, a 375 × 360 short viewport, 200% zoom, keyboard-only operation, reduced motion, forced colors, light/dark glass and solid themes. Smoke-test every locale, including Arabic and Urdu RTL and long German labels.
- [ ] Confirm the basic widget still works with all optional features off. Verify saved data survives reloads, demo language selection still works, and repeated open/close cycles do not duplicate listeners.
- [ ] Update README.md, CHANGELOG.md and relevant screenshots using npm run docs:screenshots. Review generated changes. Refresh the project graph with npm run graph:update if tracked architecture changed.
- [ ] Provide a change summary, before/after screenshots, test results and known limitations. Keep release actions separate. This plan does not authorize pushing, deploying, publishing npm packages or contacting Smooth.
