// A scripted player. It only ever produces the same inputs a person can.
import { STEP } from '../src/sim/sim.js';
import { TUNE } from '../src/sim/cone.js';

const IDLE = { mx: 0, mz: 0 };

export class Bot {
  constructor(sim, { log = false } = {}) {
    this.sim = sim;
    this.log = log;
    this.trace = [];
  }

  get p() { return this.sim.cone.pos; }

  toward(x, z, slow = 0.9) {
    if (typeof x === 'function') x = x();
    const dx = x - this.p.x, dz = z - this.p.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return { ...IDLE, d };
    const m = Math.max(0.35, Math.min(1, d / slow));
    return { mx: (dx / d) * m, mz: (dz / d) * m, d };
  }

  tick(input) {
    this.sim.step(input);
    for (const e of this.sim.drainEvents()) this.trace.push({ t: this.sim.time, type: e.type, x: this.p.x, y: this.p.y, z: this.p.z });
  }

  /** Step until `done()`; give up after `limit` seconds. Returns false on timeout or respawn. */
  until(done, input, limit) {
    const deaths = this.sim.respawns;
    for (let t = 0; t < limit; t += STEP) {
      if (done()) return true;
      this.tick(typeof input === 'function' ? input() : input);
      if (this.sim.respawns !== deaths) return false;
    }
    return done();
  }

  walk(x, z, { tol = 0.35, limit = 12, slow } = {}) {
    return this.until(() => this.sim.done || this.toward(x, z).d < tol, () => this.toward(x, z, slow), limit);
  }

  wait(seconds) { return this.until(() => false, IDLE, seconds) || true; }
  waitFor(cond, limit = 30) { return this.until(cond, IDLE, limit); }
  stand(limit = 4) { return this.until(() => this.sim.cone.still, IDLE, limit); }

  ding() {
    this.tick({ ...IDLE, ding: true });
    this.tick(IDLE);
  }

  /** Charge for `charge` (0..1) while steering at the landing spot, release, ride it down. */
  hop(x, z, { charge = 1, glide = false, limit = 5, run = true } = {}) {
    const deaths = this.sim.respawns;
    if (!run) this.stand(2); // settle first so the hop starts from rest
    const hold = Math.max(2, Math.round((charge * TUNE.chargeTime) / STEP) + 1);
    for (let i = 0; i < hold; i++) {
      const s = this.toward(x, z, 0.6);
      this.tick({ mx: run ? s.mx : 0, mz: run ? s.mz : 0, jump: true });
    }
    this.tick({ ...this.toward(x, z, 0.6), jump: false });
    let air = 0;
    const ok = this.until(
      () => air > 12 && this.sim.cone.grounded,
      () => {
        air++;
        const s = this.toward(x, z, 0.8);
        if (s.d < 0.25) return { ...IDLE, jump: glide };
        return { mx: s.mx, mz: s.mz, jump: glide && air > 8 };
      },
      limit,
    );
    return ok && this.sim.respawns === deaths;
  }

  /** Flop over, roll to the target, and stand back up. */
  roll(x, z, { limit = 8 } = {}) {
    const first = this.toward(x, z);
    this.tick({ mx: first.mx, mz: first.mz });
    this.tick({ mx: first.mx, mz: first.mz, flop: true });
    if (!this.until(() => this.p.z <= z, () => this.toward(x, z - 1), limit)) return false;
    return this.flip();
  }

  flip() {
    this.wait(0.3);
    for (let i = 0; i < 4 && this.sim.cone.upY < 0.9; i++) {
      this.tick({ ...IDLE, jump: true });
      this.tick(IDLE);
      this.wait(1.1);
    }
    return this.sim.cone.upY > 0.9;
  }
}
