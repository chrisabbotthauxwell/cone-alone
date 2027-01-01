// The cones differ, but the smaller one must not get anywhere the classic cannot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim, run, floor, IDLE } from './helpers.js';
import { PROFILES } from '../src/sim/profiles.js';

const F = { mx: 0, mz: -1 };
const with_ = (cone, level = {}) => {
  const sim = makeSim(level, { cone });
  run(sim, 0.5);
  return sim;
};

/** Run up for `runUp` seconds, coil fully, release, and report the flight. */
function leap(cone, runUp, dir = F) {
  const sim = with_(cone);
  run(sim, runUp, dir);
  run(sim, 0.5, { ...dir, jump: true });
  const from = sim.cone.pos.z;
  let apex = 0, reach = null;
  run(sim, 1.5, dir, (s) => {
    apex = Math.max(apex, s.cone.pos.y);
    if (reach === null && apex > 0.5 && s.cone.pos.y < 0.1) reach = from - s.cone.pos.z;
  });
  return { apex, reach };
}

/** A second hop timed to the landing of the first, which gets the bonus. */
function perfectHop(cone) {
  const sim = with_(cone);
  run(sim, 0.5, { ...IDLE, jump: true });
  run(sim, 0.1);
  for (let i = 0; i < 200 && !sim.cone.grounded; i++) sim.step(IDLE);
  sim.drainEvents();
  run(sim, 0.46, { ...IDLE, jump: true });
  let apex = 0;
  run(sim, 1.5, IDLE, (s) => { apex = Math.max(apex, s.cone.pos.y); });
  return { apex, perfect: sim.drainEvents().some((e) => e.type === 'perfect') };
}

test('the safety cone is quicker on the ground', () => {
  const speed = (cone) => { const sim = with_(cone); run(sim, 2.5, F); return -sim.cone.vel.z; };
  assert.ok(speed('safety') > speed('classic') * 1.1);
});

for (const cone of ['safety', 'nowaiting']) {
  test(`the ${cone} cone hops no higher and no further than the classic`, () => {
    for (const runUp of [0, 0.4, 1, 2.5]) {
      const a = leap('classic', runUp), b = leap(cone, runUp);
      assert.ok(b.apex < a.apex + 0.03, `run-up ${runUp}: apex ${b.apex} against ${a.apex}`);
      assert.ok(b.reach < a.reach + 0.05, `run-up ${runUp}: reach ${b.reach} against ${a.reach}`);
    }
    const a = perfectHop('classic'), b = perfectHop(cone);
    assert.ok(a.perfect && b.perfect, 'the test must land the timing');
    assert.ok(b.apex < a.apex + 0.03, `${b.apex} against ${a.apex}`);
  });
}

test('running off a drop carries it no further', () => {
  const ledge = { spawn: [0, 3, 0], solids: [floor({ p: [0, 2.5, 0], s: [20, 1, 12] }), floor()] };
  const landing = (cone) => {
    const sim = with_(cone, ledge);
    let z = null;
    run(sim, 4, F, (s) => { if (z === null && s.cone.pos.y < 0.4) z = s.cone.pos.z; });
    return -z;
  };
  assert.ok(landing('safety') < landing('classic') + 0.05, `${landing('safety')} against ${landing('classic')}`);
});

test('it is still too tall to walk under the garage door', () => {
  const door = { p: [0, 1.49, -2], s: [12, 1.62, 0.2], limbo: true }; // the one in the Suburbs
  const sim = with_('safety', { solids: [floor(), door] });
  run(sim, 3, F);
  assert.ok(sim.cone.pos.z > -2, `got to ${sim.cone.pos.z}`);
  assert.ok(PROFILES.safety.height > 0.68);
});

test('hazards and wind throw it further', () => {
  const thrown = (cone) => {
    const sim = with_(cone);
    sim.cone.knock(4, 4, 0);
    run(sim, 2.5);
    return sim.cone.pos.x;
  };
  assert.ok(thrown('safety') > thrown('classic') + 0.2, `${thrown('safety')} against ${thrown('classic')}`);

  const blown = (cone) => {
    const wind = { p: [0, 1, 0], s: [40, 4, 10], force: [6, 0], period: 100, duty: 100 };
    const sim = makeSim({ winds: [wind] }, { cone });
    run(sim, 1, F);
    return sim.cone.pos.x;
  };
  assert.ok(blown('safety') > blown('classic') * 1.1, `${blown('safety')} against ${blown('classic')}`);
});

test('the three-sided cone lurches round foot first, then drags', () => {
  const sim = with_('nowaiting');
  run(sim, 0.05, { ...F, flop: true });
  run(sim, 1.2);
  const from = sim.cone.pos.z;
  let lurches = 0;
  run(sim, 3, F, (s) => { if (s.cone.lurched) { s.cone.lurched = false; lurches++; } });
  assert.ok(lurches >= 2, `${lurches} lurches`);
  assert.ok(sim.cone.dragging, 'should be hauling by now');
  assert.ok(sim.cone.pos.z < from - 2, `only got from ${from} to ${sim.cone.pos.z}`);

  run(sim, 1);
  const rest = sim.cone.pos.z;
  run(sim, 1);
  assert.ok(Math.abs(sim.cone.pos.z - rest) < 0.01, 'stays on its face when let go');
});

test('each lurch rises slower than it falls, and momentum makes the next one quicker', () => {
  const sim = with_('nowaiting');
  run(sim, 0.05, { ...F, flop: true });
  run(sim, 1.2);
  const lurches = new Map(); // heave -> steps spent rising and falling
  run(sim, 4, { mx: 0, mz: 1 }, (s) => { // pushing back gives a longer turn
    const h = s.cone.heave;
    if (!h) return;
    const n = lurches.get(h) ?? { up: 0, down: 0 };
    n[h.turned < h.angle / 2 ? 'up' : 'down']++;
    lurches.set(h, n);
  });
  const beats = [...lurches.values()];
  assert.ok(beats.length >= 3, `${beats.length} lurches`);
  for (const b of beats) assert.ok(b.up > b.down, `rose for ${b.up} steps, fell for ${b.down}`);
  const length = (b) => b.up + b.down;
  assert.ok(length(beats[1]) < length(beats[0]) && length(beats[2]) < length(beats[1]), beats.map(length).join());
});

test('into the drag, the three-sided point swings past straight and settles', () => {
  const sim = with_('nowaiting');
  run(sim, 0.05, { ...F, flop: true });
  run(sim, 1.2);
  const back = { mx: 0, mz: 1 };
  const off = []; // radians the point is off trailing straight behind the push
  run(sim, 7, back, (s) => {
    const q = s.cone.rot;
    if (s.cone.dragging) off.push(Math.atan2(2 * (q.x * q.y - q.w * q.z), -2 * (q.y * q.z + q.w * q.x)));
  });
  const settled = Math.abs(off.at(-1));
  const sides = [Math.max(...off), -Math.min(...off)].sort(); // either way round
  assert.ok(sides[1] > 0.2 && sides[0] > 0.05, `swung ${sides.join(' one way, ')} the other`);
  assert.ok(settled < 0.05, `ends ${settled} off`);
});
