import { beforeEach, describe, expect, it } from 'vitest';
import { applyStoredTheme } from '../../src/theme';

describe('theme & FOUC bootstrap', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-theme-pref');
    document.documentElement.classList.remove('dark');
  });

  it('applies stored dark theme and toggles .dark class synchronously', () => {
    localStorage.setItem('skyclock:theme', 'dark');
    const result = applyStoredTheme();
    expect(result).toEqual({ mode: 'dark', resolved: 'dark' });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.themePref).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('applies stored light theme and removes .dark class', () => {
    document.documentElement.classList.add('dark');
    localStorage.setItem('skyclock:theme', 'light');
    const result = applyStoredTheme();
    expect(result).toEqual({ mode: 'light', resolved: 'light' });
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('respects custom storageKey and defaultMode when storage is empty', () => {
    const result = applyStoredTheme({ storageKey: 'my-app-theme', defaultMode: 'dark' });
    expect(result).toEqual({ mode: 'dark', resolved: 'dark' });
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('resolves dynamic mode cleanly using stored location', () => {
    localStorage.setItem('skyclock:theme', 'dynamic');
    localStorage.setItem('skyclock:loc', JSON.stringify({ name: 'London', lat: 51.51, lng: -0.13 }));
    const result = applyStoredTheme();
    expect(result.mode).toBe('dynamic');
    expect(['light', 'dark']).toContain(result.resolved);
  });
});
