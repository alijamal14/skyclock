import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountSkyClock } from '../../src/skyclock';
import { defineSkyClock, type SkyClockElement } from '../../src/element';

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
});
