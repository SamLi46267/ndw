import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';

const code = readFileSync(new URL('../js/analytics.js', import.meta.url), 'utf8');
const fixtureId = 'abcdef0123456789abcdef0123456789';
const consentKey = 'ndw-cloudflare-analytics-consent:' + fixtureId;

function fixture({ id = fixtureId, consent = false, online = true, storageFails = false } = {}) {
  const scripts = [];
  const listeners = {};
  const storage = new Map(consent ? [[consentKey, '1']] : []);
  const window = {
    __require: () => ({ cloudflareWebAnalyticsToken: id }),
    navigator: { onLine: online },
    document: {
      createElement: () => ({ remove() { this.removed = true; }, setAttribute(name, value) { this[name] = value; } }),
      head: { appendChild(script) { scripts.push(script); } }
    },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem(key, value) {
        if (storageFails) throw Error('Storage unavailable');
        storage.set(key, value);
      }
    },
    location: { reload() { this.reloads = (this.reloads || 0) + 1; } },
    addEventListener(name, handler) { listeners[name] = handler; }
  };
  vm.runInNewContext(code, { window });
  return { window, scripts, storage, listeners, analytics: window.NDAnalytics };
}

test('an absent or invalid site ID never loads analytics', () => {
  for (const id of ['', 'not-a-site-id', fixtureId + '&unsafe=true']) {
    const f = fixture({ id, consent: true });
    assert.equal(f.analytics.configured, false);
    assert.equal(f.analytics.setConsent(true), false);
    assert.equal(f.scripts.length, 0);
  }
});

test('a valid site ID waits for consent and disables SPA measurement before asynchronous load', () => {
  const f = fixture();
  assert.equal(f.scripts.length, 0);
  assert(f.analytics.setConsent(true));
  assert.equal(f.storage.get(consentKey), '1');
  assert.equal(f.scripts.length, 1);
  assert.equal(f.scripts[0].src, 'https://static.cloudflareinsights.com/beacon.min.js');
  assert.equal(f.scripts[0].async, true);
  assert.equal(f.scripts[0].referrerPolicy, 'no-referrer');
  assert.equal(f.scripts[0].type, 'module');
  assert.deepEqual(JSON.parse(f.scripts[0]['data-cf-beacon']), { token: fixtureId, spa: false });
  f.listeners.online();
  assert.equal(f.scripts.length, 1);
});

test('offline startup waits until online and a failed script is not retried', () => {
  const f = fixture({ consent: true, online: false });
  assert.equal(f.scripts.length, 0);
  f.window.navigator.onLine = true;
  f.listeners.online();
  assert.equal(f.scripts.length, 1);
  f.scripts[0].onerror();
  assert(f.scripts[0].removed);
  f.listeners.online();
  assert.equal(f.scripts.length, 1);
});

test('withdrawal reloads without tracking and consent storage failure does not enable tracking', () => {
  const f = fixture({ consent: true });
  assert(f.analytics.setConsent(false));
  assert.equal(f.storage.get(consentKey), '0');
  assert.equal(f.analytics.enabled(), false);
  assert.equal(f.window.location.reloads, 1);
  const blocked = fixture({ storageFails: true });
  assert.equal(blocked.analytics.setConsent(true), false);
  assert.equal(blocked.scripts.length, 0);
});

test('cross-tab storage opt-out removes active beacon and reloads, ignoring unrelated keys', () => {
  const f = fixture({ consent: true });
  f.window.__cfBeacon = { active: true };
  assert.equal(f.scripts.length, 1);

  // Unrelated storage key change does nothing.
  f.listeners.storage({ key: 'other_key', newValue: 'x', storageArea: f.window.localStorage });
  assert.equal(f.analytics.enabled(), true);
  assert.equal(f.scripts[0].removed, undefined);
  assert.equal(f.window.location.reloads || 0, 0);

  // Another tab declines analytics.
  f.storage.set(consentKey, '0');
  f.listeners.storage({ key: consentKey, newValue: '0', storageArea: f.window.localStorage });
  assert.equal(f.analytics.enabled(), false);
  assert.equal(f.scripts[0].removed, true);
  assert.equal('__cfBeacon' in f.window, false);
  assert.equal(f.window.location.reloads, 1);

  // Subsequent online event must not restart analytics after withdrawal.
  f.listeners.online();
  assert.equal(f.scripts.length, 1);

  // Clearing localStorage (key === null) in another tab also stops active tracking.
  const f2 = fixture({ consent: true });
  f2.storage.clear();
  f2.listeners.storage({ key: null, storageArea: f2.window.localStorage });
  assert.equal(f2.analytics.enabled(), false);
  assert.equal(f2.scripts[0].removed, true);
  assert.equal(f2.window.location.reloads, 1);
});

test('reconnect rechecks stored consent before loading analytics on online event', () => {
  const f = fixture({ consent: true, online: false });
  assert.equal(f.scripts.length, 0);
  // Simulate consent withdrawn before coming online (even without a storage event delivered).
  f.storage.set(consentKey, '0');
  f.window.navigator.onLine = true;
  f.listeners.online();
  assert.equal(f.analytics.enabled(), false);
  assert.equal(f.scripts.length, 0);
});
