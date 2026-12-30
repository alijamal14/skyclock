# Contributing to SkyClock

## Local Development

```bash
git clone https://github.com/alijamal14/skyclock.git
cd skyclock
npm ci
npm run dev
```

This starts the local demo at `http://localhost:4173`.

## Checks

Install Chromium once and run the same checks as CI before opening a pull request.

```bash
npx playwright install chromium
npm run verify
```

Playwright starts the production demo on `127.0.0.1:4187` with `tools/test-preview.mjs` and closes it after the tests. Your development server can keep running on port 4173. The forecast test intercepts the provider request and supplies a fixture.

## Documentation and tooling

- Run `npm run docs:screenshots` to rebuild the demo and capture the eight README images (`sky-light`, `sky-dark`, `world-map`, `sky-glass`, `calendar`, `month-picker`, `weather`, `forecast-day`) at fixed Karachi times. Review the images before committing. Normal browser tests write only to Playwright output.
- `tools/check-ssr.mjs` (invoked by `npm run lint:pkg`) verifies that the built entry points (`skyclock`, `skyclock/element`, `skyclock/locales`, `skyclock/locales/ur`) import cleanly in Node without DOM globals.
- Test ICS subscriptions with mocked HTTPS responses. Never put personal feeds, calendar URLs or real appointments in fixtures or screenshots. For time-zone and forecast changes include a daylight-saving boundary and a source without optional metrics.
- Run `npm run graph:update` with Graphify installed to refresh the code graph. Check that the graph includes the changed sources and excludes build products and local paths.
- When changing a locale, check the widget messages in `src/i18n`, city aliases, the site in `demo/languages.ts`, direction and the standalone script. Test at 320 px and with a short desktop window.

## Deployment

Pushing `main` runs CI and publishes `demo-dist` through GitHub Pages. Verify the workflow for the pushed commit and load the [deployed demo](https://ali.mk313.com/skyclock/). This does not publish an npm package. Keep changes under Unreleased until a versioned release.

## Guidelines

- Keep `skyclock` client-side only. Do not add external network calls, telemetry, or required API keys.
- Preserve keyboard navigation, ARIA attributes, and `prefers-reduced-motion` behavior.
- Avoid global DOM IDs or shared mutable state so multiple instances work on the same page.
- Add unit tests in `tests/unit/` for logic changes and update `tests/e2e/` for UI changes.

## Releasing

Pushing a `vX.Y.Z` tag triggers `.github/workflows/release.yml`, which runs `typecheck`, unit tests, builds, `publint`, publishes `skyclock` to npm via OIDC Trusted Publishing on Node 24 with Sigstore provenance (no `NPM_TOKEN` secret required), creates the GitHub Release, and then publishes `@alijamal14/skyclock` to GitHub Packages (`https://npm.pkg.github.com`).
