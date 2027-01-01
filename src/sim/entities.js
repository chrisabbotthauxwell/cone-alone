// Everything that moves, besides the cone. Each entity keeps plain state the renderer reads.
import RAPIER from '@dimforge/rapier3d-compat';
import { quatFromEuler } from './sim.js';

const dist2d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const vec = (a) => ({ x: a[0], y: a[1], z: a[2] });

export const VEHICLES = {
  car: { s: [3.2, 1.25, 1.7] },
  van: { s: [3.8, 1.9, 1.9] },
  truck: { s: [5.6, 2.4, 2.1] },
  bus: { s: [7.5, 1.9, 2.2] },
};

function kinematic(sim, entity, pos, shape, yaw = 0) {
  const body = sim.world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(pos.x, pos.y, pos.z)
      .setRotation(quatFromEuler(0, yaw, 0)),
  );
  const desc = shape.type === 'cyl'
    ? RAPIER.ColliderDesc.cylinder(shape.h / 2, shape.r)
    : RAPIER.ColliderDesc.cuboid(shape.s[0] / 2, shape.s[1] / 2, shape.s[2] / 2);
  desc.setTranslation(0, shape.type === 'cyl' ? shape.h / 2 : shape.s[1] / 2, 0).setFriction(0.9);
  const collider = sim.world.createCollider(desc, body);
  sim.surfaces.set(collider.handle, { entity });
  return { body, collider };
}

/** Walks a list of waypoints, ping-pong or loop, with an optional pause at each end. */
class Path {
  constructor(points, speed, { wait = 0, loop = false, offset = 0 } = {}) {
    this.points = points.map(vec);
    this.speed = speed;
    this.wait = wait;
    this.loop = loop;
    this.offset = offset;
    this.reset();
  }
  reset() {
    this.i = 0;
    this.step = 1;
    this.t = 0;
    this.pause = this.offset;
    this.pos = { ...this.points[0] };
    this.yaw = 0;
  }
  update(dt) {
    if (this.pause > 0) { this.pause -= dt; return; }
    if (this.points.length < 2) return;
    const n = this.points.length;
    let j = this.i + this.step;
    if (j >= n) j = this.loop ? 0 : n - 2;
    if (j < 0) j = 1;
    const a = this.points[this.i], b = this.points[j];
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
    this.t += (this.speed * dt) / len;
    const k = Math.min(this.t, 1);
    this.pos = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
    if (Math.hypot(b.x - a.x, b.z - a.z) > 0.01) this.yaw = Math.atan2(b.x - a.x, b.z - a.z);
    if (this.t >= 1) {
      this.t = 0;
      if (!this.loop) {
        if (j === n - 1) this.step = -1;
        if (j === 0) this.step = 1;
        if (j === n - 1 || j === 0) this.pause = this.wait;
      }
      this.i = j;
    }
  }
}

/** Barges, lifts, scissor platforms, roombas and lawnmowers. */
class Mover {
  constructor(sim, d) {
    Object.assign(this, { sim, d, type: 'mover', kind: d.kind || 'platform', vel: { x: 0, y: 0, z: 0 } });
    this.path = new Path(d.path, d.speed, d);
    const shape = d.r ? { type: 'cyl', r: d.r, h: d.h } : { type: 'box', s: d.s };
    this.shape = shape;
    Object.assign(this, kinematic(sim, this, this.path.pos, shape));
    this.cooldown = 0;
  }
  get pos() { return this.path.pos; }
  get yaw() { return this.path.yaw; }
  update(dt) {
    const before = { ...this.path.pos };
    this.path.update(dt);
    const p = this.path.pos;
    this.vel = { x: (p.x - before.x) / dt, y: (p.y - before.y) / dt, z: (p.z - before.z) / dt };
    this.body.setNextKinematicTranslation(p);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.d.hazard && this.cooldown <= 0) {
      const c = this.sim.cone.center;
      if (dist2d(c, p) < (this.d.r || 0.6) + 0.28 && c.y < p.y + (this.d.h || 0.8) + 0.25) {
        const dx = c.x - p.x, dz = c.z - p.z, l = Math.hypot(dx, dz) || 1;
        this.sim.cone.knock((dx / l) * 6, 5.5, (dz / l) * 6);
        this.sim.emit('whack');
        this.cooldown = 0.9;
      }
    }
  }
  reset() {
    if (!this.d.persist) {
      this.path.reset();
      this.body.setTranslation(this.path.pos, true);
    }
  }
}

/** A lane of traffic along the X axis that obeys cones standing in the right spot. */
class Lane {
  constructor(sim, d) {
    Object.assign(this, { sim, d, type: 'lane', vehicles: [] });
    const spec = VEHICLES[d.kind || 'car'];
    const count = d.count || 2;
    this.dir = Math.sign(d.to - d.from);
    this.length = Math.abs(d.to - d.from);
    this.size = spec.s;
    for (let i = 0; i < count; i++) {
      const s = ((i + (d.phase || 0)) * this.length) / count;
      const v = { s: s % this.length, vel: { x: 0, y: 0, z: 0 }, kind: d.kind || 'car', color: i + (d.color || 0), cooldown: 0 };
      v.pos = { x: d.from + this.dir * v.s, y: d.y || 0, z: d.z };
      Object.assign(v, kinematic(sim, v, v.pos, { type: 'box', s: spec.s }));
      this.vehicles.push(v);
    }
  }
  update(dt) {
    const d = this.d;
    const half = this.size[0] / 2;
    const halted = d.stop && this.sim.halts[d.stop] > 0;
    // Distance along the lane at which a halted vehicle's nose meets the stop line.
    const stopAt = d.stop ? (d.stopX - d.from) * this.dir - half : Infinity;
    for (const v of this.vehicles) {
      let next = v.s + d.speed * dt;
      if (halted && v.s <= stopAt + 0.05) next = Math.min(next, stopAt);
      for (const o of this.vehicles) {
        if (o === v) continue;
        const gap = o.s - v.s;
        if (gap > 0) next = Math.min(next, o.s - this.size[0] - 0.7);
      }
      next = Math.max(v.s, next);
      let wrapped = false;
      if (next >= this.length) {
        // Only rejoin at the start when there is room.
        if (this.vehicles.every((o) => o === v || o.s > this.size[0] + 0.7)) { next = 0; wrapped = true; }
        else next = this.length;
      }
      v.vel = { x: wrapped ? 0 : (this.dir * (next - v.s)) / dt, y: 0, z: 0 };
      v.s = next;
      v.pos = { x: d.from + this.dir * v.s, y: d.y || 0, z: d.z };
      if (wrapped) v.body.setTranslation(v.pos, true);
      else v.body.setNextKinematicTranslation(v.pos);
      this.collide(dt, v);
    }
  }
  collide(dt, v) {
    v.cooldown = Math.max(0, v.cooldown - dt);
    if (v.cooldown > 0 || Math.abs(v.vel.x) < 1) return;
    const cone = this.sim.cone;
    const c = cone.center;
    const [w, h, dp] = this.size;
    const ahead = (c.x - v.pos.x) * this.dir;
    // Only the front and sides hit; a cone on the roof is a passenger.
    if (ahead > -w / 2 && ahead < w / 2 + 0.55 && Math.abs(c.z - v.pos.z) < dp / 2 + 0.28 && c.y < v.pos.y + h - 0.15) {
      cone.knock(v.vel.x * 1.1, 6, (c.z >= v.pos.z ? 1 : -1) * 3.5);
      this.sim.emit('honk', { p: v.pos });
      this.sim.emit('whack');
      v.cooldown = 1;
    }
  }
}

class Dog {
  constructor(sim, d) {
    Object.assign(this, { sim, d, type: 'dog' });
    this.home = vec(d.p);
    Object.assign(this, kinematic(sim, this, this.home, { type: 'box', s: [0.7, 0.6, 0.7] }));
    this.reset();
  }
  reset() {
    this.pos = { ...this.home };
    this.yaw = this.d.yaw ?? 0;
    this.state = 'sit';
    this.timer = 0;
    this.tilt = 0;
    this.vel = { x: 0, y: 0, z: 0 };
    this.body.setTranslation(this.pos, true);
  }
  onDing(p) {
    if (dist2d(p, this.pos) > (this.d.range || 8) || this.state === 'go') return;
    this.state = 'tilt';
    this.timer = 1.1;
    this.target = { x: p.x, z: p.z };
    this.sim.emit('woof', { p: this.pos });
  }
  walk(dt, t, speed) {
    const dx = t.x - this.pos.x, dz = t.z - this.pos.z, l = Math.hypot(dx, dz);
    if (l < 0.15) return true;
    const s = Math.min(l, speed * dt);
    this.pos.x += (dx / l) * s;
    this.pos.z += (dz / l) * s;
    this.yaw = Math.atan2(dx, dz);
    return false;
  }
  update(dt) {
    this.timer -= dt;
    this.tilt = this.state === 'tilt' ? 1 : 0;
    if (this.state === 'tilt' && this.timer <= 0) this.state = 'go';
    else if (this.state === 'go' && this.walk(dt, this.target, 2.6)) { this.state = 'sniff'; this.timer = 5; }
    else if (this.state === 'sniff' && this.timer <= 0) this.state = 'back';
    else if (this.state === 'back' && this.walk(dt, this.home, 1.6)) { this.state = 'sit'; this.yaw = this.d.yaw ?? 0; }
    this.body.setNextKinematicTranslation(this.pos);
    // A dog that catches a cone gives it a friendly, devastating nose-boop.
    const c = this.sim.cone.center;
    if (this.state === 'go' && dist2d(c, this.pos) < 0.75 && c.y < this.pos.y + 0.9) {
      const dx = c.x - this.pos.x, dz = c.z - this.pos.z, l = Math.hypot(dx, dz) || 1;
      this.sim.cone.knock((dx / l) * 3, 3, (dz / l) * 3, 6, 0.6);
      this.sim.emit('woof', { p: this.pos });
      this.state = 'sniff';
      this.timer = 5;
    }
  }
}

class Pedestrian {
  constructor(sim, d) {
    Object.assign(this, { sim, d, type: 'ped' });
    this.path = new Path(d.path, d.speed, d);
    this.look = 0;
    this.cooldown = 0;
  }
  get pos() { return this.path.pos; }
  get yaw() { return this.look > 0 ? this.lookYaw : this.path.yaw; }
  onDing(p) {
    if (dist2d(p, this.pos) > 6) return;
    this.look = 2;
    this.lookYaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);
  }
  update(dt) {
    this.look -= dt;
    this.cooldown -= dt;
    const cone = this.sim.cone;
    const c = cone.center;
    const near = dist2d(c, this.pos);
    const polite = cone.still && near < 1.6; // pedestrians respect a well-placed cone
    this.waiting = polite || this.look > 0;
    if (!this.waiting) this.path.update(dt);
    if (!this.waiting && near < 0.55 && this.cooldown <= 0 && c.y < this.pos.y + 1.6) {
      const dx = c.x - this.pos.x, dz = c.z - this.pos.z, l = Math.hypot(dx, dz) || 1;
      cone.knock((dx / l) * 3.6, 3, (dz / l) * 3.6, 6, 0.55);
      this.sim.emit('oof', { p: this.pos });
      this.cooldown = 0.9;
    }
  }
  reset() { this.path.reset(); }
}

/** A cleaner who returns stray cones to lost property if they are seen moving. */
class Cleaner {
  constructor(sim, d) {
    Object.assign(this, { sim, d, type: 'cleaner' });
    this.pos = vec(d.p);
    this.reset();
  }
  reset() {
    this.t = this.d.offset || 0;
    this.yaw = this.d.yaw;
    this.alert = 0;
    this.distract = 0;
  }
  onDing(p) {
    if (dist2d(p, this.pos) > 9) return;
    this.distract = 2.5;
    this.yaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);
  }
  update(dt) {
    this.distract -= dt;
    if (this.distract <= 0) {
      this.t += dt;
      // Sweeps left and right, pausing at each side.
      const k = Math.max(-1, Math.min(1, Math.sin((this.t * Math.PI * 2) / this.d.period) * 1.7));
      this.yaw = this.d.yaw + k * this.d.sweep;
    }
    const cone = this.sim.cone;
    const c = cone.center;
    const dx = c.x - this.pos.x, dz = c.z - this.pos.z;
    const r = Math.hypot(dx, dz);
    let a = Math.atan2(dx, dz) - this.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    const ground = cone.ground && this.sim.surface(cone.ground.handle);
    const hidden = this.sim.stacks > 0 || ground?.entity?.kind === 'roomba';
    this.seeing = r < this.d.range && Math.abs(a) < this.d.fov / 2 && Math.abs(c.y - this.pos.y) < 2.2 && !hidden;
    const moving = !cone.grounded || Math.hypot(cone.vel.x, cone.vel.z) > 0.35;
    if (this.seeing && moving && this.sim.respawnTimer <= 0) this.alert += dt;
    else this.alert = Math.max(0, this.alert - dt * 1.5);
    if (this.alert > 0.4) {
      this.alert = 0;
      this.sim.fail('caught', 1.2);
    }
  }
}

/** Trap one under your hollow shell and it will flap you across gaps. */
class Pigeon {
  constructor(sim, d) {
    Object.assign(this, { sim, d, type: 'pigeon' });
    this.home = vec(d.p);
    this.reset();
  }
  reset() { this.pos = { ...this.home }; this.held = false; this.away = 0; this.bob = 0; }
  update(dt) {
    const cone = this.sim.cone;
    this.bob += dt;
    if (this.held) {
      if (this.sim.glide <= 0) { this.held = false; this.away = 4; }
      return;
    }
    if (this.away > 0) { this.away -= dt; return; }
    const p = cone.pos;
    if (cone.upright && dist2d(p, this.pos) < 0.55 && p.y - this.pos.y < 0.8 && p.y - this.pos.y > -0.3 && this.sim.glide <= 0) {
      this.held = true;
      this.sim.glide = 5;
      this.sim.emit('pigeon');
    }
  }
  onDing(p) {
    if (!this.held && dist2d(p, this.pos) < 2.5) this.sim.emit('coo');
  }
}

/** Land on it and you're riding it. Hop to get off. */
class Skateboard {
  constructor(sim, d) {
    Object.assign(this, { sim, d, type: 'skateboard' });
    this.home = vec(d.p);
    this.reset();
  }
  reset() {
    this.pos = { ...this.home };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = this.d.yaw ?? Math.PI;
    this.cooldown = 0;
    this.ridden = false;
  }
  drive(dt, dir, mag, cone, surf) {
    let { x, z } = this.vel;
    if (cone.grounded) {
      x += dir.x * mag * 5 * dt;
      z += dir.z * mag * 5 * dt;
      const n = cone.ground?.normal;
      if (n) { x += n.x * 22 * dt; z += n.z * 22 * dt; }
      x *= 0.997; z *= 0.997;
    }
    const s = Math.hypot(x, z);
    if (s > 9) { x *= 9 / s; z *= 9 / s; }
    this.vel = { x, y: 0, z };
    if (s > 0.5) this.yaw = Math.atan2(x, z);
  }
  dismount() {
    this.sim.ride = null;
    this.ridden = false;
    this.cooldown = 1.2;
  }
  update(dt) {
    const cone = this.sim.cone;
    const p = cone.pos;
    this.cooldown -= dt;
    if (this.ridden) {
      if (!cone.upright || cone.stagger > 0) { this.dismount(); return; }
      // If a wall stopped the cone, the board stops too.
      const v = cone.vel;
      if (Math.hypot(v.x, v.z) < Math.hypot(this.vel.x, this.vel.z) * 0.4) { this.vel.x = v.x; this.vel.z = v.z; }
      this.pos = { x: p.x, y: p.y, z: p.z };
      return;
    }
    // A riderless board coasts to a stop where it was left.
    this.vel.x *= 0.98; this.vel.z *= 0.98;
    if (this.cooldown <= 0 && !this.sim.ride && cone.upright && dist2d(p, this.pos) < 0.65 && Math.abs(p.y - this.pos.y) < 0.6) {
      this.sim.ride = this;
      this.ridden = true;
      const v = cone.vel;
      this.vel = { x: v.x, y: 0, z: v.z };
      this.sim.emit('board');
    } else if (this.cooldown < -4 && dist2d(this.pos, this.home) > 1 && dist2d(p, this.pos) > 8) {
      this.reset();
    }
  }
}

/** Another cone: wear it for a disguise and some extra heft. */
class StackCone {
  constructor(sim, d) {
    Object.assign(this, { sim, d, type: 'stack' });
    this.pos = vec(d.p);
    this.worn = false;
  }
  reset() { if (this.sim.savedStacks === 0) this.worn = false; }
  update() {
    if (this.worn) return;
    const cone = this.sim.cone;
    if (cone.upright && dist2d(cone.pos, this.pos) < 0.68 && Math.abs(cone.pos.y - this.pos.y) < 0.9) {
      this.worn = true;
      this.sim.stacks++;
      this.sim.emit('stack');
    }
  }
}

class Duck {
  constructor(sim, d) {
    Object.assign(this, { sim, d, type: 'duck' });
    this.path = new Path(d.path, d.speed, d);
    this.cooldown = 0;
  }
  get pos() { return this.path.pos; }
  get yaw() { return this.path.yaw; }
  onDing(p) {
    if (dist2d(p, this.pos) < 7) { this.path.pause = 3; this.sim.emit('quack'); }
  }
  update(dt) {
    this.path.update(dt);
    this.cooldown -= dt;
    const cone = this.sim.cone;
    const c = cone.center;
    if (this.cooldown <= 0 && dist2d(c, this.pos) < 0.65 && Math.abs(c.y - this.pos.y) < 0.8) {
      const dx = c.x - this.pos.x, dz = c.z - this.pos.z, l = Math.hypot(dx, dz) || 1;
      cone.knock((dx / l) * 3.5, 3.5, (dz / l) * 3.5, 6, 0.5);
      this.sim.emit('quack');
      this.cooldown = 1;
    }
  }
  reset() { this.path.reset(); }
}

const TYPES = {
  mover: Mover, lane: Lane, dog: Dog, ped: Pedestrian, cleaner: Cleaner,
  pigeon: Pigeon, skateboard: Skateboard, stack: StackCone, duck: Duck,
};

export function createEntity(sim, data) {
  const Type = TYPES[data.type];
  if (!Type) throw new Error(`Unknown entity type: ${data.type}`);
  return new Type(sim, data);
}
