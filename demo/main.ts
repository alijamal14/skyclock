import '../src/styles/skyclock.css';
import '../src/element';
import { applyStoredTheme, mountSkyClock, type SkyClockElement } from '../src/index';

applyStoredTheme();

const heroClock = document.getElementById('hero-clock') as SkyClockElement | null;
const statMode = document.getElementById('stat-mode');
const statResolved = document.getElementById('stat-resolved');

function updateStatus(mode?: string | null, resolved?: string | null) {
  if (statMode && mode) statMode.textContent = mode;
  if (statResolved && resolved) statResolved.textContent = resolved;
}

if (heroClock) {
  heroClock.addEventListener('skyclock:theme', (e) => {
    const detail = (e as CustomEvent<{ mode: string; resolved: string }>).detail;
    updateStatus(detail.mode, detail.resolved);
  });
  queueMicrotask(() => updateStatus(heroClock.getMode(), heroClock.getResolvedTheme()));
}

document.getElementById('open-sky-btn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  heroClock?.open('sky');
});

document.getElementById('open-world-btn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  heroClock?.open('world');
});

const followTarget = document.getElementById('demo-follow-mount');
if (followTarget) {
  mountSkyClock(followTarget, {
    storagePrefix: null,
    manageDocument: false,
    allowGeolocation: false,
    follow: {
      label: 'Workspace',
      hint: 'Org default',
      icon: 'branch',
      resolve: () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
      note: () =>
        '<b>Workspace:</b> follows the organization default theme while allowing per-user overrides.',
    },
  });
}
