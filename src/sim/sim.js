// Headless game simulation for one district. No DOM, no three.js: the renderer reads
// this state, and the tests drive it directly with scripted input.
import RAPIER from '@dimforge/rapier3d-compat';
import { Cone, GRAVITY } from './cone.js';
import { createEntity } from './entities.js';
import { profileFor } from './profiles.js';

export const STEP = 1 / 60;
export const initPhysics = () => RAPIER.init();

const inBox = (p, z, pad = 0) =>
  Math.abs(p.x - z.p[0]) <= z.s[0] / 2 + pad &&
  Math.abs(p.y - z.p[1]) <= z.s[1] / 2 + pad &&
  Math.abs(p.z - z.p[2]) <= z.s[2] / 2 + pad;

export function quatFromEuler(x = 0, y = 0, z = 0) {
  const c1 = Math.cos(x / 2), s1 = Math.sin(x / 2);
  const c2 = Math.cos(y / 2), s2 = Math.sin(y / 2);
  const c3 = Math.cos(z / 2), s3 = Math.sin(z / 2);
  return { // XYZ order, matches THREE.Euler default
    x: s1 * c2 * c3 + c1 * s2 * s3,
    y: c1 * s2 * c3 - s1 * c2 * s3,
    z: c1 * c2 * s3 + s1 * s2 * c3,
    w: c1 * c2 * c3 - s1 * s2 * s3,
  };
}

export class Sim {
  constructor(level, { cone } = {}) {
    this.level = level;
    this.world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
    this.world.timestep = STEP;
    this.time = 0;
    this.events = [];
    this.surfaces = new Map();
    this.done = false;
    this.seed = 7;
    this.stacks = 0;
    this.savedStacks = 0;
    this.glide = 0;
    this.ride = null;       // skateboard currently under the cone
    this.halts = {};        // stop-spot id -> seconds of traffic halt remaining
    this.tapes = (level.tapes || []).map((p) => ({ p, got: false }));
    this.checkpoint = level.spawn;
    this.checkpointIndex = -1;
    this.dingCooldown = 0;
    this.respawnTimer = 0;
    this.respawnReason = null;
    this.respawns = 0;

    this.limbos = level.solids.filter((s) => s.limbo);
    for (const s of level.solids) this.addSolid(s);
    this.cone = new Cone(this.world, level.spawn, profileFor(cone));
    this.entities = (level.entities || []).map((d) => createEntity(this, d));
  }

  random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  addSolid(s) {
    const [w, h, d] = s.s;
    const desc = RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
      .setTranslation(...s.p)
      .setRotation(quatFromEuler(...(s.r || [0, 0, 0])))
      .setFriction(s.friction ?? (s.slick ? 0.01 : 0.9));
    const collider = this.world.createCollider(desc);
    this.surfaces.set(collider.handle, {
      vel: s.conveyor ? { x: s.conveyor[0], y: s.conveyor[1], z: s.conveyor[2] } : { x: 0, y: 0, z: 0 },
      traction: s.slick ? 0.09 : 1,
      solid: s,
    });
    return collider;
  }

  surface(handle) {
    const s = this.surfaces.get(handle);
    if (!s) return { vel: { x: 0, y: 0, z: 0 }, traction: 1 };
    return s.entity ? { vel: s.entity.vel, traction: 1, entity: s.entity } : s;
  }

  fail(reason, delay = 1.1) {
    if (this.respawnTimer > 0) return;
    this.respawnTimer = delay;
    this.respawnReason = reason;
    this.emit(reason);
  }

  respawn() {
    this.respawnTimer = 0;
    this.respawns++;
    this.cone.reset(this.checkpoint);
    this.ride = null;
    this.glide = 0;
    this.stacks = this.savedStacks;
    for (const e of this.entities) e.reset?.();
    this.emit('respawn');
  }

  ding() {
    if (this.dingCooldown > 0) return;
    this.dingCooldown = 0.6;
    const p = this.cone.center;
    this.emit('ding', { x: p.x, y: p.y, z: p.z });
    for (const e of this.entities) e.onDing?.(p);
  }

  /** @param input {mx, mz, jump, flop, ding, reset} */
  step(input) {
    if (this.done) return;
    this.time += STEP;
    this.dingCooldown = Math.max(0, this.dingCooldown - STEP);
    const cone = this.cone;

    if (input.reset && !this.resetWas) this.respawn();
    this.resetWas = !!input.reset;

    if (this.respawnTimer > 0) {
      this.respawnTimer -= STEP;
      input = { mx: 0, mz: 0 };
      if (this.respawnTimer <= 0) this.respawn();
    }
    if (input.ding && !this.dingWas) this.ding();
    this.dingWas = !!input.ding;

    for (const k of Object.keys(this.halts)) this.halts[k] = Math.max(0, this.halts[k] - STEP);

    cone.update(STEP, input, {
      surface: (h) => this.surface(h),
      emit: (t, d) => this.emit(t, d),
      ride: this.ride,
      onHop: () => { if (this.ride) this.ride.dismount(); },
    });

    for (const e of this.entities) e.update(STEP, input);
    this.applyZones(input);
    this.world.step();
  }

  applyZones(input) {
    const cone = this.cone;
    const p = cone.center;
    const L = this.level;
    const v = cone.vel;

    // Low beams: an upright cone bonks off, a cone on its side rolls underneath.
    const { size } = cone.profile;
    for (const s of this.limbos) {
      const dz = cone.pos.z - s.p[2];
      const bottom = s.p[1] - s.s[1] / 2;
      if (cone.upY > 0.55 && Math.abs(cone.pos.x - s.p[0]) < s.s[0] / 2 && Math.abs(dz) < s.s[2] / 2 + 0.42 * size &&
          cone.pos.y < bottom && cone.pos.y + 0.9 * size > bottom) {
        const side = Math.sign(dz) || 1;
        cone.body.setLinvel({ x: v.x * 0.5, y: Math.min(v.y, 1), z: side * 2.4 }, true);
        cone.body.setAngvel({ x: -side * 1.5, y: 0, z: 0 }, true);
        cone.prevVel = { ...cone.vel };
        cone.momentum = 0;
        this.emit('bonk');
      }
    }

    // Pigeon gliding
    if (this.glide > 0 && input.jump && !cone.grounded && v.y < -1.1 && !cone.charging) {
      const h = cone.heading;
      const s = Math.hypot(v.x, v.z);
      const target = Math.max(s, 4.6);
      cone.body.setLinvel({
        x: v.x + (h.x * target - v.x) * 0.08,
        y: -1.1,
        z: v.z + (h.z * target - v.z) * 0.08,
      }, true);
      cone.prevVel = { ...cone.vel };
      this.glide -= STEP;
      this.gliding = true;
      if (this.glide <= 0) this.emit('pigeonLeft');
    } else {
      this.gliding = false;
    }

    for (const z of L.updrafts || []) {
      if (!inBox(p, z)) continue;
      const vel = cone.vel;
      const vy = Math.min(z.max ?? 7, vel.y + z.strength * STEP);
      cone.body.setLinvel({ x: vel.x, y: Math.max(vel.y, vy), z: vel.z }, true);
      cone.prevVel = { ...cone.vel };
    }

    this.windNow = 0;
    for (const z of L.winds || []) {
      const phase = (this.time + (z.offset || 0)) % z.period;
      z.active = phase < z.duty;
      z.warning = !z.active && phase > z.period - 0.8;
      if (!z.active || !inBox(p, z)) continue;
      // A stacked cone is heavier, and a still, grounded cone holds on.
      let k = this.stacks > 0 ? 0.25 : 1;
      if (cone.still) k *= 0.12;
      k *= cone.profile.knock;
      const vel = cone.vel;
      cone.body.setLinvel({ x: vel.x + z.force[0] * k * STEP, y: vel.y, z: vel.z + z.force[1] * k * STEP }, true);
      cone.prevVel = { ...cone.vel };
      this.windNow = Math.sign(z.force[0]) * k;
    }

    for (const z of L.water || []) {
      if (p.y < z.p[1] + z.s[1] / 2 && inBox(p, z)) {
        const vel = cone.vel;
        cone.body.setLinvel({ x: vel.x * 0.9, y: Math.max(vel.y, -0.8), z: vel.z * 0.9 }, true);
        cone.prevVel = { ...cone.vel };
        this.fail('splash');
      }
    }
    if (p.y < (L.killY ?? -6) || (L.drops || []).some((z) => inBox(p, z))) this.fail('fell', 0.3);

    (L.checkpoints || []).forEach((c, i) => {
      if (i > this.checkpointIndex && Math.hypot(p.x - c[0], p.z - c[2]) < 2 && Math.abs(p.y - c[1]) < 1.6 && cone.grounded) {
        this.checkpointIndex = i;
        this.checkpoint = c;
        this.savedStacks = this.stacks;
        this.emit('checkpoint');
      }
    });

    for (const z of L.stops || []) {
      if (cone.still && inBox(p, z)) {
        if (!(this.halts[z.id] > 6)) this.emit('halt', { id: z.id });
        this.halts[z.id] = z.duration ?? 7;
      }
    }

    const under = cone.ground && this.surface(cone.ground.handle).entity;
    if (!this.lucky && under?.kind === 'bus' && cone.upright && Math.abs(under.vel.x) > 2) {
      this.lucky = true;
      this.emit('pureluck');
    }

    for (const t of this.tapes) {
      if (!t.got && Math.hypot(p.x - t.p[0], p.y - t.p[1], p.z - t.p[2]) < 0.75) {
        t.got = true;
        this.emit('tape', { p: t.p });
      }
    }

    for (const h of L.hints || []) {
      if (!h.shown && Math.hypot(p.x - h.p[0], p.z - h.p[2]) < (h.r ?? 3) && Math.abs(p.y - h.p[1]) < 2.5) {
        h.shown = true;
        this.emit('hint', { text: h.text });
      }
    }

    const g = !L.practice && L.goal;
    if (!this.done && g && Math.hypot(p.x - g[0], p.z - g[2]) < 1.5 && Math.abs(p.y - g[1]) < 1.5 && cone.grounded && this.respawnTimer <= 0) {
      this.done = true;
      this.emit('goal');
    }
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  dispose() {
    this.world.free();
  }
}
