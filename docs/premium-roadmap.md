# SkyClock premium roadmap

Improve SkyClock for people who use the clock and for developers who embed it. Use the updated web demo to show Smooth’s maintainers how daylight features could fit their native Windows app.

## In scope

- Preserve existing website integrations, the 12 supported languages and the offline clock.

- Commit and push the agreed improvement plan to the [SkyClock repository](https://github.com/alijamal14/skyclock) before implementing the changes.

- Plan a later [Smooth feature proposal](https://github.com/fursonek/smooth/issues) with the [live SkyClock demo](https://ali.mk313.com/skyclock/) and screenshots. Keep the issue unpublished during this work.

## Delivery phases

Deliver the complete web upgrade in phases. Test each phase independently so existing sites can keep using the clock during the upgrade.

1. **Foundation.** Fix glass text contrast and reduced motion, reduce idle work and support importing the package during server rendering.

2. **Interaction and language.** Refine glass controls and transitions. Add searchable language selection across the 12 languages.

3. **Calendar and personal planner.** Connect an astronomical calendar to the sky and world clock. Let people save events locally and set reminders.

4. **Optional weather.** Add forecasts and weather effects. Keep the core clock usable offline.

5. **Release checks.** Verify compatibility, translations and mobile layouts. Refresh the demo, screenshots, documentation, developer tools, skills and Graphify before deployment.

6. **Smooth outreach.** Finish and verify SkyClock first. Then prepare a proposal for [Smooth](https://github.com/fursonek/smooth) with the live demo and screenshots. After the proposal is posted in a later step, wait for maintainer feedback before starting any Rust work.

## Calendar and personal planner

- Show a month at a time. Selecting a date lets people preview the sky, sunrise, sunset and moon phase, then compare meeting times across cities.

- Include forecast information when optional weather is enabled and data is available for the chosen day.

- Let users create and manage personal events. Store events locally in the browser.

- Show upcoming events and countdowns in the widget. When users return, surface missed reminders without sending a burst of old notifications.

- Offer browser notifications only when the user enables them. Keep reminders in the widget if permission is denied or notifications are unavailable. Delivery while the site is closed is not guaranteed.

## Weather and location privacy

- Keep weather off by default. Support optional Open-Meteo, custom providers and forecasts supplied directly by the host website.

- Ask for explicit permission before sharing a location with a weather provider. Permission to find the device location is a separate choice.

- Keep the sky and clock usable offline. Display host-supplied forecasts without contacting another service. Explain [Open-Meteo’s usage terms](https://open-meteo.com/en/pricing) in the integration guide.

**Consent flow.** Show the provider and selected sky city before the first request. For example, enabling a Karachi forecast would share only the coordinates needed for Karachi. Ask again if the provider or place changes. Keep saved world cities and planner events out of requests.

## Website defaults and compatibility

- Existing installations receive visual, accessibility and performance improvements. Keep the current tabs, theme settings and saved preferences for both `<sky-clock>` and JavaScript integrations.

- Developers opt into Calendar, Planner and Weather separately. A calendar preview alone never enables event storage or notifications. Configuring a weather provider leaves the user’s location permission unchanged.

For example, a travel site could offer visitors a monthly daylight preview without storing their appointments. A personal dashboard could enable both features and show where events are saved.

## Calendar time and previews

Default to the selected sky city’s time zone. Show the zone beside the event time and let users change it. The header clock follows the device. Dynamic mode and reminders always use real time.

**Example.** On 15 January 2027, someone in London viewing Karachi selects 9 AM. The world clock previews 9 AM in Karachi and 4 AM in London. If they choose London as the event zone and enter 9 AM, Karachi shows 2 PM.

**Handling of clock changes.** Save timed events with the original zone and a fixed instant. Keep all-day events on their calendar date. Ask users to choose between repeated times or adjust a time skipped by daylight saving. Changing the sky location after saving must not move an appointment.

## Implementation and checks

**1. Publish the roadmap first.** Commit the approved plan as `docs/premium-roadmap.md` and push it to `main` before editing product code. Verify that GitHub received the commit. The [Pages workflow](https://github.com/alijamal14/skyclock/blob/main/.github/workflows/pages.yml) rebuilds on every push to `main`. Keep release tags and npm publishing separate.

**2. Fix the foundations.** Use a readable foreground for selected theme labels and retain the accent for borders and icons. The review measured 3.54:1 on light glass and 2.93:1 on dark glass. Test normal text against the [4.5:1 minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) across all nine tints and representative backgrounds. Stop decorative motion in both the demo and widget when requested. Verify the built package imports in Node and still registers in browsers. Limit second updates to visible seconds, then refresh clocks and daylight on resume.

**3. Improve interaction and languages.** Anchor opening and closing to the trigger, handle rapid reversals and restore keyboard focus. Keep the sky illustration visible. Enhance the demo’s native selectors with search by native name, English name and code. Let the widget preview follow the site language or use its own. Check keyboard, touch, right-to-left layouts, 320 px screens and all 12 languages.

**4. Connect the calendar and planner.** Let one selected instant drive the sky and world clock previews. Test return to now, polar conditions, midnight, short and long days, and the London example above. Keep events scoped to the site and browser. Explain where they are saved and offer deletion. Show a temporary mode if storage is disabled or unavailable. Test missed reminders, permission denial and duplicate notifications across tabs.

**5. Add weather.** Show current conditions, hourly forecasts and a seven-day outlook where available. Reflect conditions in the illustrated sky without changing solar position or theme rules. Test with supplied data before enabling network requests. Check zero requests by default, denied permission, provider changes, offline use, expired forecasts and dates outside the forecast range. Label stale data and cancel outdated requests.

**6. Verify and deploy.** Make separate commits for tested milestones. Run `npm run verify` and exercise a previous embed with saved settings. Refresh the docs, screenshots, tools, installed skill and Graphify output. Push verified changes to `main`, confirm CI and Pages, and check the live demo against the build. Keep npm unchanged.

**7. Prepare the later proposal.** Use the verified demo and screenshots to illustrate daylight themes, the clock panel and world time in Smooth. Explain how these could complement its native Windows interface. Leave the GitHub issue unpublished until the later outreach step.
