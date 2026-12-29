import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountSkyClock } from '../../src/skyclock';
import { defineSkyClock, type SkyClockElement } from '../../src/element';
import { EN_MESSAGES, getRegisteredLocales } from '../../src/i18n';
import { ALL_LOCALES } from '../../src/i18n/locales';

describe('mountSkyClock & <sky-clock>', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('notifies the host only after an animated theme reaches the DOM', () => {
    const host = document.createElement('div');
    const ctrl = mountSkyClock(host, { defaultMode: 'light', storagePrefix: null });
    const observed: string[] = [];
    host.addEventListener('skyclock:theme', () => observed.push(document.documentElement.dataset.theme!));
    let paint!: () => void;
    const original = Object.getOwnPropertyDescriptor(document, 'startViewTransition');
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: (commit: () => void) => { paint = commit; return {}; },
    });
    try {
      ctrl.setMode('dark', { animate: true });
      expect(observed).toEqual([]);
      paint();
      expect(observed).toEqual(['dark']);
    } finally {
      if (original) Object.defineProperty(document, 'startViewTransition', original);
      else Reflect.deleteProperty(document, 'startViewTransition');
      ctrl.destroy();
    }
  });

  it('mounts, switches theme modes, persists preference, and cleans up completely on destroy', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const onThemeChange = vi.fn();

    const ctrl = mountSkyClock(host, {
      defaultMode: 'light',
      onThemeChange,
    });

    expect(ctrl.getMode()).toBe('light');
    expect(ctrl.getResolvedTheme()).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    const triggerBtn = host.querySelector<HTMLButtonElement>('.sc-btn');
    expect(triggerBtn).not.toBeNull();
    expect(triggerBtn!.hasAttribute('aria-label')).toBe(false);
    expect(triggerBtn!.textContent).toContain('theme: Light');
    expect(document.querySelectorAll('.sc-popover').length).toBe(1);
    expect(document.querySelectorAll('.sc-hover').length).toBe(1);

    ctrl.open('sky');
    const darkRadio = document.querySelector<HTMLButtonElement>('[data-theme-mode="dark"]');
    expect(darkRadio).not.toBeNull();
    darkRadio!.click();

    expect(ctrl.getMode()).toBe('dark');
    expect(ctrl.getResolvedTheme()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('skyclock:theme')).toBe('dark');
    expect(onThemeChange).toHaveBeenLastCalledWith({ mode: 'dark', resolved: 'dark' });

    ctrl.destroy();
    expect(host.querySelector('.sc-root')).toBeNull();
    expect(document.querySelectorAll('.sc-popover').length).toBe(0);
    expect(document.querySelectorAll('.sc-hover').length).toBe(0);
  });

  it('supports multiple isolated instances with unique ARIA & SVG IDs', () => {
    const a = document.createElement('div');
    const b = document.createElement('div');
    document.body.append(a, b);

    const ctrlA = mountSkyClock(a, { storagePrefix: null, manageDocument: false, variant: 'default' });
    const ctrlB = mountSkyClock(b, { storagePrefix: null, manageDocument: false, variant: 'glass' });

    ctrlA.open('sky');
    ctrlB.open('sky');

    const popovers = document.querySelectorAll('.sc-popover');
    expect(popovers.length).toBe(2);
    expect(popovers[0]!.id).not.toBe(popovers[1]!.id);
    expect(popovers[1]!.classList.contains('sc-glass')).toBe(true);

    const gradients = document.querySelectorAll('linearGradient');
    const ids = [...gradients].map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);

    ctrlA.destroy();
    ctrlB.destroy();
  });

  it('supports custom follow mode and disables geolocation button when allowGeolocation is false', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    const ctrl = mountSkyClock(host, {
      storagePrefix: null,
      allowGeolocation: false,
      follow: {
        label: 'Branch',
        hint: 'Admin setting',
        resolve: () => 'dark',
      },
    });

    expect(ctrl.getMode()).toBe('auto');
    expect(ctrl.getResolvedTheme()).toBe('dark');

    ctrl.open('sky');
    expect(document.querySelector('[data-theme-mode="auto"]')?.textContent).toContain('Branch');
    expect(document.querySelector('[data-sky-locate]')).toBeNull();

    ctrl.destroy();
  });

  it('hides world clock tab when worldClock is false', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    const ctrl = mountSkyClock(host, { storagePrefix: null, worldClock: false });
    ctrl.open();
    expect(document.querySelector('[data-sktab="world"]')).toBeNull();
    expect(document.querySelector('.sc-title')?.textContent).toContain('Sky');
    ctrl.destroy();
  });

  it('clears city search on first Escape and closes popover on second Escape', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    const ctrl = mountSkyClock(host, { storagePrefix: null, worldMap: false });
    ctrl.open('world');

    const input = document.querySelector<HTMLInputElement>('.sc-wc-search input')!;
    expect(input).not.toBeNull();
    input.focus();
    input.value = 'paris';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelectorAll('.sc-wc-sug li').length).toBeGreaterThan(0);

    // First Escape clears search but keeps popover open
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(input.value).toBe('');
    expect(document.querySelector<HTMLElement>('.sc-popover')!.hidden).toBe(false);

    // Second Escape closes popover
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector<HTMLElement>('.sc-popover')!.hidden).toBe(true);

    ctrl.destroy();
  });

  it('works as <sky-clock> custom element with HTML attributes and CustomEvents', () => {
    defineSkyClock();
    const el = document.createElement('sky-clock') as SkyClockElement;
    el.setAttribute('variant', 'glass');
    el.setAttribute('mode', 'dark');
    el.setAttribute('storage-prefix', 'none');
    el.setAttribute('manage-document', 'false');

    const events: Array<{ mode: string; resolved: string }> = [];
    el.addEventListener('skyclock:theme', (e) => {
      events.push((e as CustomEvent).detail);
    });

    document.body.appendChild(el);
    expect(el.getMode()).toBe('dark');
    expect(el.getResolvedTheme()).toBe('dark');
    expect(el.querySelector('.sc-root.sc-glass')).not.toBeNull();

    el.setMode('light');
    expect(el.getMode()).toBe('light');
    expect(events.at(-1)).toEqual({ mode: 'light', resolved: 'light' });

    el.remove();
    expect(document.querySelectorAll('.sc-popover').length).toBe(0);
  });

  it('applies default auto tint, syncs adaptive glass themes, supports fixed tints, and forwards className to portaled surfaces', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    const ctrl = mountSkyClock(host, {
      storagePrefix: null,
      manageDocument: false,
      variant: 'glass',
      defaultMode: 'light',
      className: 'custom-a custom-b',
    });

    const surfaces = [
      host.querySelector<HTMLElement>('.sc-root')!,
      host.querySelector<HTMLElement>('.sc-status')!,
      document.querySelector<HTMLElement>('.sc-popover')!,
      document.querySelector<HTMLElement>('.sc-hover')!,
    ];

    for (const s of surfaces) {
      expect(s.dataset.scTint).toBe('auto');
      expect(s.dataset.scTheme).toBe('light');
      expect(s.classList.contains('custom-a')).toBe(true);
      expect(s.classList.contains('custom-b')).toBe(true);
    }

    ctrl.setMode('dark');
    for (const s of surfaces) {
      expect(s.dataset.scTheme).toBe('dark');
    }

    ctrl.destroy();

    const clearHost = document.createElement('div');
    document.body.appendChild(clearHost);
    const clearCtrl = mountSkyClock(clearHost, {
      storagePrefix: null,
      manageDocument: false,
      variant: 'glass',
      tint: 'clear',
      defaultMode: 'dark',
    });
    expect(clearHost.querySelector<HTMLElement>('.sc-root')?.dataset.scTint).toBe('clear');
    expect(clearHost.querySelector<HTMLElement>('.sc-root')?.dataset.scTheme).toBe('dark');
    clearCtrl.destroy();

    const el = document.createElement('sky-clock') as SkyClockElement;
    el.setAttribute('variant', 'glass');
    el.setAttribute('tint', 'ocean');
    el.setAttribute('surface-class', 'demo-accent-rose');
    el.setAttribute('storage-prefix', 'none');
    el.setAttribute('manage-document', 'false');
    document.body.appendChild(el);

    expect(el.querySelector<HTMLElement>('.sc-root')?.dataset.scTint).toBe('ocean');
    expect(el.querySelector<HTMLElement>('.sc-root')?.hasAttribute('data-sc-theme')).toBe(false);
    expect(document.querySelector<HTMLElement>('.sc-popover')?.dataset.scTint).toBe('ocean');
    expect(document.querySelector<HTMLElement>('.sc-hover')?.classList.contains('demo-accent-rose')).toBe(true);

    el.setAttribute('tint', 'frost');
    expect(document.querySelectorAll('.sc-popover').length).toBe(1);
    expect(el.querySelector<HTMLElement>('.sc-root')?.dataset.scTint).toBe('frost');
    expect(document.querySelector<HTMLElement>('.sc-popover')?.dataset.scTint).toBe('frost');
    expect(document.querySelector<HTMLElement>('.sc-hover')?.dataset.scTint).toBe('frost');
    expect(el.querySelector<HTMLElement>('.sc-status')?.dataset.scTint).toBe('frost');

    el.remove();
    expect(document.querySelectorAll('.sc-popover').length).toBe(0);
  });

  it('orders Sky panel controls next to the sky preview with checkmark badge and traps keyboard focus', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const outsideBtn = document.createElement('button');
    outsideBtn.textContent = 'Outside';
    document.body.appendChild(outsideBtn);

    const ctrl = mountSkyClock(host, { storagePrefix: null, manageDocument: false });
    const triggerBtn = host.querySelector<HTMLButtonElement>('.sc-btn')!;
    triggerBtn.focus();
    ctrl.open('sky');

    const pop = document.querySelector<HTMLElement>('.sc-popover')!;
    expect(pop.contains(document.activeElement)).toBe(true);

    const panel = pop.querySelector('.sc-panel:not([hidden])')!;
    const children = [...panel.children].map((c) => c.className);
    expect(children[0]).toContain('sc-stage');
    expect(children.slice(1)).toEqual(['sc-location', 'sc-clock', 'sc-modes', 'sc-note', 'sc-disclose', 'sc-more']);
    expect(panel.querySelector('.sc-more .sc-scrub')).not.toBeNull();
    expect(panel.querySelector('.sc-more .sc-facts')).not.toBeNull();
    expect(panel.querySelectorAll('.sc-mode .sc-mode-check').length).toBe(4);

    // Tab wrapping forward and backward stays inside popover
    const tabBack = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(tabBack);
    expect(pop.contains(document.activeElement)).toBe(true);

    // Escape closes and restores focus to trigger
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(pop.hidden).toBe(true);
    expect(document.activeElement).toBe(triggerBtn);

    ctrl.destroy();
  });

  it('supports all 12 locale packs with complete keys, RTL direction for ur/ar, and zero banned punctuation', () => {
    expect(ALL_LOCALES.length).toBe(12);
    expect(getRegisteredLocales().length).toBe(12);

    const enKeys = Object.keys(EN_MESSAGES).sort();
    const banned = /[\u2014\u2013\u2018\u2019\u201C\u201D\u2192]/;

    for (const pack of ALL_LOCALES) {
      expect(Object.keys(pack.messages).sort()).toEqual(enKeys);
      const serialized = JSON.stringify(pack.messages);
      expect(serialized).not.toMatch(banned);
      expect(serialized).not.toMatch(/\bios\b/i);
    }

    const host = document.createElement('div');
    document.body.appendChild(host);
    const ctrl = mountSkyClock(host, {
      storagePrefix: null,
      manageDocument: false,
      locale: 'ur',
      messages: { tabSky: 'کسٹم آسمان' },
    });

    const root = host.querySelector<HTMLElement>('.sc-root')!;
    const pop = document.querySelector<HTMLElement>('.sc-popover')!;
    expect(root.dir).toBe('rtl');
    expect(root.lang).toBe('ur');
    expect(pop.dir).toBe('rtl');

    ctrl.open('sky');
    expect(pop.textContent).toContain('کسٹم آسمان');
    expect(pop.textContent).toContain('عالمی گھڑی');
    ctrl.destroy();

    const arHost = document.createElement('div');
    document.body.appendChild(arHost);
    const arCtrl = mountSkyClock(arHost, {
      storagePrefix: null,
      manageDocument: false,
      locale: 'ar',
    });
    expect(arHost.querySelector<HTMLElement>('.sc-root')?.dir).toBe('rtl');
    arCtrl.destroy();
  });

  it('supports storageKeys overrides, clock format sync hooks, and layered sky depth SVGs', () => {
    localStorage.setItem('custom-theme-key', 'dark');
    localStorage.setItem('custom-fmt-key', '24');

    const host = document.createElement('div');
    document.body.appendChild(host);
    const formats: string[] = [];
    const domEvents: string[] = [];
    host.addEventListener('skyclock:format', (e) => {
      domEvents.push((e as CustomEvent<{ format: string }>).detail.format);
    });

    const ctrl = mountSkyClock(host, {
      storagePrefix: 'mig',
      storageKeys: {
        theme: 'custom-theme-key',
        daylight: 'custom-dyn-key',
        tab: 'custom-tab-key',
        clockFormat: 'custom-fmt-key',
      },
      manageDocument: false,
      onClockFormatChange: (fmt) => formats.push(fmt),
    });

    expect(ctrl.getMode()).toBe('dark');
    expect(ctrl.getClockFormat()).toBe('24');

    // Programmatic update does not notify host callback (avoids feedback loops)
    ctrl.setClockFormat('12');
    expect(ctrl.getClockFormat()).toBe('12');
    expect(localStorage.getItem('custom-fmt-key')).toBe('12');
    expect(formats).toEqual([]);

    ctrl.open('sky');
    const pop = document.querySelector<HTMLElement>('.sc-popover')!;
    const svg = pop.querySelector<SVGSVGElement>('.sc-sky-svg')!;
    expect(svg.querySelector('.sc-haze')).not.toBeNull();
    expect(svg.querySelectorAll('linearGradient').length).toBeGreaterThanOrEqual(5); // sky + haze + 3 hills
    const cloudPaths = new Set([...svg.querySelectorAll('.sc-cloud')].map((p) => p.getAttribute('d')));
    expect(cloudPaths.size).toBe(3);

    // User click toggles format and notifies both callback and DOM event
    pop.querySelector<HTMLButtonElement>('[data-fmt="24"]')?.click();
    expect(ctrl.getClockFormat()).toBe('24');
    expect(localStorage.getItem('custom-fmt-key')).toBe('24');
    expect(formats).toEqual(['24']);
    expect(domEvents).toEqual(['24']);

    ctrl.destroy();
  });
});

it('keeps storage disabled with custom keys and handles invalid locale tags', () => {
  const host = document.createElement('div');
  document.body.append(host);
  localStorage.clear();
  const ctrl = mountSkyClock(host, { locale: 'en_US', storagePrefix: null, storageKeys: { theme: 'demo-only' } });
  ctrl.setMode('dark');
  ctrl.setClockFormat('24');
  expect(localStorage.length).toBe(0);
  expect(host.querySelector('.sc-root')?.getAttribute('lang')).toBe('en-US');
  ctrl.destroy();
  host.remove();
});

it('keeps an open storage-free widget on the same mode and tab when localized', () => {
  const el = document.createElement('sky-clock') as SkyClockElement;
  el.setAttribute('storage-prefix', 'none');
  document.body.append(el);
  el.setMode('dark');
  el.setClockFormat('24');
  el.open('world');
  el.setAttribute('locale','ur');
  expect(el.getMode()).toBe('dark');
  expect(el.getClockFormat()).toBe('24');
  expect(document.querySelector('.sc-popover:not([hidden]) [data-sktab=world]')?.getAttribute('aria-selected')).toBe('true');
  el.remove();
});

it('shows no solar disc or arc during Tromsø polar night', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-01T11:30:00+01:00'));
  const host = document.createElement('div');
  document.body.append(host);
  const ctrl = mountSkyClock(host, {
    location: { name: 'Tromsø', lat: 69.65, lng: 18.96, tz: 'Europe/Oslo' },
    storagePrefix: null, defaultMode: 'dynamic', manageDocument: false,
  });
  try {
    ctrl.open();
    const pop = document.querySelector('.sc-popover:not([hidden])')!;
    expect(pop.querySelector('.sc-next')?.textContent).toContain('Polar night');
    expect(pop.querySelector<SVGElement>('.sc-sun')?.style.opacity).toBe('0');
    expect(pop.querySelector('.sc-sarc')?.getAttribute('d')).toBe('');
    expect(ctrl.getResolvedTheme()).toBe('dark');
  } finally {
    ctrl.destroy();
    host.remove();
    vi.useRealTimers();
  }
});
