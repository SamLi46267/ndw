import { verifyWarningPublication } from './publish-snapshot.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

// A previously cached warning snapshot can persist for the origin's
// 600-second cache lifetime even when a cache-busting query changes.
const retryDelays = [0, 5000, 15000, 30000, 60000, 120000, 180000, 240000];

export async function checkPublishedWarnings(deploymentUrl, expected, {
  fetchSnapshot = fetch, wait = sleep, reportRetry = () => {}
} = {}) {
  const base = new URL(deploymentUrl);
  // Pages may report HTTP for a custom domain even when its HTTPS endpoint works.
  if (base.protocol === 'http:') base.protocol = 'https:';
  if (base.protocol !== 'https:') throw Error('Expected HTTPS deployment URL');

  const url = new URL('public-data/warnings.json', base);
  let failure;
  for (const [index, delay] of retryDelays.entries()) {
    if (delay) {
      reportRetry(failure.message, delay);
      await wait(delay);
    }
    url.searchParams.set('health', Date.now() + '-' + index);
    try {
      const response = await fetchSnapshot(url, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw Error('Published snapshot returned HTTP ' + response.status);
      return verifyWarningPublication(await response.json(), expected);
    } catch (error) {
      failure = error;
    }
  }
  throw Error('Unable to verify the published warning snapshot after ' + retryDelays.length + ' attempts: ' +
    failure.message, { cause: failure });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const expected = process.argv[3] && JSON.parse(readFileSync(process.argv[3], 'utf8'));
  const health = await checkPublishedWarnings(process.argv[2], expected, {
    reportRetry: (reason, delay) => console.warn('Warning snapshot verification will retry in ' + delay / 1000 + 's. ' + reason)
  });
  console.log('Published snapshot healthy:', health);
}
