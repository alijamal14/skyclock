// Import the built public entry points outside jsdom, as a server renderer does.
import assert from 'node:assert/strict';
import { SkyClockElement, getSkySnapshot, applyStoredTheme } from 'skyclock';
import { SkyClockElement as ElementEntry, defineSkyClock } from 'skyclock/element';

assert.equal(SkyClockElement, ElementEntry);
assert.equal(typeof getSkySnapshot, 'function');
assert.doesNotThrow(() => defineSkyClock());
assert.doesNotThrow(() => applyStoredTheme({ storagePrefix: null }));
