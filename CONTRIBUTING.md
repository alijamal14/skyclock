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

## Documentation and tooling

- Run `npm run docs:screenshots` to rebuild the demo and capture the four README images at fixed Karachi times. Review the images before committing. Normal browser tests write only to Playwright output.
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

Pushing a `vX.Y.Z` tag triggers `.github/workflows/release.yml`, which runs `typecheck`, unit tests, builds, `publint`, publishes to npm via OIDC Trusted Publishing on Node 24 with Sigstore provenance (no `NPM_TOKEN` secret required), and creates the GitHub Release.
