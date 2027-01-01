// Low-poly models built from primitives. Each builder returns a THREE.Group whose
// origin matches the simulation entity it draws.
import * as THREE from 'three';
import { coneSkin, sign, windows } from './textures.js';
import { profileFor } from '../sim/profiles.js';

const mats = new Map();
export function mat(color, props = {}) {
  const key = `${color}|${JSON.stringify(props)}`;
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...props }));
  return mats.get(key);
}
const glow = (color, strength = 1.6) => mat(color, { emissive: color, emissiveIntensity: strength });

const geos = new Map();
const geo = (key, make) => (geos.has(key) ? geos.get(key) : geos.set(key, make()).get(key));

function mesh(g, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  return o;
}
export const B = (w, h, d, color, x, y, z, props) =>
  mesh(geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), typeof color === 'object' ? color : mat(color, props), x, y, z);
const C = (r1, r2, h, color, x, y, z, seg = 14) =>
  mesh(geo(`c${r1},${r2},${h},${seg}`, () => new THREE.CylinderGeometry(r1, r2, h, seg)), typeof color === 'object' ? color : mat(color), x, y, z);
const S = (r, color, x, y, z) =>
  mesh(geo(`s${r}`, () => new THREE.SphereGeometry(r, 14, 10)), typeof color === 'object' ? color : mat(color), x, y, z);
export const wheel = (r, width, x, y, z) => {
  const w = C(r, r, width, 0x141416, x, y, z);
  w.rotation.x = Math.PI / 2;
  return w;
};
export const group = (...kids) => {
  const g = new THREE.Group();
  if (kids.length) g.add(...kids);
  return g;
};

const skins = new Map();
/** A cone of the given profile. The outer group is left unscaled for animation to use. */
export function coneModel(id) {
  const profile = profileFor(id);
  const { id: key, size, sides, look } = profile;
  if (!skins.has(key)) {
    const t = coneSkin(look);
    skins.set(key, new THREE.MeshStandardMaterial({
      map: t.map, roughness: 0.48, emissive: 0xffffff, emissiveMap: t.glow, emissiveIntensity: 0.22, side: THREE.DoubleSide,
      flatShading: sides === 3,
    }));
  }
  if (sides === 3) return group(threeSided(profile, skins.get(key)));
  const base = C(0.33, 0.34, 0.08, mat(look.base, { roughness: 0.9 }), 0, 0.04, 0, 8);
  const collar = C(0.235, 0.25, 0.03, look.collar, 0, 0.095, 0, 24);
  const body = mesh(new THREE.CylinderGeometry(0.058, 0.22, 0.84, 28, 1, true), skins.get(key), 0, 0.5, 0);
  const lip = mesh(new THREE.TorusGeometry(0.058, 0.014, 8, 20), mat(look.collar), 0, 0.92, 0);
  lip.rotation.x = Math.PI / 2;
  const hole = mesh(new THREE.CircleGeometry(0.052, 16), mat(0x150a05), 0, 0.915, 0, false);
  hole.rotation.x = -Math.PI / 2;
  const shape = group(base, collar, body, lip, hole);
  shape.scale.setScalar(size);
  return group(shape);
}

/** Flat faces with corners where the collider has them: the first along +x. */
function threeSided({ baseR, baseH, botR, topR, height, look }, skin) {
  const prism = (top, bottom, h, y, material, open = false) =>
    mesh(new THREE.CylinderGeometry(top, bottom, h, 3, 1, open, Math.PI / 2), material, 0, y, 0);
  const lip = mesh(new THREE.TorusGeometry(topR, 0.014, 6, 3), mat(look.collar), 0, height, 0);
  lip.rotation.x = Math.PI / 2;
  const hole = mesh(new THREE.CircleGeometry(topR * 0.8, 3), mat(0x150a05), 0, height - 0.005, 0, false);
  hole.rotation.x = -Math.PI / 2;
  return group(
    prism(baseR, baseR, baseH, baseH / 2, mat(look.base, { roughness: 0.9, flatShading: true })),
    prism(botR * 1.06, botR * 1.12, 0.03, baseH + 0.015, mat(look.collar, { flatShading: true })),
    prism(topR, botR, height - baseH, (height + baseH) / 2, skin, true),
    lip, hole,
  );
}

export function vehicle(kind, colorIndex) {
  const palette = [0x3f7fbf, 0xc4453c, 0xe8e2d4, 0x2f9c7c, 0xd9a032, 0x8a5fb0];
  const color = kind === 'bus' ? 0xc93a32 : palette[colorIndex % palette.length];
  const g = group();
  const size = { car: [3.2, 1.25, 1.7], van: [3.8, 1.9, 1.9], truck: [5.6, 2.4, 2.1], bus: [7.5, 1.9, 2.2] }[kind];
  const [w, h, d] = size;
  const glass = mat(0x1d2c3d, { roughness: 0.15, metalness: 0.6 });
  // The model faces +x and is mirrored for the other direction.
  if (kind === 'car') {
    g.add(B(w, 0.55, d, color, 0, 0.55, 0, { roughness: 0.35, metalness: 0.3 }), B(1.7, 0.43, d - 0.16, color, -0.3, 1.04, 0), B(1.5, 0.34, d - 0.12, glass, -0.3, 1.02, 0));
  } else if (kind === 'truck') {
    g.add(B(1.5, 1.7, d, color, w / 2 - 0.75, 1.15, 0), B(0.05, 0.6, d - 0.3, glass, w / 2, 1.6, 0), B(3.8, 2.0, d, 0xd8d4ca, -0.9, 1.4, 0), B(w, 0.2, d - 0.4, 0x25262a, 0, 0.45, 0));
  } else {
    g.add(B(w, h - 0.32, d, color, 0, 0.32 + (h - 0.32) / 2, 0, { roughness: 0.35, metalness: 0.25 }));
    g.add(B(w * 0.86, 0.5, d + 0.02, glass, kind === 'van' ? 0.35 : 0, h - 0.55, 0), B(0.05, 0.6, d - 0.25, glass, w / 2, h - 0.6, 0));
    if (kind === 'bus') g.add(B(w * 0.9, 0.08, d * 0.8, 0xefe6d8, 0, h - 0.035, 0), B(w, 0.14, d + 0.04, 0xefe6d8, 0, 0.75, 0));
  }
  for (const x of [-w * 0.32, w * 0.32]) {
    for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) {
      const wheel = C(0.34, 0.34, 0.24, 0x141416, x, 0.34, z);
      wheel.rotation.x = Math.PI / 2;
      g.add(wheel);
    }
  }
  for (const z of [-d / 2 + 0.3, d / 2 - 0.3]) {
    g.add(B(0.06, 0.16, 0.26, glow(0xfff1c0, 2.4), w / 2 + 0.01, 0.65, z), B(0.06, 0.16, 0.26, glow(0xff2a1a, 1.6), -w / 2 - 0.01, 0.65, z));
  }
  return g;
}

export function mower() {
  const g = group(B(0.8, 0.28, 1, 0xc8352b, 0, 0.3, 0), B(0.4, 0.2, 0.4, 0x2a2a2e, 0, 0.52, 0.05));
  const handle = B(0.5, 0.06, 0.06, 0x8c8f96, 0, 0.85, -0.75);
  g.add(handle, B(0.05, 0.75, 0.05, 0x8c8f96, -0.25, 0.6, -0.6), B(0.05, 0.75, 0.05, 0x8c8f96, 0.25, 0.6, -0.6));
  for (const [x, z] of [[-0.42, 0.35], [0.42, 0.35], [-0.42, -0.35], [0.42, -0.35]]) {
    const w = C(0.16, 0.16, 0.12, 0x151517, x, 0.16, z);
    w.rotation.z = Math.PI / 2;
    g.add(w);
  }
  g.add(S(0.07, glow(0xffb020), 0, 0.66, 0.18));
  return g;
}

export function barge([w, h, d]) {
  const g = group(B(w, h, d, 0x7a4b34, 0, h / 2, 0), B(w + 0.08, 0.1, d + 0.08, 0x2f4d4a, 0, h - 0.14, 0));
  for (let x = -w / 2 + 0.4; x < w / 2; x += 0.55) g.add(B(0.48, 0.02, d - 0.35, 0xa87a4f, x, h + 0.005, 0));
  return g;
}

export function roomba(r) {
  return group(C(r, r, 0.16, mat(0x2d3038, { roughness: 0.3, metalness: 0.5 }), 0, 0.09, 0, 28), C(r * 0.45, r * 0.45, 0.02, 0x50555f, 0, 0.175, 0, 24), S(0.05, glow(0x3cf0a0, 2.5), 0, 0.18, r * 0.65));
}

export function lift([w, h, d]) {
  return group(B(w, h, d, 0xe0a528, 0, h / 2, 0), B(w * 0.9, 0.06, 0.06, 0x303036, 0, -0.35, 0), B(0.08, 3, 0.08, 0x55585f, 0, -1.5, 0));
}

export function dog() {
  const fur = 0xc88b4a, dark = 0x6f4a2a;
  const head = group(B(0.34, 0.3, 0.32, fur, 0, 0, 0), B(0.18, 0.14, 0.18, 0xe6c79a, 0, -0.07, 0.22), S(0.045, 0x1a1210, 0, -0.04, 0.32),
    B(0.08, 0.2, 0.12, dark, -0.2, 0.06, -0.02), B(0.08, 0.2, 0.12, dark, 0.2, 0.06, -0.02), S(0.028, 0x140d08, -0.09, 0.05, 0.165), S(0.028, 0x140d08, 0.09, 0.05, 0.165));
  head.position.set(0, 0.68, 0.28);
  const g = group(B(0.4, 0.34, 0.62, fur, 0, 0.38, -0.04), head, B(0.08, 0.08, 0.3, dark, 0, 0.55, -0.42), B(0.3, 0.06, 0.32, 0xc0392b, 0, 0.55, 0.22));
  for (const [x, z] of [[-0.15, 0.2], [0.15, 0.2], [-0.15, -0.28], [0.15, -0.28]]) g.add(B(0.1, 0.24, 0.1, dark, x, 0.12, z));
  g.userData = { head };
  return g;
}

export function person(i, { apron } = {}) {
  const shirts = [0x3d6fb3, 0xb3503d, 0x4f8f62, 0x8a62a8, 0xc9973c];
  const shirt = apron ? 0x2f7f86 : shirts[i % shirts.length];
  const leg = (x) => {
    const hip = group(B(0.16, 0.7, 0.18, 0x2c3140, 0, -0.35, 0), B(0.18, 0.1, 0.3, 0x18181c, 0, -0.69, 0.06));
    hip.position.set(x, 0.74, 0);
    return hip;
  };
  const legs = [leg(-0.13), leg(0.13)];
  const head = group(S(0.2, [0xe8b894, 0xa9714d, 0xf2cfae, 0x7d5238][i % 4], 0, 0, 0), S(0.21, 0x33231a, 0, 0.06, -0.04));
  head.position.set(0, 1.62, 0);
  const g = group(...legs, C(0.22, 0.27, 0.68, shirt, 0, 1.08, 0), head, B(0.1, 0.6, 0.12, shirt, -0.33, 1.1, 0), B(0.1, 0.6, 0.12, shirt, 0.33, 1.1, 0));
  if (apron) {
    const broom = group(B(0.05, 1.3, 0.05, 0x9a7148, 0, 0.65, 0), B(0.42, 0.14, 0.12, 0xd9b04a, 0, 0.07, 0));
    broom.position.set(0.42, 0, 0.3);
    broom.rotation.x = -0.25;
    g.add(broom, B(0.34, 0.5, 0.04, 0xe8e0cc, 0, 0.98, 0.25), C(0.22, 0.22, 0.09, 0x2f7f86, 0, 1.79, 0));
  }
  g.userData = { legs, head };
  return g;
}

export function pigeon() {
  const wings = [-1, 1].map((s) => {
    const w = group(B(0.26, 0.04, 0.2, 0x8b93a6, s * 0.13, 0, 0), B(0.1, 0.035, 0.14, 0x4b5266, s * 0.3, 0, -0.02));
    w.position.set(s * 0.08, 0.2, 0);
    return w;
  });
  const body = S(0.13, 0x8f98ad, 0, 0.17, 0);
  body.scale.set(1, 0.9, 1.35);
  const g = group(body, S(0.08, 0x6d7690, 0, 0.31, 0.13), S(0.06, 0x4f8f7a, 0, 0.25, 0.1), B(0.04, 0.03, 0.08, 0xe0a050, 0, 0.3, 0.22),
    B(0.14, 0.03, 0.14, 0x565d72, 0, 0.17, -0.2), B(0.025, 0.09, 0.025, 0xd06a50, -0.05, 0.045, 0), B(0.025, 0.09, 0.025, 0xd06a50, 0.05, 0.045, 0), ...wings);
  g.userData = { wings };
  return g;
}

export function skateboard() {
  const g = group(B(0.34, 0.05, 1, 0x35a0a8, 0, 0.13, 0), B(0.3, 0.012, 0.85, 0x232327, 0, 0.162, 0));
  for (const [x, z] of [[-0.15, 0.34], [0.15, 0.34], [-0.15, -0.34], [0.15, -0.34]]) {
    const w = C(0.06, 0.06, 0.07, 0xf0e4c8, x, 0.06, z);
    w.rotation.z = Math.PI / 2;
    g.add(w);
  }
  return g;
}

export function duck() {
  const body = S(0.24, 0xf1ead8, 0, 0.17, 0);
  body.scale.set(0.9, 0.7, 1.3);
  return group(body, S(0.13, 0x2f7a52, 0, 0.44, 0.22), B(0.12, 0.05, 0.14, 0xf0a030, 0, 0.42, 0.37), S(0.022, 0x111111, -0.07, 0.48, 0.31), S(0.022, 0x111111, 0.07, 0.48, 0.31), B(0.14, 0.08, 0.14, 0xd8d0bc, 0, 0.24, -0.3));
}

/** Static scenery. Returns {object, update?}. */
export function decor(d, night) {
  const g = group();
  g.position.set(...d.p || [0, 0, 0]);
  if (d.ry) g.rotation.y = d.ry;
  let update;
  switch (d.kind) {
    case 'slab': {
      // Scenery only: the land the playable strip sits in.
      const land = mesh(new THREE.BoxGeometry(...d.s), mat(d.color, { roughness: 1 }), 0, 0, 0, false);
      if (d.r) land.rotation.set(...d.r);
      g.add(land);
      break;
    }
    case 'house': {
      g.add(B(5, 3.2, 6, d.color, 0, 1.6, 0));
      const roof = mesh(new THREE.ConeGeometry(4.6, 2.2, 4), mat(0x6d3f3a), 0, 4.3, 0);
      roof.rotation.y = Math.PI / 4;
      g.add(roof, B(0.1, 1.7, 1, 0x5a3b2c, 2.52, 0.85, 1.6));
      for (const z of [-1.7, 0]) g.add(B(0.08, 1, 1.1, glow(0xffcf7a, night ? 1.3 : 0.45), 2.52, 1.8, z));
      g.add(B(0.6, 1.3, 0.6, 0x7a4a40, -1.4, 4.4, -1.6));
      break;
    }
    case 'shop': {
      g.add(B(4, 3.6, 9, d.color, 0, 1.8, 0), B(0.1, 1.9, 7.4, glow(0xffdda0, 0.55), 2.03, 1.2, 0), B(1, 0.16, 8, 0x3b2f4a, 2.4, 2.4, 0));
      for (const z of [-2.4, 0, 2.4]) g.add(B(0.14, 1.9, 0.1, 0x3b2f4a, 2.05, 1.2, z));
      const board = mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshStandardMaterial({ map: sign(d.name, '#2a2238'), emissive: 0xffffff, emissiveMap: sign(d.name, '#000', '#fff'), emissiveIntensity: 0.28 }), 2.08, 3.05, 0, false);
      board.rotation.y = Math.PI / 2;
      g.add(board);
      break;
    }
    case 'fence': {
      const [x0, y0, z0] = d.from, [x1, , z1] = d.to;
      g.position.set(0, y0, 0);
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 0.5);
      const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1.1, 0.34), mat(0xe9e2d0), n);
      const o = new THREE.Object3D();
      for (let i = 0; i < n; i++) {
        const z = z0 + ((z1 - z0) * i) / n;
        o.position.set(x0 + ((x1 - x0) * i) / n, 0.55 - (z < -40 ? ((-40 - z) / 16) * 3 : 0), z);
        o.updateMatrix();
        posts.setMatrixAt(i, o.matrix);
      }
      posts.castShadow = true;
      g.add(posts);
      break;
    }
    case 'tree': {
      g.add(C(0.2, 0.3, 2, 0x6b4a32, 0, 1, 0));
      g.add(S(1.25, 0x4f7a3c, 0, 2.7, 0), S(0.9, 0x5f8c46, 0.7, 2.35, 0.3), S(0.85, 0x436b35, -0.7, 2.5, -0.2), S(0.8, 0x6b9a4e, 0.1, 3.5, 0.1));
      break;
    }
    case 'lamp': {
      g.add(C(0.06, 0.09, 3.4, 0x34363d, 0, 1.7, 0), B(0.5, 0.1, 0.5, 0x34363d, 0, 3.45, 0), S(0.19, glow(0xffc768, night ? 3 : 1.1), 0, 3.25, 0));
      if (night) {
        const l = new THREE.PointLight(0xffb45a, 9, 11, 1.6);
        l.position.set(0, 3.1, 0);
        g.add(l);
      }
      break;
    }
    case 'busstop': {
      g.add(B(3.4, 0.14, 1.4, 0x3b6a78, 0, 2.5, 0), B(3.2, 1.9, 0.08, mat(0x9fd0dc, { transparent: true, opacity: 0.35 }), 0, 1.35, -0.55), B(0.1, 2.5, 0.1, 0x2c333a, -1.6, 1.25, 0.5), B(0.1, 2.5, 0.1, 0x2c333a, 1.6, 1.25, 0.5), B(2.2, 0.1, 0.4, 0x8a6140, 0, 0.55, -0.25));
      break;
    }
    case 'parasol': {
      g.add(C(0.03, 0.03, 1.5, 0x6d6f76, 0, 0.75, 0), mesh(new THREE.ConeGeometry(1.1, 0.4, 10), mat(0xc8503c), 0, 1.65, 0));
      break;
    }
    case 'arch': {
      g.add(B(0.3, 3, 0.3, 0x3c3f47, -1.8, 1.5, 0), B(0.3, 3, 0.3, 0x3c3f47, 1.8, 1.5, 0));
      const board = mesh(new THREE.PlaneGeometry(4, 0.8), new THREE.MeshStandardMaterial({ map: sign('NEXT STOP  →', '#1f5a48'), emissive: 0x335544 }), 0, 3.1, 0.17, false);
      g.add(board, B(4, 0.86, 0.3, 0x1f5a48, 0, 3.1, 0));
      break;
    }
    case 'reeds': {
      for (let i = 0; i < 22; i++) {
        const x = ((i * 37) % 17) / 10 - 0.8, z = ((i * 53) % 23) / 10 - 1.1;
        g.add(B(0.05, 0.7 + (i % 4) * 0.2, 0.05, 0x708a3c, x, 0.4, z));
      }
      break;
    }
    case 'tower': {
      const tex = windows('#39415a', night ? 0.45 : 0.15);
      tex.repeat.set(1, d.h / 12);
      const m = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: night ? 0.75 : 0.25, roughness: 0.6 });
      g.add(mesh(new THREE.BoxGeometry(8, d.h, 8), m, 0, d.h / 2, 0, false), B(8.4, 0.5, 8.4, 0x2a2f42, 0, d.h + 0.25, 0));
      break;
    }
    case 'trafficlight': {
      const red = B(0.18, 0.18, 0.06, mat(0x3a1210, { emissive: 0xff3020, emissiveIntensity: 0 }), 0, 3.0, 0.16);
      red.material = red.material.clone();
      g.add(C(0.07, 0.09, 2.7, 0x2d3036, 0, 1.35, 0), B(0.34, 0.8, 0.28, 0x22242a, 0, 2.8, 0), red, B(0.18, 0.18, 0.06, glow(0x30d070, 0.8), 0, 2.6, 0.16));
      update = (t, sim) => { red.material.emissiveIntensity = Object.values(sim.halts).some((v) => v > 0) ? 3 : 0.1; };
      break;
    }
    case 'crosswalk': {
      const [w, len] = d.s;
      for (let z = -len / 2 + 0.6; z < len / 2; z += 1.4) g.add(B(w, 0.012, 0.65, 0xe8e4d8, 0, 0, z));
      break;
    }
    case 'stopspot': {
      const [w, dp] = d.s;
      const paint = new THREE.MeshStandardMaterial({ color: 0xffc820, emissive: 0xffa000, emissiveIntensity: 0.5 });
      for (let x = -w / 2 + 0.25; x < w / 2; x += 0.55) {
        const stripe = mesh(new THREE.BoxGeometry(0.22, 0.012, dp * 0.9), paint, x, 0, 0, false);
        stripe.rotation.y = 0.5;
        g.add(stripe);
      }
      update = (t) => { paint.emissiveIntensity = 0.4 + Math.sin(t * 3) * 0.3; };
      break;
    }
    case 'pillar':
      g.add(B(1.6, 7.6, 1.6, 0x8f8b84, 0, 3.6, 0), B(5.5, 0.5, 1.8, 0x8f8b84, 0, 6.9, 0));
      break;
    case 'crew': {
      const lights = [];
      for (const [i, x] of [-2.6, -1.7, -0.85, 0.85, 1.7, 2.6].entries()) {
        const c = coneModel();
        c.position.set(x, 0, -Math.abs(x) * 0.25);
        c.scale.setScalar(i === 2 || i === 3 ? 1.15 : 0.95 - (i % 2) * 0.2);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffa000, emissive: 0xff9500 }));
        lamp.position.y = 1.0;
        c.add(lamp);
        lights.push(lamp);
        g.add(c);
      }
      const amber = new THREE.PointLight(0xff9a10, 20, 16, 1.6);
      amber.position.set(0, 2, 0.5);
      const board = mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshStandardMaterial({ map: sign('ROAD CREW · NIGHT SHIFT', '#d97a12', '#1d1204'), emissive: 0x442200 }), 0, 1.9, -1.4, false);
      g.add(amber, board, B(0.08, 1.5, 0.08, 0x44464c, -1.6, 0.75, -1.42), B(0.08, 1.5, 0.08, 0x44464c, 1.6, 0.75, -1.42));
      update = (t) => {
        const on = Math.sin(t * 4.5) > 0;
        lights.forEach((l, i) => { l.material.emissiveIntensity = (i % 2 === 0) === on ? 4 : 0.15; });
        amber.intensity = on ? 22 : 9;
      };
      break;
    }
    default: break;
  }
  return { object: g, update };
}
