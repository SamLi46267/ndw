import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const THREE = createRequire(import.meta.url)('../js/three.min.js');
const sandbox = { module: { exports: {} }, THREE };
runInNewContext(readFileSync(new URL('../js/games.js', import.meta.url), 'utf8'), sandbox);
const { fitPyroCamera, fitAquaCamera, pyroConfig, aquaConfig } = sandbox.module.exports;
const sizes = [[320, 310], [390, 650], [667, 274], [1024, 620], [1440, 900], [320, 560]];

function inView(camera, x, y, z, limit = 1) {
  const p = new THREE.Vector3(x, y, z).project(camera);
  assert.ok(Math.abs(p.x) <= limit && Math.abs(p.y) <= limit && Math.abs(p.z) < 1,
    'outside view at aspect ' + camera.aspect + ' for ' + [x,y,z] + ' projected to ' + p.toArray());
  return p;
}

test('all PyroGuard boards retain clearance and accurate tile picking across rotations', () => {
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ray = new THREE.Raycaster();
  for (let level = 1; level <= 7; level++) {
    const { n } = pyroConfig(level);
    const edge = n + 1;
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    camera.userData.boardHalfExtent = edge;
    for (const [w,h] of sizes) {
      camera.aspect = w / h;
      fitPyroCamera(camera, w, h);
      camera.updateMatrixWorld();
      for (const x of [-edge, edge]) {
        for (const z of [-edge, edge]) {
          for (const y of [-1.1, 2.82]) inView(camera, x, y, z, .926);
        }
      }
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const x = 2*c - n + 1, z = 2*r - n + 1;
          ray.setFromCamera(inView(camera, x, 0, z), camera);
          const hit = ray.ray.intersectPlane(plane, new THREE.Vector3());
          assert.ok(hit && Math.hypot(hit.x - x, hit.z - z) < 1e-6);
        }
      }
    }
  }
});

test('AquaSentry launcher deck and maximum target spread fit every stage', () => {
  const camera = new THREE.PerspectiveCamera(58, 1, .1, 400);
  for (const [w, h] of sizes) {
    camera.aspect = w/h;
    fitAquaCamera(camera);
    camera.updateMatrixWorld();
    for (const sign of [-1, 1]) {
      for (const z of [-.96, 2.17]) inView(camera, sign * 2.85, .05, z);
      for (let level = 1; level <= 7; level++) {
        const { spread, rangeMin, rangeMax } = aquaConfig(level);
        for (const distance of [rangeMin, rangeMax, Math.max(rangeMin, Math.min(spread / .52, rangeMax))]) {
          const x = Math.min(spread, distance * .52) + .65;
          for (const y of [-.25, 1.85]) inView(camera, sign * x, y, .4 - distance);
        }
      }
    }
  }
});
