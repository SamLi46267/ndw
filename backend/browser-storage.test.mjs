import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('the in-memory storage fallback lists cache keys and preserves JSON value semantics', () => {
  const context = { window: {} };
  Object.defineProperty(context, 'localStorage', {
    get() { throw Error('Storage disabled'); }
  });
  vm.runInNewContext(readFileSync(new URL('../js/shim.js', import.meta.url), 'utf8'), context);
  const { wx } = context.window;
  const key = 'alerts_cache_example';
  const warning = { severity: 'red' };
  wx.setStorageSync(key, warning);
  warning.severity = 'blue';
  assert.equal(wx.getStorageSync(key).severity, 'red');
  assert.ok(wx.getStorageInfoSync().keys.includes(key));
  wx.removeStorageSync(key);
  assert.equal(wx.getStorageSync(key), '');
  assert.ok(!wx.getStorageInfoSync().keys.includes(key));
});
