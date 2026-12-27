# Contributing to SkyClock

Thank you for your interest in contributing to **SkyClock**!

## Local Development

```bash
git clone https://github.com/alijamal14/skyclock.git
cd skyclock
npm install
npm run dev
```

This starts the interactive playground at `http://localhost:4173`.

## Running Checks

Before opening a pull request, please verify:

```bash
npm run typecheck
npm test
npm run build
npm run lint:pkg
npm run test:e2e
```

## Guidelines

- Keep `skyclock` **100% client-side** — never add external network calls, telemetry, or required API keys.
- Preserve full accessibility (keyboard navigation, ARIA attributes, `prefers-reduced-motion`).
- Avoid global DOM IDs or module-level mutable state so multiple SkyClock instances always work side by side.
- Add unit tests in `tests/unit/` for logic changes and update E2E coverage in `tests/e2e/` for UI interactions.
