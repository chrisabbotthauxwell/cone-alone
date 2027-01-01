// Handling: forgiveness and weight. These are the things a player notices first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim, run, floor, IDLE } from './helpers.js';
import { STEP } from '../src/sim/sim.js';

const F = { mx: 0, mz: -1 };
const BACK = { mx: 0, mz: 1 };
const fresh = (level) => {
  const sim = makeSim(level);
  run(sim, 0.5);
  sim.drainEvents();
  return sim;
};
const until = (sim, input, done) => { for (let i = 0; i < 300 && !done(); i++) sim.step(input); };
const hops = (sim) => sim.drainEvents().filter((e) => e.type === 'hop' || e.type === 'perfect').length;
const ledge = { solids: [floor({ p: [0, -0.5, 0], s: [20, 1, 4] }), floor({ p: [0, -6, 0] })] };

test('hop pressed just before landing still happens', () => {
  const sim = fresh();
  run(sim, 0.5, { ...IDLE, jump: true });
  run(sim, STEP * 2);
  until(sim, IDLE, () => sim.cone.vel.y < 0 && sim.cone.pos.y < 0.45);
  assert.ok(!sim.cone.grounded, 'test must press while airborne');
  sim.drainEvents();
  run(sim, 0.05, { ...IDLE, jump: true });
  run(sim, 0.4);
  assert.equal(hops(sim), 1);
});

const runOffEdge = () => {
  const sim = fresh(ledge);
  run(sim, 0.45, F);
  until(sim, { ...F, jump: true }, () => !sim.cone.grounded);
  sim.drainEvents();
  return sim;
};

test('releasing slightly late off a ledge still hops', () => {
  const sim = runOffEdge();
  run(sim, 0.08, { ...F, jump: true });
  run(sim, 0.2, F);
  assert.equal(hops(sim), 1);
});

test('a coil held past a ledge springs by itself', () => {
  const sim = runOffEdge();
  run(sim, 0.4, { ...F, jump: true });
  assert.equal(hops(sim), 1);
});

test('coiling slows the waddle, and release gives the speed back', () => {
  const sim = fresh();
  run(sim, 2, F);
  const cruising = -sim.cone.vel.z;
  run(sim, 0.45, { ...F, jump: true });
  assert.ok(-sim.cone.vel.z < cruising * 0.75, `coiled at ${-sim.cone.vel.z}`);
  run(sim, STEP * 2, F);
  assert.ok(-sim.cone.vel.z > cruising + 1, `leapt at ${-sim.cone.vel.z}`);
});

test('doubling back costs momentum; a sideways turn does not', () => {
  const reversing = fresh();
  run(reversing, 2, F);
  run(reversing, 0.3, BACK);
  assert.ok(reversing.cone.momentum < 0.5, `momentum ${reversing.cone.momentum}`);

  const turning = fresh();
  run(turning, 2, F);
  run(turning, 0.3, { mx: 1, mz: 0 });
  assert.ok(turning.cone.momentum > 0.95, `momentum ${turning.cone.momentum}`);
});
