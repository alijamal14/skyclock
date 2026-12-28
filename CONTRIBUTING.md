# Contributing to SkyClock

## Local Development

```bash
git clone https://github.com/alijamal14/skyclock.git
cd skyclock
npm install
npm run dev
```

This starts the local demo at `http://localhost:4173`.

## Checks

Before opening a pull request, run:

```bash
npm run typecheck
npm test
npm run build
npm run lint:pkg
npm run test:e2e
```

## Guidelines

- Keep `skyclock` client-side only. Do not add external network calls, telemetry, or required API keys.
- Preserve keyboard navigation, ARIA attributes, and `prefers-reduced-motion` behavior.
- Avoid global DOM IDs or shared mutable state so multiple instances work on the same page.
- Add unit tests in `tests/unit/` for logic changes and update `tests/e2e/` for UI changes.

## Releasing

Pushing a `vX.Y.Z` tag triggers `.github/workflows/release.yml`, which runs `typecheck`, unit tests, builds, `publint`, publishes to npm via OIDC Trusted Publishing on Node 24 with Sigstore provenance (no `NPM_TOKEN` secret required), and creates the GitHub Release.
