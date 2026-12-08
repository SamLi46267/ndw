import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPublishedWarnings } from './check-published.mjs';

const now = Date.now();
const route = '/alerts/v1/101010100.json';
const snapshot = (generatedAt, checkedAt = generatedAt) => ({
  version: 1, generatedAt, entries: { [route]: { checkedAt, data: [] } }
});

test('verification waits through cache delays and accepts only the exact staged snapshot', async () => {
  const staged = snapshot(now);
  const previous = snapshot(now - 7200000);
  const values = [snapshot(now - 25200000), previous, previous, previous, previous, previous, previous, staged];
  const requests = [];
  const delays = [];
  const health = await checkPublishedWarnings('http://example.test/', staged, {
    fetchSnapshot(url) {
      assert.equal(url.origin, 'https://example.test');
      assert.equal(url.pathname, '/public-data/warnings.json');
      requests.push(url.searchParams.get('health'));
      return Response.json(values.shift());
    },
    wait(delay) { delays.push(delay); }
  });
  assert.deepEqual(health, { cities: 1, fresh: 1 });
  assert.equal(new Set(requests).size, 8);
  assert.ok(delays.reduce((total, delay) => total + delay, 0) > 600000);
});

test('verification exhausts its retry budget on a healthy but different snapshot', async () => {
  const staged = snapshot(now);
  let requests = 0;
  await assert.rejects(checkPublishedWarnings('https://example.test/', staged, {
    fetchSnapshot() {
      requests++;
      return Response.json(snapshot(now - 1000));
    },
    wait() {}
  }), /8 attempts.*not served the staged warning snapshot/);
  assert.equal(requests, 8);
});
