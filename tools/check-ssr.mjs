// Import the built public entry points outside jsdom, as a server renderer does.
import assert from 'node:assert/strict';
import {
  mountSkyClock,
  getLocalePack,
  SkyClockElement,
  getSkySnapshot,
  applyStoredTheme,
} from 'skyclock';
import { SkyClockElement as ElementEntry, defineSkyClock } from 'skyclock/element';
import 'skyclock/locales/ur';
import 'skyclock/locales';

assert.equal(typeof mountSkyClock, 'function');
assert.equal(SkyClockElement, ElementEntry);
assert.equal(typeof getSkySnapshot, 'function');
assert.equal(getLocalePack('ur')?.dir, 'rtl');
assert.equal(getLocalePack('ar')?.dir, 'rtl');
assert.doesNotThrow(() => defineSkyClock());
assert.doesNotThrow(() => applyStoredTheme({ storagePrefix: null }));
