import { upOf } from '../src/sim/cone.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim, run, hop, floor, IDLE } from './helpers.js';

const settle = (sim) => run(sim, 0.5);

test('an idle cone stands upright and does not creep', () => {
  const sim = makeSim();
  run(sim, 3);
  assert.ok(sim.cone.upright);
  assert.ok(sim.cone.grounded);
  assert.ok(Math.hypot(sim.cone.pos.x, sim.cone.pos.z) < 0.05);
  assert.ok(sim.cone.still);
});

test('walking builds momentum and stays upright', () => {
  const sim = makeSim();
  settle(sim);
  const speed = () => -sim.cone.vel.z;
  run(sim, 0.3, { mx: 0, mz: -1 });
  const early = speed();
  run(sim, 1.5, { mx: 0, mz: -1 });
  const late = speed();
  assert.ok(early > 1.4 && early < 3, `early ${early}`);
  assert.ok(late > 3.8, `late ${late}`);
  assert.ok(sim.cone.upright);
});

test('a tap hops a curb and a charged hop clears a crate', () => {
  const tap = hop(makeSim(), 0.05);
  const full = hop(makeSim(), 0.7);
  assert.ok(tap > 0.5 && tap < 0.9, `tap ${tap}`);
  assert.ok(full > 1.4 && full < 2, `full ${full}`);
});

test('a flat landing thwumps', () => {
  const sim = makeSim();
  settle(sim);
  sim.drainEvents();
  hop(sim, 0.6);
  const types = sim.drainEvents().map((e) => e.type);
  assert.ok(types.includes('hop'), types.join());
  assert.ok(types.includes('thwump'), types.join());
  assert.ok(sim.cone.upright);
});

test('flopping tips it over; hop flips it back up', () => {
  const sim = makeSim();
  settle(sim);
  run(sim, 0.05, { ...IDLE, flop: true });
  run(sim, 1.5);
  assert.ok(sim.cone.upY < 0.5, `should be on its side, upY ${sim.cone.upY}`);
  run(sim, 0.05, { ...IDLE, jump: true });
  run(sim, 1.5);
  assert.ok(sim.cone.upY > 0.9, `should be upright, upY ${sim.cone.upY}`);
});

test('on its side it rolls under a gap that an upright cone cannot pass', () => {
  const gate = { p: [0, 1.28, -3], s: [4, 1.2, 0.3], limbo: true }; // clearance 0.68
  const upright = makeSim({ solids: [floor(), gate] });
  run(upright, 3, { mx: 0, mz: -1 });
  assert.ok(upright.cone.pos.z > -3, `blocked, z ${upright.cone.pos.z}`);

  const rolling = makeSim({ solids: [floor(), gate] });
  settle(rolling);
  run(rolling, 0.05, { mx: 0, mz: -1, flop: true });
  run(rolling, 3, { mx: 0, mz: -1 });
  assert.ok(rolling.cone.pos.z < -3.6, `through, z ${rolling.cone.pos.z}`);
});

test('pushing a flopped cone rolls its foot to the front, then drags it straight', () => {
  for (const side of [1, -1]) {
    const sim = makeSim();
    settle(sim);
    run(sim, 0.05, { mx: 0, mz: -1, side, flop: true });
    run(sim, 3, { mx: 0, mz: -1 }); // round, swing and settle
    const from = { x: sim.cone.pos.x, z: sim.cone.pos.z };
    assert.ok(from.x * side > 0.8, `curved to side ${side}, x ${from.x}`);
    run(sim, 3, { mx: 0, mz: -1 });
    const u = upOf(sim.cone.rot);
    assert.ok(u.z > 0.85, `tip trails behind, ${u.z}`);
    assert.ok(Math.abs(sim.cone.pos.x - from.x) < 0.3, `straight, drifted ${sim.cone.pos.x - from.x}`);
    const hauled = from.z - sim.cone.pos.z;
    assert.ok(hauled > 3 && hauled < 6, `hauled ${hauled}`);

    // Letting go stops it; pushing back the way it came rolls the foot round again.
    run(sim, 1);
    const rest = sim.cone.pos.z;
    run(sim, 1);
    assert.ok(Math.abs(sim.cone.pos.z - rest) < 0.1, 'at rest');
    run(sim, 4, { mx: 0, mz: 1 });
    assert.ok(upOf(sim.cone.rot).z < -0.85, 'foot leads the new way');
    assert.ok(sim.cone.pos.z > rest + 1, `came back to ${sim.cone.pos.z}`);
  }
});

test('the tip swings past the straight, rolls back, and settles', () => {
  const sim = makeSim();
  settle(sim);
  run(sim, 0.05, { mx: 0, mz: -1, flop: true });
  const past = []; // radians beyond trailing straight behind (tip-right flop)
  run(sim, 6, { mx: 0, mz: -1 }, (s) => {
    const u = upOf(s.cone.rot);
    past.push(Math.atan2(-u.x, u.z));
  });
  const peak = Math.max(...past);
  const after = past.slice(past.indexOf(peak));
  assert.ok(peak > 0.2 && peak < 0.6, `overshoot ${peak}`);
  assert.ok(Math.min(...after) < -0.05, `rolls back the other way, ${Math.min(...after)}`);
  assert.ok(past.slice(-60).every((a) => Math.abs(a) < 0.05), 'settled');
});

// A block 1.1m above the floor, its far edge at z = -2.
const ledge = [{ p: [0, -0.5, 0], s: [6, 1, 4] }, { p: [0, -1.6, 0], s: [80, 1, 80] }];

test('it topples once more than half is over an edge, faster the further over', () => {
  const secondsToLean = (past) => {
    const sim = makeSim({ spawn: [0, 0, -2 - past], solids: ledge });
    let at = Infinity;
    run(sim, 2, IDLE, (s, t) => { if (at === Infinity && s.cone.upY < 0.87) at = t; });
    return at;
  };
  assert.equal(secondsToLean(-0.04), Infinity, 'mostly on: stays put');
  const barely = secondsToLean(0.01), well = secondsToLean(0.08), far = secondsToLean(0.2);
  assert.ok(barely < 1, `barely over still goes, ${barely}`);
  assert.ok(barely > well && well > far, `${barely} ${well} ${far}`);
});

test('walking off a block topples it; stepping off a kerb does not', () => {
  const walkOff = (solids) => {
    const sim = makeSim({ spawn: [0, 0, -0.6], solids });
    run(sim, 0.4);
    run(sim, 2.5, { mx: 0, mz: -0.7 });
    return sim.cone.upY;
  };
  assert.ok(walkOff(ledge) < 0.5, 'lands on its side');
  assert.ok(walkOff([ledge[0], { p: [0, -0.8, 0], s: [80, 1, 80] }]) > 0.9, 'takes a 0.3m kerb');
});

test('with nothing pushing it, a flopped cone coasts along its curve', () => {
  const sim = makeSim();
  settle(sim);
  run(sim, 0.5, { mx: 0, mz: -1 });
  run(sim, 0.05, { mx: 0, mz: -1, flop: true });
  run(sim, 3);
  assert.ok(sim.cone.pos.x > 0.2, `curved, x ${sim.cone.pos.x}`);
});

test('a cone on its side rolls downhill by itself', () => {
  const slope = { p: [0, -0.5, 0], s: [20, 1, 40], r: [-0.25, 0, 0] }; // falls towards -z
  const sim = makeSim({ spawn: [0, 0.4, 0], solids: [slope] });
  run(sim, 0.4);
  run(sim, 0.05, { ...IDLE, flop: true });
  const z = sim.cone.pos.z;
  run(sim, 1.5);
  assert.ok(Math.hypot(sim.cone.pos.x, sim.cone.pos.z - z) > 1.5, `moved to ${sim.cone.pos.x}, ${sim.cone.pos.z}`);
});

test('polished floors are slippery', () => {
  const slideAfterRelease = (slick) => {
    const sim = makeSim({ solids: [floor({ slick })] });
    settle(sim);
    run(sim, 2.5, { mx: 0, mz: -1 });
    const z = sim.cone.pos.z;
    run(sim, 1);
    return z - sim.cone.pos.z;
  };
  assert.ok(slideAfterRelease(false) < 0.6);
  assert.ok(slideAfterRelease(true) > 1.8);
});

test('falling in water respawns at the checkpoint', () => {
  const sim = makeSim({
    solids: [floor({ p: [0, -0.5, 0], s: [6, 1, 6] })],
    water: [{ p: [0, -1.5, -8], s: [20, 1.4, 10] }],
  });
  settle(sim);
  run(sim, 6, { mx: 0, mz: -1 });
  const types = sim.drainEvents().map((e) => e.type);
  assert.ok(types.includes('splash') && types.includes('respawn'), types.join());
});
