// Optional and punishing mechanics that the district routes do not depend on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim, run, floor, IDLE } from './helpers.js';

const types = (sim) => sim.drainEvents().map((e) => e.type);

test('a Roomba carries a cone standing on it', () => {
  const sim = makeSim({
    spawn: [0, 0.2, 0],
    entities: [{ type: 'mover', kind: 'roomba', r: 0.7, h: 0.18, speed: 1.6, path: [[0, 0, 0], [0, 0, -8]], offset: 0.6 }],
  });
  run(sim, 3.5);
  assert.ok(sim.cone.pos.z < -3, `carried to ${sim.cone.pos.z}`);
  assert.ok(sim.cone.upright);
});

test('riding a bus roof upright is pure luck', () => {
  const sim = makeSim({
    spawn: [0, 2, 0],
    entities: [{ type: 'lane', z: 0, from: -3, to: 40, speed: 6, kind: 'bus', count: 1 }],
  });
  run(sim, 2.5);
  assert.ok(types(sim).includes('pureluck'));
  assert.ok(sim.cone.pos.x > 5, `rode to ${sim.cone.pos.x}`);
  assert.ok(sim.cone.upright);
});

const guarded = (extra = []) => makeSim({
  entities: [{ type: 'cleaner', p: [4, 0, 0], yaw: -Math.PI / 2, sweep: 0, period: 7, range: 9, fov: 1.2 }, ...extra],
});

test('the cleaner catches a moving cone', () => {
  const sim = guarded();
  run(sim, 2, { mx: 0, mz: -1 });
  assert.ok(types(sim).includes('caught'));
});

test('the cleaner ignores a cone that stands still', () => {
  const sim = guarded();
  run(sim, 4);
  assert.ok(!types(sim).includes('caught'));
});

test('a disguised cone can stroll past the cleaner', () => {
  const sim = guarded([{ type: 'stack', p: [0, 0, 0] }]);
  run(sim, 0.5);
  run(sim, 2, { mx: 0, mz: -1 });
  assert.ok(!types(sim).includes('caught'));
});

test('a gust shoves a walking cone far more than a still one', () => {
  const drift = (input) => {
    const sim = makeSim({
      solids: [floor()],
      winds: [{ p: [0, 1, 0], s: [40, 4, 40], force: [26, 0], period: 10, duty: 8, offset: 8 }],
    });
    run(sim, 2); // calm: settle in
    run(sim, 2, input);
    return sim.cone.pos.x;
  };
  assert.ok(drift({ mx: 0, mz: -1 }) > 3 * Math.max(0.1, drift(IDLE)));
});
