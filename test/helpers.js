import { Sim, initPhysics, STEP } from '../src/sim/sim.js';

await initPhysics();

export const floor = (extra = {}) => ({ p: [0, -0.5, 0], s: [80, 1, 80], ...extra });

export function makeSim(level = {}, options) {
  return new Sim({ spawn: [0, 0, 0], solids: [floor()], ...level }, options);
}

export const IDLE = { mx: 0, mz: 0 };

/** Step for `seconds`, with a fixed input or an input function of elapsed time. */
export function run(sim, seconds, input = IDLE, each) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) {
    sim.step(typeof input === 'function' ? input(i * STEP) : input);
    each?.(sim, i * STEP);
  }
}

/** Hold jump for `hold` seconds, release, and report the highest the base got. */
export function hop(sim, hold, dir = IDLE) {
  run(sim, 0.5); // settle onto the floor first
  let apex = -Infinity;
  const track = (s) => { apex = Math.max(apex, s.cone.pos.y); };
  run(sim, hold, { ...dir, jump: true }, track);
  run(sim, 1.2, dir, track);
  return apex;
}
