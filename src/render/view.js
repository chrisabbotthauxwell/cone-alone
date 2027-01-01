// Draws one Sim. Reads simulation state; never writes to it.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeTextures } from './textures.js';
import * as M from './models.js';
import { LOOK } from './look.js';

export const SKIES = {
  golden: { top: 0x6ea6e8, horizon: 0xffc88a, sun: 0xffd09a, sunI: 3.0, hemi: 1.7, ground: 0x9a7c5c, fog: [48, 175], night: false, elev: 0.28 },
  dusk: { top: 0x5a5cb0, horizon: 0xffa288, sun: 0xffb590, sunI: 2.5, hemi: 1.8, ground: 0x7a5c78, fog: [45, 165], night: false, elev: 0.16 },
  bluehour: { top: 0x2a4a88, horizon: 0x8cb0e4, sun: 0xbcd0ff, sunI: 1.9, hemi: 1.75, ground: 0x4a6078, fog: [45, 160], night: true, elev: 0.5 },
  night: { top: 0x142048, horizon: 0x565a9c, sun: 0xb8ccff, sunI: 1.6, hemi: 1.5, ground: 0x5a4c6c, fog: [45, 160], night: true, elev: 0.75 },
  midnight: { top: 0x0a1030, horizon: 0x3a4880, sun: 0xacc0fa, sunI: 1.9, hemi: 1.8, ground: 0x625a7c, fog: [45, 170], night: true, elev: 0.9 },
};

function skyDome(s) {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(180, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(s.top) }, horizon: { value: new THREE.Color(s.horizon) },
        sunColor: { value: new THREE.Color(s.sun) }, sunDir: { value: new THREE.Vector3(-0.45, s.elev, -0.9).normalize() },
        stars: { value: s.night ? 1 : 0 },
      },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `
        uniform vec3 top, horizon, sunColor, sunDir; uniform float stars; varying vec3 d;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
        void main(){
          vec3 n = normalize(d);
          vec3 c = mix(horizon, top, pow(clamp(n.y * 1.5 + 0.06, 0., 1.), 0.65));
          float s = max(dot(n, sunDir), 0.);
          c += sunColor * (pow(s, 900.) * 2.5 + pow(s, 14.) * 0.28);
          if (stars > 0.5 && n.y > 0.08) { vec3 cell = floor(n * 160.); c += vec3(step(0.9965, hash(cell))) * n.y; }
          gl_FragColor = vec4(c, 1.);
        }`,
    }),
  );
  dome.frustumCulled = false;
  return dome;
}

/** Scale a box's UVs so textures keep their real-world size. */
function worldBox([w, h, d], scale) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  faces.forEach(([a, b], f) => {
    for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, (uv.getX(i) * a) / scale, (uv.getY(i) * b) / scale);
  });
  return g;
}

class Particles {
  constructor(scene) {
    this.list = [];
    this.pool = [];
    const geo = new THREE.IcosahedronGeometry(1, 0);
    for (let i = 0; i < 220; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      m.visible = false;
      scene.add(m);
      this.pool.push(m);
    }
  }
  spawn(pos, { n = 8, color = 0xffffff, speed = 2, up = 1, size = 0.07, life = 0.7, gravity = -5, spread = 0.2, vel } = {}) {
    for (let i = 0; i < n && this.pool.length; i++) {
      const m = this.pool.pop();
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
      m.visible = true;
      m.material.color.setHex(color);
      m.position.set(pos.x + (Math.random() - 0.5) * spread, pos.y + Math.random() * 0.1, pos.z + (Math.random() - 0.5) * spread);
      const v = vel ? new THREE.Vector3(...vel) : new THREE.Vector3(Math.cos(a) * s, up * (0.5 + Math.random()), Math.sin(a) * s);
      this.list.push({ m, v, t: 0, life: life * (0.6 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8), gravity });
    }
  }
  update(dt) {
    this.list = this.list.filter((p) => {
      p.t += dt;
      if (p.t >= p.life) { p.m.visible = false; this.pool.push(p.m); return false; }
      p.v.y += p.gravity * dt;
      p.m.position.addScaledVector(p.v, dt);
      const k = 1 - p.t / p.life;
      p.m.scale.setScalar(p.size * (0.5 + k * 0.5));
      p.m.material.opacity = k * 0.85;
      return true;
    });
  }
}

export class View {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
    this.textures = makeTextures();
    this.scene = new THREE.Scene();
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.5, 0.5, 0.85);
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.yaw = 0;
    this.pitch = 0.35;
    this.shake = 0;
    this.focus = new THREE.Vector3();
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 70 : 55;
    this.camera.updateProjectionMatrix();
  }

  environment(skyName) {
    const s = SKIES[skyName];
    // Free the last district's GPU buffers; anything shared is simply re-uploaded on next use.
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        m?.map?.dispose();
        m?.emissiveMap?.dispose();
        m?.dispose();
      }
      o.shadow?.dispose();
    });
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(s.horizon, ...s.fog);
    scene.add(skyDome(s));
    this.hemi = new THREE.HemisphereLight(s.top, s.ground, s.hemi);
    this.hemi.color.lerp(new THREE.Color(0xffffff), 0.45);
    this.sun = new THREE.DirectionalLight(s.sun, s.sunI);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera;
    c.left = -18; c.right = 18; c.top = 18; c.bottom = -18; c.far = 70;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sunDir = new THREE.Vector3(-0.55, Math.max(0.5, s.elev + 0.35), 0.35).normalize();
    scene.add(this.hemi, this.sun, this.sun.target);
    this.scene = scene;
    this.renderPass.scene = scene;
    this.bloom.strength = s.night ? 0.42 : 0.28;
    this.bloom.threshold = s.night ? 0.88 : 0.94;
    return s;
  }

  load(sim) {
    const level = sim.level;
    this.sim = sim;
    const sky = this.environment(level.sky);
    const scene = this.scene;
    this.updaters = [];
    this.faders = [];
    this.particles = new Particles(scene);

    for (const s of level.solids) {
      if (s.hidden) continue;
      let object;
      if (s.mat === 'car') {
        object = M.vehicle('car', 0);
        object.children[0].material = M.mat(s.color, { roughness: 0.35, metalness: 0.3 });
        object.children[1].material = object.children[0].material;
        object.rotation.y = Math.PI / 2;
        object.scale.set(s.s[2] / 3.2, s.s[1] / 1.25, s.s[0] / 1.7);
        object.position.set(s.p[0], s.p[1] - s.s[1] / 2, s.p[2]);
        scene.add(object);
        continue;
      }
      const t = this.textures[s.mat] || this.textures.paving;
      const material = new THREE.MeshStandardMaterial({ map: t.map, ...t.props });
      object = new THREE.Mesh(worldBox(s.s, t.scale), material);
      object.position.set(...s.p);
      if (s.r) object.rotation.set(...s.r);
      object.castShadow = s.s[1] > 0.3 && !s.r;
      object.receiveShadow = true;
      scene.add(object);
      if (s.limbo) {
        const edge = s.p[1] - s.s[1] / 2;
        for (let x = -s.s[0] / 2 + 0.25; x < s.s[0] / 2; x += 0.5) {
          const chip = M.B(0.25, 0.14, s.s[2] + 0.02, Math.round(x * 2) % 2 ? 0x202024 : 0xffc21a, s.p[0] + x, edge + 0.07, s.p[2]);
          scene.add(chip);
        }
      }
      // Tall things can end up between the camera and the cone.
      if (s.s[1] >= 1.5 && s.p[1] + s.s[1] / 2 > 1.5) {
        material.transparent = true;
        this.faders.push({ object, box: new THREE.Box3().setFromObject(object) });
      }
    }

    for (const d of level.decor || []) {
      const { object, update } = M.decor(d, sky.night);
      scene.add(object);
      if (update) this.updaters.push(update);
    }

    this.water = [];
    for (const w of level.water || []) {
      const surface = new THREE.Mesh(
        new THREE.PlaneGeometry(w.s[0], w.s[2], 40, 80),
        new THREE.MeshStandardMaterial({ color: sky.night ? 0x1d4a66 : 0x3f8ea0, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.86 }),
      );
      surface.rotation.x = -Math.PI / 2;
      surface.position.set(w.p[0], w.p[1] + w.s[1] / 2, w.p[2]);
      scene.add(surface);
      this.water.push(surface);
    }

    // Goal beacon (the crew makes its own light).
    this.beacon = null;
    if (!level.practice && !(level.decor || []).some((d) => d.kind === 'crew')) {
      this.beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 0.9, 3, 28, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      this.beacon.position.set(level.goal[0], level.goal[1] + 1.5, level.goal[2]);
      scene.add(this.beacon);
    }

    this.horizon(level, sky);

    this.tapes = sim.tapes.map((t) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.075, 10, 24), new THREE.MeshStandardMaterial({ color: 0xeef6ff, emissive: 0x9fd8ff, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.2 }));
      m.position.set(...t.p);
      scene.add(m);
      return m;
    });

    this.entities = sim.entities.map((e) => this.makeEntity(e));

    // The hero: an outer group follows physics, an inner one adds the waddle.
    this.cone = new THREE.Group();
    this.waddle = M.coneModel(sim.cone.profile.id);
    this.cone.add(this.waddle);
    scene.add(this.cone);
    this.extraCones = [];
    this.pigeonRider = M.pigeon();
    this.pigeonRider.visible = false;
    scene.add(this.pigeonRider);
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.scale.setScalar(sim.cone.profile.size);
    scene.add(this.blob);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.02, 6, 48), new THREE.MeshBasicMaterial({ color: 0xfff2cc, transparent: true, opacity: 0, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    scene.add(this.ring);
    this.ringT = 9;
    this.phase = 0;
    this.land = 0;
    this.sway = new THREE.Quaternion();
    this.wobble = 0;
    this.wobbleT = 0;
    this.yaw = 0;
    this.pitch = 0.35;
    const p = sim.cone.pos;
    this.focus.set(p.x, p.y, p.z);
    this.snapCamera = true;
    this.lookAhead = 1.6; // metres past the cone that the camera aims
    this.ahead = 1.6;
    this.previous = null;
    this.alpha = 1;
  }

  /** The view down the road: the city you are heading for, and your crew's amber light. */
  horizon(level, sky) {
    const [, gy, gz] = level.goal;
    const haze = new THREE.Color(sky.horizon).lerp(new THREE.Color(sky.top), 0.55);
    const wall = new THREE.MeshBasicMaterial({ color: haze, fog: false });
    const glass = new THREE.MeshBasicMaterial({ color: 0xffd890, fog: false });
    const box = new THREE.BoxGeometry(1, 1, 1);
    const block = (material, x, y, z, w, h, d) => {
      const m = new THREE.Mesh(box, material);
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      this.scene.add(m);
    };
    // Fixed pseudo-random layout so the skyline does not change between visits.
    const r = (i, k) => (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453 % 1 + 1) % 1;
    for (let i = 0; i < 26; i++) {
      const x = -65 + i * 5.2 + r(i, 1) * 3;
      const z = gz - 62 - r(i, 2) * 22;
      const w = 3.5 + r(i, 3) * 3.5, top = gy + 5 + r(i, 4) * 13;
      block(wall, x, (top + gy - 16) / 2, z, w, top - gy + 16, 2);
      for (let k = 0; k < (sky.night ? 9 : 3); k++) {
        block(glass, x + (r(i, 5 + k) - 0.5) * w * 0.7, top - 1 - r(i, 20 + k) * 9, z + 1.05, 0.35, 0.45, 0.05);
      }
    }
    // The last district has the crew themselves to look at.
    if ((level.decor || []).some((d) => d.kind === 'crew')) return;
    const mast = new THREE.Vector3(0, gy + 10, gz - 45);
    block(wall, mast.x, mast.y - 10, mast.z, 0.6, 20, 0.6);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffae29, fog: false }));
    lamp.position.copy(mast);
    this.scene.add(lamp);
    this.updaters.push((t) => lamp.scale.setScalar(Math.sin(t * 4) > 0 ? 1 : 0.55));
  }

  makeEntity(e) {
    const scene = this.scene;
    const add = (o) => { scene.add(o); return o; };
    const place = (o) => { o.position.set(e.pos.x, e.pos.y, e.pos.z); };
    switch (e.type) {
      case 'mover': {
        const o = add(e.kind === 'mower' ? M.mower() : e.kind === 'barge' ? M.barge(e.shape.s) : e.kind === 'roomba' ? M.roomba(e.shape.r) : M.lift(e.shape.s));
        return (dt) => { place(o); if (e.kind === 'mower') o.rotation.y = e.yaw; };
      }
      case 'lane': {
        const models = e.vehicles.map((v) => add(M.vehicle(v.kind, v.color)));
        return () => e.vehicles.forEach((v, i) => {
          models[i].position.set(v.pos.x, v.pos.y, v.pos.z);
          models[i].rotation.y = e.dir > 0 ? 0 : Math.PI;
        });
      }
      case 'dog': {
        const o = add(M.dog());
        return (dt, t) => {
          place(o);
          o.rotation.y = e.yaw;
          const { head } = o.userData;
          head.rotation.z += ((e.tilt ? 0.45 : 0) - head.rotation.z) * Math.min(1, dt * 10);
          o.position.y += e.state === 'go' || e.state === 'back' ? Math.abs(Math.sin(t * 12)) * 0.08 : 0;
        };
      }
      case 'ped':
      case 'cleaner': {
        const o = add(M.person(this.sim.entities.indexOf(e), { apron: e.type === 'cleaner' }));
        let fan;
        if (e.type === 'cleaner') {
          const fov = e.d.fov;
          fan = add(new THREE.Mesh(
            new THREE.CircleGeometry(e.d.range, 32, -Math.PI / 2 - fov / 2, fov),
            new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.16, depthWrite: false }),
          ));
          fan.rotation.order = 'YXZ';
          fan.rotation.x = -Math.PI / 2;
        }
        return (dt, t) => {
          place(o);
          o.rotation.y = e.yaw;
          const walking = e.type === 'ped' && !e.waiting && !(e.path.pause > 0);
          const swing = walking ? Math.sin(t * e.d.speed * 4.5) * 0.5 : 0;
          o.userData.legs[0].rotation.x = swing;
          o.userData.legs[1].rotation.x = -swing;
          if (fan) {
            fan.position.set(e.pos.x, e.pos.y + 0.03, e.pos.z);
            fan.rotation.y = e.yaw;
            fan.material.color.setHex(e.alert > 0 ? 0xff3322 : e.seeing ? 0xff9933 : 0xffe27a);
            fan.material.opacity = 0.16 + Math.min(0.4, e.alert);
          }
        };
      }
      case 'pigeon': {
        const o = add(M.pigeon());
        return (dt, t) => {
          o.visible = !e.held && e.away <= 0;
          place(o);
          o.position.y += Math.max(0, Math.sin(t * 5)) * 0.03;
          o.rotation.y = Math.sin(t * 0.7) * 1.6;
          o.userData.wings.forEach((w) => { w.rotation.z = 0; });
        };
      }
      case 'skateboard': {
        const o = add(M.skateboard());
        return () => { place(o); o.rotation.y = e.yaw; };
      }
      case 'stack': {
        const o = add(M.coneModel());
        o.scale.setScalar(0.92);
        return () => { o.visible = !e.worn; place(o); };
      }
      case 'duck': {
        const o = add(M.duck());
        return (dt, t) => {
          place(o);
          o.position.y += Math.sin(t * 2.5 + e.pos.x) * 0.03;
          o.rotation.y = e.yaw;
        };
      }
      default: return () => {};
    }
  }

  onEvent(e) {
    const p = this.sim.cone.pos;
    const P = this.particles;
    switch (e.type) {
      case 'thwump': this.land = 0.35; this.shake = Math.max(this.shake, e.strength * 0.12); P.spawn(p, { n: 14, color: 0xcfc4ae, speed: 2.4, up: 0.5, gravity: -1.5, life: 0.5 }); break;
      case 'perfect': P.spawn(p, { n: 16, color: 0xffd45a, speed: 2, up: 1.5, size: 0.06 }); break;
      case 'tumble': this.shake = 0.08; break;
      case 'slap': this.shake = Math.max(this.shake, e.strength * 0.05); P.spawn(p, { n: 7, color: 0xcfc4ae, speed: 1.3, up: 0.3, gravity: -1.2, life: 0.4, size: 0.055 }); break;
      case 'clatter': this.wobble = Math.max(this.wobble, e.strength); this.wobbleT = 0; break;
      case 'whack': this.shake = 0.28; P.spawn(p, { n: 20, color: 0xffffff, speed: 4, up: 2 }); break;
      case 'bonk': this.wobble = 1; this.wobbleT = 0; this.shake = 0.12; P.spawn({ x: p.x, y: p.y + 0.8, z: p.z }, { n: 8, color: 0xffe070, speed: 2 }); break;
      case 'ding': this.ringT = 0; this.ring.position.set(e.x, e.y - 0.2, e.z); break;
      case 'splash': P.spawn({ x: p.x, y: p.y + 0.4, z: p.z }, { n: 40, color: 0xbfe8ff, speed: 2.4, up: 3.5, gravity: -10, size: 0.09 }); break;
      case 'pigeon': P.spawn(p, { n: 16, color: 0x9aa2b8, speed: 1.6, up: 1, gravity: -1.5, life: 1 }); break;
      case 'tape': P.spawn({ x: e.p[0], y: e.p[1], z: e.p[2] }, { n: 22, color: 0xbfe6ff, speed: 2.4, up: 1.5, size: 0.05 }); break;
      case 'stack': case 'board': case 'checkpoint': P.spawn(p, { n: 10, color: 0xffb040, speed: 1.4, up: 1.6, size: 0.05 }); break;
      case 'respawn': this.snapCamera = true; break;
      default: break;
    }
  }

  update(dt, t) {
    const sim = this.sim, cone = sim.cone;
    const v = cone.vel;
    const speed = Math.hypot(v.x, v.z);

    // Blend the last two physics steps so high-refresh screens do not judder.
    this.cone.position.copy(cone.pos);
    this.cone.quaternion.copy(cone.rot);
    const was = this.previous;
    if (was && this.cone.position.distanceTo(was.position) < 1) {
      this.cone.position.lerp(was.position, 1 - this.alpha);
      this.cone.quaternion.slerp(was.quaternion, 1 - this.alpha);
    }
    const p = this.cone.position;
    const w = this.waddle;
    const walking = cone.grounded && cone.upright && !sim.ride;
    this.phase += dt * (6 + speed * 1.6);
    const sway = walking && speed > 0.4 ? Math.sin(this.phase) * LOOK.waddle * Math.min(1, speed / 3) : 0;
    const lean = walking ? Math.min(0.16, speed * 0.035) : 0;
    const h = cone.heading;
    // Rock side to side about the direction of travel, leaning into it.
    const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(h.x, 0, h.z), sway);
    const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(h.z, 0, -h.x), lean);
    this.sway.slerp(roll.multiply(pitch), Math.min(1, dt * 16));
    // Bumps set the shell rocking for a moment, like a real hollow cone.
    this.wobble = Math.max(0, this.wobble - dt * 1.6);
    const rock = Math.sin(this.wobbleT += dt * 22) * this.wobble * 0.3;
    w.quaternion.setFromAxisAngle(new THREE.Vector3(h.z, 0, -h.x), rock).multiply(this.sway);
    this.land = Math.max(0, this.land - dt * 1.8);
    const squash = cone.charge * 0.3 * (cone.charging ? 1 : 0) + Math.sin(this.land * 18) * this.land * 0.5;
    w.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
    w.position.y = (sim.ride ? 0.16 : 0) + Math.abs(sway) * 0.18;

    const { size, height } = cone.profile;
    while (this.extraCones.length < sim.stacks) {
      const extra = M.coneModel(); // a plain orange one, cut to fit
      extra.position.y = 0.2 * size * (this.extraCones.length + 1);
      extra.scale.setScalar(0.96 * size);
      w.add(extra);
      this.extraCones.push(extra);
    }
    while (this.extraCones.length > sim.stacks) w.remove(this.extraCones.pop());

    this.pigeonRider.visible = sim.glide > 0;
    if (sim.glide > 0) {
      this.pigeonRider.position.set(p.x, p.y + height + 0.03 + sim.stacks * 0.2 * size, p.z);
      this.pigeonRider.rotation.y = Math.atan2(h.x, h.z);
      const flap = Math.sin(t * (sim.gliding ? 28 : 7)) * (sim.gliding ? 0.9 : 0.25);
      this.pigeonRider.userData.wings.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * flap; });
    }

    // Drop shadow: the one cue that makes landings aimable.
    const hit = sim.world.castRay(new RAPIER.Ray({ x: p.x, y: cone.center.y, z: p.z }, { x: 0, y: -1, z: 0 }), 20, true, undefined, undefined, undefined, cone.body);
    this.blob.visible = !!hit;
    if (hit) {
      const y = cone.center.y - hit.timeOfImpact;
      this.blob.position.set(p.x, y + 0.012, p.z);
      this.blob.material.opacity = Math.max(0.12, 0.45 - (p.y - y) * 0.07);
    }

    this.ringT += dt;
    this.ring.visible = this.ringT < 0.8;
    this.ring.scale.setScalar(0.3 + this.ringT * 6);
    this.ring.material.opacity = Math.max(0, 0.8 - this.ringT);

    for (const e of this.entities) e(dt, t);
    for (const u of this.updaters) u(t, sim);
    sim.tapes.forEach((tape, i) => {
      this.tapes[i].visible = !tape.got;
      this.tapes[i].rotation.y = t * 2.2;
      this.tapes[i].position.y = tape.p[1] + Math.sin(t * 2 + i) * 0.08;
    });
    if (this.beacon) this.beacon.material.opacity = 0.14 + Math.sin(t * 3) * 0.05;

    for (const surface of this.water) {
      const a = surface.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 1.7 + t * 1.4) * 0.025 + Math.sin(a.getY(i) * 2.3 + t * 1.9) * 0.02);
      a.needsUpdate = true;
    }

    for (const z of sim.level.updrafts || []) {
      if (Math.random() < dt * 40) {
        this.particles.spawn({ x: z.p[0] + (Math.random() - 0.5) * z.s[0], y: 0.3, z: z.p[2] + (Math.random() - 0.5) * z.s[2] },
          { n: 1, color: 0xd8e8ff, size: 0.045, life: 1.4, gravity: 0, vel: [0, 5.5, 0] });
      }
    }
    for (const z of sim.level.winds || []) {
      const rate = z.active ? 60 : z.warning ? 10 : 0;
      if (Math.random() < dt * rate) {
        const dir = Math.sign(z.force[0]);
        this.particles.spawn({ x: z.p[0] - dir * 4, y: z.p[1] - 1.5 + Math.random() * 1.8, z: z.p[2] + (Math.random() - 0.5) * z.s[2] },
          { n: 1, color: 0xe8e4d0, size: 0.05, life: 0.9, gravity: 0, vel: [dir * (z.active ? 11 : 4), 0, 0] });
      }
    }
    // Dust off the foot with each haul.
    if (cone.dragging && cone.grounded && !cone.upright && speed > 2 && Math.random() < dt * 24) this.particles.spawn(p, { n: 2, color: 0xbfb6a4, speed: 0.5, up: 0.5, gravity: -0.5, life: 0.45, size: 0.06 });
    if (walking && speed > 3.5 && Math.random() < dt * 14) this.particles.spawn(p, { n: 1, color: 0xbfb6a4, speed: 0.4, up: 0.4, gravity: 0, life: 0.4, size: 0.05 });
    this.particles.update(dt);
    this.updateCamera(dt);
  }

  /** Call before each physics step. */
  remember() {
    const c = this.sim.cone;
    this.previous ??= { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
    this.previous.position.copy(c.pos);
    this.previous.quaternion.copy(c.rot);
  }

  updateCamera(dt) {
    const p = this.cone.position;
    // Follow loosely while it lies on its side, so the circle it rolls in shows on screen.
    const k = this.snapCamera ? 1 : Math.min(1, dt * (this.sim.cone.upY < 0.5 ? 2 : 7));
    this.snapCamera = false;
    this.focus.x += (p.x - this.focus.x) * k;
    this.focus.z += (p.z - this.focus.z) * k;
    // Follow height more lazily so hops read as hops.
    this.focus.y += (p.y - this.focus.y) * Math.min(1, k * (p.y < this.focus.y || this.sim.cone.grounded ? 1 : 0.35));
    const dist = LOOK.camera;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    // Aim a little past the cone so more of the road ahead is in frame.
    this.ahead += (this.lookAhead - this.ahead) * Math.min(1, dt * 3);
    const target = new THREE.Vector3(this.focus.x - Math.sin(this.yaw) * this.ahead, this.focus.y + 0.7, this.focus.z - Math.cos(this.yaw) * this.ahead);
    this.camera.position.set(
      target.x + Math.sin(this.yaw) * cp * dist,
      target.y + sp * dist,
      target.z + Math.cos(this.yaw) * cp * dist,
    );
    this.shake = Math.max(0, this.shake - dt * 0.8);
    this.camera.position.x += (Math.random() - 0.5) * this.shake;
    this.camera.position.y += (Math.random() - 0.5) * this.shake;
    this.camera.lookAt(target.x, target.y - 0.15, target.z);

    const dir = new THREE.Vector3(p.x, p.y + 0.5, p.z).sub(this.camera.position);
    const len = dir.length();
    const ray = new THREE.Ray(this.camera.position, dir.normalize());
    const point = new THREE.Vector3();
    for (const f of this.faders) {
      // Hidden line of sight, or a tall wall standing between the camera and the cone.
      const wall = f.box.min.z > p.z + 0.5 && f.box.min.z < this.camera.position.z + 0.5 &&
        f.box.max.y > p.y + 1.2 && f.box.max.x > p.x - 3 && f.box.min.x < p.x + 3;
      const blocked = wall || (ray.intersectBox(f.box, point) && point.distanceTo(this.camera.position) < len - 0.3);
      const m = f.object.material;
      m.opacity += ((blocked ? 0.22 : 1) - m.opacity) * Math.min(1, dt * 10);
    }

    this.sun.target.position.copy(target);
    this.sun.position.copy(target).addScaledVector(this.sunDir, 30);
  }

  render() {
    this.composer.render();
  }
}
