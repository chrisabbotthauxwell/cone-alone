// The hero: a rigid body with a heavy octagonal base and a light hollow shell,
// steered by "weight shifting" rather than by moving it directly like a character.
import RAPIER from '@dimforge/rapier3d-compat';
import { PROFILES } from './profiles.js';

const EDGE_COMMIT = 0.06; // seconds hanging over an edge before the topple is past saving

export const GRAVITY = -18;

// Mutable on purpose: the in-game tuning panel edits these live.
export const TUNE = {
  walkMin: 1.9, walkMax: 4.4, momentumTime: 1.3,
  accel: 20, brake: 16, airAccel: 7,
  turnBoost: 1.3,     // extra acceleration while changing direction
  reverseBleed: 6,    // momentum lost per second while doubling back
  hopMin: 4.9, hopMax: 7.8, chargeTime: 0.45,
  coil: 0.4,          // walking speed given up at full coil, returned on release
  coyote: 0.12,       // hop still allowed this long after leaving the ground
  edgeGrace: 0.16,    // a coiled cone that runs off a ledge springs by itself after this
  buffer: 0.15,       // hop pressed this long before landing still counts
  perfectWindow: 0.2,
  rollSpeed: 2.8,     // how fast a pushed cone rolls on its side
  rollRadius: 1.5,    // circle it rolls in; its shape alone would give about 1.1
  dragSpeed: 1.5,     // average speed once the foot leads and it hauls itself along
  swingDamping: 0.3,  // how quickly it stops swinging behind the foot: 1 settles dead straight
  lurch: 5,           // three-sided cone: how fast it heaves up over each edge, radians a second
  lurchRest: 0.08,    // and how long it gathers itself on each face
};

const UP = { x: 0, y: 1, z: 0 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function ring(r, y, n = 10) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  return out;
}

/** Turn a vector by a rotation. */
function rotate(q, x, y, z) {
  const tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x);
  return {
    x: x + q.w * tx + q.y * tz - q.z * ty,
    y: y + q.w * ty + q.z * tx - q.x * tz,
    z: z + q.w * tz + q.x * ty - q.y * tx,
  };
}

export function upOf(q) {
  return {
    x: 2 * (q.x * q.y - q.w * q.z),
    y: 1 - 2 * (q.x * q.x + q.z * q.z),
    z: 2 * (q.y * q.z + q.w * q.x),
  };
}

export class Cone {
  constructor(world, spawn, profile = PROFILES.classic) {
    this.world = world;
    this.profile = profile;
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawn[0], spawn[1] + 0.02, spawn[2])
        .setCcdEnabled(true)
        .setCanSleep(false)
        .setAngularDamping(0.4),
    );
    const make = (desc, density) => world.createCollider(
      desc
        .setDensity(density)
        .setRestitution(0.08)
        .setFriction(0.8)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min),
      this.body,
    );
    // The base edge is rounded so it rides over the seams between floor slabs.
    const e = 0.035;
    const hull = (pts) => RAPIER.ColliderDesc.convexHull(new Float32Array(pts));
    const { baseR, baseH, botR, topR, height, sides } = profile;
    this.colliders = [
      make(RAPIER.ColliderDesc.roundConvexHull(new Float32Array([...ring(baseR - e, e, sides), ...ring(baseR - e, baseH, sides)]), e), 60),
      make(hull([...ring(botR, baseH, sides), ...ring(topR, height, sides)]), 6),
    ];
    this.reset(spawn);
  }

  reset(p) {
    const b = this.body;
    b.setTranslation({ x: p[0], y: p[1] + 0.02, z: p[2] }, true);
    b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    b.setLinvel({ x: 0, y: 0, z: 0 }, true);
    b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.momentum = 0;
    this.charge = 0;
    this.charging = false;
    this.stagger = 0;
    this.flopped = false;
    this.righting = 0;
    this.coyote = 0;
    this.buffer = 0;
    this.airTime = 0;
    this.sinceLand = 9;
    this.stillTime = 0;
    this.grounded = false;
    this.ground = null;
    this.upY = 1;
    this.prevVel = { x: 0, y: 0, z: 0 };
    this.jumpWas = false;
    this.flopWas = false;
    this.heading = { x: 0, z: -1 };
    this.rollSign = 1;
    this.dragging = false;
    this.haul = 0;
    this.swing = 0; // how fast the point is swinging round, radians a second
    this.touching = false;
    this.teetering = false; // hanging over an edge
    this.edgeTime = 0;
    this.toppling = false;  // went over an edge, and will not right itself until it lands
    this.launched = false;  // off the ground with its speed already settled
    this.heaveWait = 0;     // three-sided only: rest between lurches
    this.heave = null;      // three-sided only: the edge it is heaving itself over
  }

  /** Walking speed for the current momentum. */
  stride(mag = 1) { return (TUNE.walkMin + (TUNE.walkMax - TUNE.walkMin) * this.momentum) * mag * this.profile.speed; }

  get pos() { return this.body.translation(); }
  get vel() { return this.body.linvel(); }
  get rot() { return this.body.rotation(); }
  /** Midpoint of the cone's axis: stable under rotation, used for all zone checks. */
  get center() {
    const p = this.pos, u = upOf(this.rot), h = 0.35 * this.profile.size;
    return { x: p.x + u.x * h, y: p.y + u.y * h, z: p.z + u.z * h };
  }
  get upright() { return this.upY > 0.75; }
  get still() { return this.stillTime > 0.45; }

  /** Throw the cone: used by vehicles, mowers and other rude things. */
  knock(vx, vy, vz, spin = 9, stagger = 1.1) {
    vx *= this.profile.knock;
    vz *= this.profile.knock;
    this.body.setLinvel({ x: vx, y: vy, z: vz }, true);
    this.body.setAngvel({ x: vz * 0.4 * spin / 4, y: spin * 0.3, z: -vx * 0.4 * spin / 4 }, true);
    this.stagger = stagger;
    this.charging = false;
    this.charge = 0;
    this.momentum = 0;
    this.dragging = false;
    this.toppling = false;
    this.edgeTime = 0;
    this.heave = null;
    this.launched = true;
    this.prevVel = { x: vx, y: vy, z: vz };
  }

  /** What is straight below a point, within `reach`, ignoring the cone itself. */
  below(x, y, z, reach) {
    return this.world.castRay(new RAPIER.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), reach, true,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, this.body);
  }

  /**
   * Is the cone hanging over an edge: still touching something, with nothing under
   * its weight? A small push back towards solid ground can save it early on.
   */
  overEdge(u, dir, mag) {
    if (!this.touching) return false;
    const c = this.body.worldCom();
    // How far the surface should be below the weight at this tilt, plus a little.
    const { baseR, size } = this.profile;
    const reach = 0.09 * size * u.y + baseR * Math.sqrt(Math.max(0, 1 - u.y * u.y)) + 0.1;
    if (this.below(c.x, c.y, c.z, reach)) return false;
    if (mag > 0.05 && u.y > 0.95) {
      let x = 0, z = 0; // which way the ground is
      for (let i = 0; i < 8; i++) {
        const dx = Math.cos((i * Math.PI) / 4), dz = Math.sin((i * Math.PI) / 4);
        if (this.below(c.x + dx * baseR, c.y, c.z + dz * baseR, reach)) { x += dx; z += dz; }
      }
      const len = Math.hypot(x, z);
      if (len > 0 && (dir.x * x + dir.z * z) / len > 0.5) return false;
    }
    return true;
  }

  findGround() {
    let best = null;
    this.touching = false;
    for (const c of this.colliders) {
      this.world.contactPairsWith(c, (other) => {
        if (other.isSensor()) return;
        this.world.contactPair(c, other, (m, flipped) => {
          let touching = false;
          for (let i = 0; i < m.numContacts(); i++) if (m.contactDist(i) < 0.04) touching = true;
          if (!touching) return;
          const n = m.normal();
          const s = flipped ? 1 : -1; // make it point from the surface into the cone
          const ny = n.y * s;
          if (ny > 0.1) this.touching = true;
          if (ny > 0.6 && (!best || ny > best.normal.y)) {
            best = { normal: { x: n.x * s, y: ny, z: n.z * s }, handle: other.handle };
          }
        });
      });
    }
    return best;
  }

  /**
   * @param input  {mx, mz, jump, flop} with mx/mz already in world space
   * @param env    {surface(handle) -> {vel, traction}, emit(type, data), ride}
   */
  update(dt, input, env) {
    const b = this.body;
    const v = b.linvel();
    const w = b.angvel();
    const u = upOf(b.rotation());
    this.upY = u.y;

    // Impact detection: a sudden velocity change we did not ask for.
    const dv = Math.hypot(v.x - this.prevVel.x, v.y - this.prevVel.y - GRAVITY * dt, v.z - this.prevVel.z);
    if (dv > 2.4) env.emit('clatter', { strength: clamp(dv / 9, 0, 1) });

    const wasGrounded = this.grounded;
    const ground = this.findGround();
    this.ground = ground;
    this.grounded = !!ground && v.y < 2.5;
    const surf = ground ? env.surface(ground.handle) : { vel: { x: 0, y: 0, z: 0 }, traction: 1 };

    let mag = Math.hypot(input.mx, input.mz);
    const dir = mag > 0.05 ? { x: input.mx / mag, z: input.mz / mag } : { x: 0, z: 0 };
    mag = Math.min(mag, 1);
    if (mag > 0.05) this.heading = dir;

    // Over an edge, gravity is left to tip it: no walking, no rolling, no balance.
    // A base clipping a corner on the way up a hop is not resting on it.
    const teeter = !env.ride && v.y < 0.5 && this.overEdge(u, dir, mag);
    this.teetering = teeter;
    this.edgeTime = teeter ? this.edgeTime + dt : 0;
    if (teeter) {
      this.dragging = false;
      this.swing = 0;
      // A graze on a lip is forgiven; after that there is no catching itself until it lands.
      if (this.edgeTime > EDGE_COMMIT) this.toppling = true;
    } else if (this.grounded) {
      this.toppling = false;
      // Fell and landed on its foot: it is standing, however it got there.
      if (this.flopped && u.y > 0.9 && this.stagger <= 0) this.flopped = false;
    }

    this.stagger = Math.max(0, this.stagger - dt);
    this.righting = Math.max(0, this.righting - dt);
    this.sinceLand += dt;

    // Landing
    if (this.grounded && !wasGrounded && this.airTime > 0.22) {
      if (u.y > 0.8 && !this.flopped) {
        env.emit('thwump', { strength: clamp(this.airTime, 0.2, 1) });
        this.sinceLand = 0;
        this.stagger = Math.min(this.stagger, 0.1);
      } else if (u.y < 0.6) {
        env.emit('tumble', {});
        this.stagger = Math.max(this.stagger, 0.7);
      }
    }
    if (this.grounded) { this.airTime = 0; this.coyote = TUNE.coyote; }
    else { this.airTime += dt; this.coyote = Math.max(0, this.coyote - dt); }

    const upright = u.y > 0.6 && this.stagger <= 0 && !this.flopped;
    const sloped = !!ground && ground.normal.y < 0.995;
    const lying = Math.abs(u.y) < 0.6 && !upright;
    const rolling = !upright && !!ground && (lying || sloped || mag > 0.05);
    // Grip on the edge makes it pivot there instead of sliding off flat.
    // Three sides pivot on an edge, which needs grip; hauling it along needs little.
    const lurching = this.profile.sides === 3 && !upright && !this.dragging;
    for (const c of this.colliders) c.setFriction(teeter ? 0.7 : upright ? 0.02 : lurching ? 1.4 : rolling ? 0.08 : 0.7);

    // A lurch that is interrupted, say by going over a ledge, is forgotten.
    if (!this.grounded || !lying || teeter || this.dragging || env.ride) this.heave = null;

    let vx = v.x, vy = v.y, vz = v.z;
    const jumpPressed = input.jump && !this.jumpWas;
    const jumpReleased = !input.jump && this.jumpWas;
    const flopPressed = input.flop && !this.flopWas;
    this.jumpWas = !!input.jump;
    this.flopWas = !!input.flop;

    // A quick cone is only quick on the ground: in the air it goes no faster than
    // the classic, so it cannot reach anywhere the classic cannot.
    const groundSpeedOff = () => {
      vx = surf.vel.x + (vx - surf.vel.x) / this.profile.speed;
      vz = surf.vel.z + (vz - surf.vel.z) / this.profile.speed;
    };
    if (this.grounded && !teeter) this.launched = false;
    else if (!this.launched && !env.ride && this.stagger <= 0 && (teeter || this.airTime >= 0.05)) {
      groundSpeedOff();
      this.launched = true;
    }

    const approach = (tx, tz, rate) => {
      const ex = tx - (vx - surf.vel.x), ez = tz - (vz - surf.vel.z);
      const d = Math.hypot(ex, ez);
      const step = Math.min(d, rate * dt);
      if (d > 1e-5) { vx += (ex / d) * step; vz += (ez / d) * step; }
    };

    if (env.ride) {
      env.ride.drive(dt, dir, mag, this, surf);
      vx = env.ride.vel.x; vz = env.ride.vel.z;
      this.momentum = 0;
    } else if (teeter && this.airTime < 0.25) {
      // Falling: nothing to do but keep whatever speed it had.
    } else if (this.grounded && upright) {
      // How well the input agrees with the way we are already going: 1 ahead, -1 backwards.
      const rx = vx - surf.vel.x, rz = vz - surf.vel.z, going = Math.hypot(rx, rz);
      const facing = mag > 0.05 && going > 0.5 ? (rx * dir.x + rz * dir.z) / going : 1;
      if (mag <= 0.05) this.momentum = Math.max(0, this.momentum - dt * 2.5);
      else if (facing < -0.2) this.momentum = Math.max(0, this.momentum - dt * TUNE.reverseBleed);
      else this.momentum = Math.min(1, this.momentum + dt / TUNE.momentumTime);
      const coiling = this.charging ? 1 - TUNE.coil * this.charge : 1;
      const speed = this.stride(mag) * coiling;
      const rate = (mag > 0.05 ? TUNE.accel * (facing < 0.5 ? TUNE.turnBoost : 1) : TUNE.brake) * surf.traction;
      approach(dir.x * speed, dir.z * speed, rate);
      // Follow slopes so ramps feel solid.
      const n = ground.normal;
      if (n.y < 0.995 && surf.traction > 0.5) {
        vy = -((vx - surf.vel.x) * n.x + (vz - surf.vel.z) * n.z) / n.y + surf.vel.y;
      } else if (surf.vel.y !== 0) {
        vy = surf.vel.y;
      }
    } else if (this.grounded && lying && !teeter) {
      if (this.profile.sides === 3 && !this.dragging) {
        this.lurch(dt, dir, mag, u, ground.normal);
        ({ x: vx, y: vy, z: vz } = this.rolled);
      } else {
        this.roll(dt, dir, mag, u, ground.normal, surf, { vx, vz });
        ({ x: vx, z: vz } = this.rolled);
      }
    } else if (this.grounded && !teeter) {
      // Toppling or staggered: it can be nudged, and gravity has opinions about slopes.
      if (mag > 0.05) approach(dir.x * 3.2, dir.z * 3.2, 9 * surf.traction);
      const n = ground.normal;
      vx += n.x * -GRAVITY * n.y * 0.55 * dt;
      vz += n.z * -GRAVITY * n.y * 0.55 * dt;
    } else if (mag > 0.05 && this.stagger <= 0) {
      const limit = Math.max(Math.hypot(vx, vz), 3.6);
      vx += dir.x * TUNE.airAccel * dt;
      vz += dir.z * TUNE.airAccel * dt;
      const s = Math.hypot(vx, vz);
      if (s > limit) { vx *= limit / s; vz *= limit / s; }
    }

    // Hop: hold to coil, release to snap off the ground.
    // A coiled cone keeps its hop for a moment after running off a ledge.
    const canHop = upright && (this.coyote > 0 || (this.charging && this.airTime <= TUNE.edgeGrace + dt));
    let release = jumpReleased;
    if (jumpPressed) {
      if (canHop) { this.charging = true; this.charge = 0; }
      else if (this.grounded || this.coyote > 0) this.flipUp(u, env);
      else this.buffer = TUNE.buffer; // pressed just before touching down
    }
    if (this.buffer > 0) {
      this.buffer -= dt;
      if (this.grounded && !this.charging && !this.flipped) {
        this.buffer = 0;
        if (upright) {
          this.charging = true;
          this.charge = 0;
          if (!input.jump) release = true;
        } else {
          this.flipUp(u, env);
        }
      }
    }
    if (this.flipped) { // flipUp set velocities itself
      this.flipped = false;
      this.prevVel = { ...b.linvel() };
      return;
    }
    if (this.charging) {
      if (input.jump) this.charge = Math.min(1, this.charge + dt / TUNE.chargeTime);
      // Spring rather than lose the coil: after a moment in the air, or as it starts to go over.
      if (this.airTime >= TUNE.edgeGrace || (this.toppling && u.y < 0.75)) release = true;
      if (release) {
        this.charging = false;
        if (upright && (canHop || this.grounded)) {
          const perfect = this.sinceLand < TUNE.perfectWindow + this.charge * TUNE.chargeTime;
          vy = TUNE.hopMin + (TUNE.hopMax - TUNE.hopMin) * this.charge;
          if (perfect) vy *= 1.1;
          if (!env.ride) groundSpeedOff();
          this.launched = true;
          if (!env.ride && mag > 0.05) {
            // Give back the speed the coil took, then add the snap.
            const full = this.stride(mag) / this.profile.speed;
            const along = (vx - surf.vel.x) * dir.x + (vz - surf.vel.z) * dir.z;
            const add = clamp(full - along, 0, full * TUNE.coil * this.charge) + (0.5 + 1.3 * this.momentum) * mag;
            vx += dir.x * add;
            vz += dir.z * add;
          }
          this.coyote = 0;
          this.grounded = false;
          this.toppling = false;
          env.emit(perfect ? 'perfect' : 'hop', { strength: this.charge });
          env.onHop?.();
        }
        this.charge = 0;
      }
    }

    // Deliberate flop: tip over to roll or squeeze under things.
    if (flopPressed && upright && this.grounded && !env.ride) {
      const h = this.heading;
      // Fall sideways, so the cone can roll onwards. The point goes to the side it will curve to.
      const side = input.side < 0 ? -1 : 1;
      const tip = { x: -h.z * side, z: h.x * side };
      this.flopped = true;
      this.dragging = false;
      this.swing = 0;
      this.charging = false;
      this.stagger = 0.35;
      // Enough spin to turn ~105 degrees during the little leap, landing on its flank.
      b.setAngvel({ x: tip.z * 5.2, y: 0, z: -tip.x * 5.2 }, true);
      groundSpeedOff();
      this.launched = true;
      vx += h.x * 0.8; vz += h.z * 0.8; vy = 3.6;
      this.grounded = false;
      this.coyote = 0;
      env.emit('flop', {});
    } else if ((upright && !teeter && !this.toppling) || this.righting > 0) {
      // Balance: the heavy base always wants to be underneath.
      const ax = u.y * UP.z - u.z * UP.y; // cross(u, UP)
      const az = u.x * UP.y - u.y * UP.x;
      const k = this.righting > 0 ? 13 : this.grounded || env.ride ? 11 : 6;
      const blend = this.righting > 0 ? 0.35 : this.grounded ? 0.3 : 0.1;
      b.setAngvel({
        x: w.x + (ax * k - w.x) * blend,
        y: w.y * 0.96,
        z: w.z + (az * k - w.z) * blend,
      }, true);
    }

    b.setLinvel({ x: vx, y: vy, z: vz }, true);
    this.prevVel = { x: vx, y: vy, z: vz };

    const slow = Math.hypot(vx - surf.vel.x, vz - surf.vel.z) < 0.25;
    this.stillTime = this.grounded && upright && !teeter && slow && mag < 0.05 && !env.ride ? this.stillTime + dt : 0;
  }

  /**
   * On its flank a cone rolls about the point where its sides would meet: the wide
   * base outruns the narrow tip, so it travels in a circle with the tip inwards.
   * Push a direction and it rolls round until the heavy foot faces that way, then
   * hauls itself along, foot first. The tip keeps its momentum: it swings past,
   * rolls back and settles.
   */
  roll(dt, dir, mag, u, n, surf, { vx, vz }) {
    const girth = 0.3 * this.profile.size; // radius it spins on
    const circle = TUNE.rollRadius * this.profile.size;
    const flat = Math.hypot(u.x, u.z);
    const tip = { x: u.x / flat, z: u.z / flat };
    const t = { x: tip.z, z: -tip.x }; // the way it rolls, square to its length
    const pushing = mag > 0.05;
    const gx = n.x * -GRAVITY * n.y * 0.55, gz = n.z * -GRAVITY * n.y * 0.55;
    let rx = vx - surf.vel.x, rz = vz - surf.vel.z;

    // How far the tip must swing (about the vertical) to trail behind the push.
    let turn = 0;
    if (pushing) {
      turn = Math.atan2(tip.x * dir.z - tip.z * dir.x, -(tip.x * dir.x + tip.z * dir.z));
      // Once hauling, gentle steering just drags round; a big change rolls again.
      this.dragging = Math.abs(turn) < (this.dragging ? 0.9 : 0.2);
    }

    const w = this.body.angvel();
    const tipping = w.x * t.x + w.z * t.z; // left to the physics
    let yaw, spin = 0;

    if (this.dragging) {
      // A damped pendulum behind the foot, starting with whatever swing the roll had.
      const stiffness = 3.1;
      const damping = 2 * stiffness * TUNE.swingDamping * (pushing ? 1 : 3);
      this.swing += (stiffness * stiffness * turn - damping * this.swing) * dt;
      yaw = this.swing;
      // Swinging is still rolling, so the cone travels along its arc as it does.
      // Three sides cannot: they lie on a face and slew round.
      const flat3 = this.profile.sides === 3;
      const arc = flat3 ? 0 : -this.swing * circle;
      spin = flat3 ? this.faceDown(u, n).roll * 8 : -arc / girth;
      let speed = 0;
      if (pushing) {
        this.haul += dt * 7;
        const settled = clamp(1 - Math.abs(turn) * 1.2 - Math.abs(this.swing) * 0.25, 0.25, 1);
        speed = settled * TUNE.dragSpeed * mag * (0.6 + 1.6 * Math.max(0, Math.sin(this.haul)) ** 2); // hitch, haul
      }
      const ex = dir.x * speed + t.x * arc - rx, ez = dir.z * speed + t.z * arc - rz;
      const d = Math.hypot(ex, ez);
      if (d > 1e-5) {
        const step = Math.min(d, 14 * surf.traction * dt) / d;
        rx += ex * step;
        rz += ez * step;
      }
      rx += gx * dt;
      rz += gz * dt;
      // Let go and come to rest, after which a slope may set it rolling.
      if (!pushing && Math.hypot(rx, rz) < 0.2) this.dragging = false;
    } else {
      // Dead astern could go either way round: stick with the one already chosen.
      if (pushing && Math.abs(turn) < 2.8) this.rollSign = turn > 0 ? -1 : 1;
      let s = rx * t.x + rz * t.z;
      let lx = rx - t.x * s, lz = rz - t.z * s;
      const target = pushing ? this.rollSign * TUNE.rollSpeed * mag : 0;
      const rate = (pushing ? 9 : 1.4) * surf.traction * dt;
      s += clamp(target - s, -rate, rate);
      const down = gx * t.x + gz * t.z;
      s += down * dt;
      // Sideways it can only skid, which soon stops, though a slope still drags it down.
      const grip = Math.exp(-8 * surf.traction * dt);
      lx = lx * grip + (gx - t.x * down) * 0.6 * dt;
      lz = lz * grip + (gz - t.z * down) * 0.6 * dt;
      rx = t.x * s + lx;
      rz = t.z * s + lz;
      yaw = -s / circle;
      spin = -s / girth;
      this.swing = clamp(yaw, -2.2, 2.2); // carried into the drag
    }

    // Turn about the vertical for the circle, spin about its own length for the roll.
    this.body.setAngvel({ x: u.x * spin + t.x * tipping, y: yaw + u.y * spin, z: u.z * spin + t.z * tipping }, true);
    this.rolled = { x: surf.vel.x + rx, z: surf.vel.z + rz };
  }

  /**
   * Which face of a three-sided cone is underneath: how squarely (1 is flat), and
   * the angle about its length that would bring it flat.
   */
  faceDown(u, n = UP) {
    const q = this.body.rotation();
    let best = { square: -2, roll: 0, index: 0 };
    for (let i = 0; i < 3; i++) {
      const a = ((i + 0.5) / 3) * Math.PI * 2; // the middle of a face, on the cone itself
      const m = rotate(q, Math.cos(a), 0, Math.sin(a));
      const square = -(m.x * n.x + m.y * n.y + m.z * n.z);
      if (square <= best.square) continue;
      // cross(m, into the ground), measured along the cone's length
      const cx = m.z * n.y - m.y * n.z, cy = m.x * n.z - m.z * n.x, cz = m.y * n.x - m.x * n.y;
      best = { square, roll: cx * u.x + cy * u.y + cz * u.z, index: i };
    }
    return best;
  }

  /**
   * Three sides do not roll: pushed, the cone heaves itself up over one edge,
   * drops onto the next face, gathers itself and heaves again. The taper walks it
   * round in the same kind of arc as the others, in steps.
   */
  lurch(dt, dir, mag, u, n) {
    const flat = Math.hypot(u.x, u.z);
    const tip = { x: u.x / flat, z: u.z / flat };
    const t = { x: tip.z, z: -tip.x };
    const v = this.body.linvel();
    const w = this.body.angvel();
    this.rolled = { x: v.x, y: v.y, z: v.z };
    this.swing = 0;
    const face = this.faceDown(u, n);
    const resting = face.square > 0.93 && Math.hypot(w.x, w.y, w.z) < 2;
    if (!resting) this.heaveWait = TUNE.lurchRest;
    else this.heaveWait = Math.max(0, this.heaveWait - dt);

    let heave = this.heave;
    // Past the balance point the next face is the lower one: let gravity finish it.
    if (heave && (face.index !== heave.face || (heave.left -= dt) <= 0)) heave = this.heave = null;

    if (!heave) {
      if (mag <= 0.05) return;
      const turn = Math.atan2(tip.x * dir.z - tip.z * dir.x, -(tip.x * dir.x + tip.z * dir.z));
      // Foot in front and lying flat: stop lurching and haul.
      if (Math.abs(turn) < 0.35 && face.square > 0.9) {
        this.dragging = true;
        return;
      }
      if (Math.abs(turn) < 2.8) this.rollSign = turn > 0 ? -1 : 1;
      if (!resting || this.heaveWait > 0) return;
      const com = this.body.worldCom();
      const hit = this.below(com.x, com.y, com.z, 1);
      if (!hit) return;
      const h = hit.timeOfImpact, a = h * Math.sqrt(3); // centre to edge, for an equal-sided face
      const s = this.rollSign;
      heave = this.heave = {
        face: face.index, sign: s, left: 0.6, rate: TUNE.lurch * (0.6 + 0.4 * mag),
        pivot: { x: com.x + s * t.x * a, y: com.y - h, z: com.z + s * t.z * a }, // the leading edge
      };
      this.lurched = true;
    }

    // Turn about the leading edge, carrying the weight up and over it.
    const { sign, rate, pivot } = heave;
    const ox = -sign * tip.x * rate, oz = -sign * tip.z * rate;
    const com = this.body.worldCom();
    const rx = com.x - pivot.x, ry = com.y - pivot.y, rz = com.z - pivot.z;
    this.body.setAngvel({ x: ox, y: w.y, z: oz }, true);
    this.rolled = { x: -oz * ry, y: oz * rx - ox * rz, z: ox * ry };
  }

  /** Down on its side: snap back upright with an undignified little leap. */
  flipUp(u, env) {
    const b = this.body;
    const angle = Math.acos(clamp(u.y, -1, 1));
    let ax = -u.z, az = u.x; // cross(u, UP)
    let len = Math.hypot(ax, az);
    if (len < 0.05) { ax = 1; az = 0; len = 1; } // fully upside down
    const rate = angle / 0.28;
    const v = b.linvel();
    b.setLinvel({ x: v.x * 0.4, y: 4.6, z: v.z * 0.4 }, true);
    b.setAngvel({ x: (ax / len) * rate, y: 0, z: (az / len) * rate }, true);
    this.heave = null;
    this.dragging = false;
    this.righting = 0.65;
    this.stagger = 0;
    this.flopped = false;
    this.toppling = false;
    this.launched = true;
    this.flipped = true;
    this.grounded = false;
    this.coyote = 0;
    env.emit('hop', { strength: 0.3 });
  }
}
