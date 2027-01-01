// The inciting incident: a careless elbow, a pickup truck, and one very small cone.
import * as THREE from 'three';
import * as M from './models.js';

export const INTRO_LENGTH = 9;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, k) => a + (b - a) * k;

const CAPTIONS = [
  [0, '5:58 PM. The road crew sets up for the night shift.'],
  [2.4, 'One careless elbow…'],
  [4.4, '…one pickup truck going the other way.'],
  [6.8, 'Get back to your crew before the shift ends.'],
];

/** The stretch of road the intro and the cone select both stand on. */
function street(view) {
  view.environment('golden');
  const scene = view.scene;
  const add = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); scene.add(o); return o; };

  add(M.B(80, 1, 12, 0x3a3b42, 0, 0, 0), 0, -0.5, 0);
  add(M.B(80, 1, 30, 0x55803f, 0, 0, 0), 0, -0.52, -21);
  add(M.B(80, 1, 30, 0x55803f, 0, 0, 0), 0, -0.52, 21);
  for (let x = -38; x < 40; x += 4) add(M.B(2, 0.02, 0.18, 0xe8d68c, 0, 0, 0), x, 0.01, 1.5);
  for (const x of [-18, -9, 2, 11, 20]) scene.add(M.decor({ kind: 'tree', p: [x, 0, -9] }).object);
  scene.add(M.decor({ kind: 'house', p: [-6, 0, -14], color: 0xe8c9a0, ry: -Math.PI / 2 }).object);
  return { scene, add };
}

/** The cones side by side, close up, for picking one. */
export function buildSelect(view, ids) {
  const { add } = street(view);
  const cones = ids.map((id) => add(M.coneModel(id), 0, 0, -3));
  // Far enough up the road that the markings are behind the camera.
  view.camera.position.set(0, 1.25, 0.9);
  view.camera.lookAt(0, -0.05, -3);
  view.sun.position.set(-14, 16, 12);
  let chosen = null;
  return {
    highlight(id) { chosen = id; },
    update(t) {
      // Close ranks on a tall, narrow screen so that none of them is cut off.
      const spacing = Math.min(1.25, 0.4 + 0.9 * view.camera.aspect);
      // and aim lower there, which lifts them clear of the stacked cards.
      view.camera.lookAt(0, view.camera.aspect < 0.8 ? -0.75 : -0.05, -3);
      cones.forEach((cone, i) => {
        cone.position.x = (i - (ids.length - 1) / 2) * spacing;
        const on = ids[i] === chosen;
        cone.rotation.set(0, t * 0.6, on ? Math.sin(t * 7) * 0.1 : 0);
        cone.position.y = on ? Math.abs(Math.sin(t * 3.5)) * 0.18 : 0;
      });
    },
  };
}

export function buildIntro(view, coneId) {
  const { scene, add } = street(view);

  const crew = [-4.6, -3.6, -2.6].map((x) => add(M.coneModel(), x, 0, -0.6));
  const hero = add(M.coneModel(coneId), -0.9, 0, -0.6);
  const worker = add(M.person(3, { apron: false }), 0.9, 0, -2.6);
  worker.add(M.B(0.5, 0.45, 0.42, 0xe6ff3a, 0, 1.15, 0), M.B(0.4, 0.16, 0.4, 0xffd21a, 0, 1.83, 0));

  const truck = new THREE.Group();
  const paint = 0x2f7f9c;
  truck.add(
    M.B(1.5, 0.9, 1.7, paint, 1.55, 0.9, 0), M.B(1.1, 0.7, 1.6, paint, 1.35, 1.65, 0), M.B(1.12, 0.45, 1.62, 0x1d2c3d, 1.4, 1.68, 0),
    M.B(2.4, 0.12, 1.7, 0x25262a, -0.4, 0.62, 0), M.B(2.4, 0.5, 0.1, paint, -0.4, 0.9, 0.8), M.B(2.4, 0.5, 0.1, paint, -0.4, 0.9, -0.8), M.B(0.1, 0.5, 1.7, paint, -1.6, 0.9, 0),
  );
  for (const x of [-1, 1.5]) {
    for (const z of [-0.8, 0.8]) {
      truck.add(M.wheel(0.34, 0.24, x, 0.34, z));
    }
  }
  add(truck, -30, 0, 1.2);

  view.camera.position.set(0, 3, 8.5);
  view.camera.lookAt(-1, 0.8, 0);
  view.sun.position.set(-14, 16, 12);

  return {
    caption: (t) => CAPTIONS.filter(([at]) => t >= at).pop()[1],
    update(t) {
      crew.forEach((c, i) => { c.rotation.z = Math.sin(t * 2 + i) * 0.02; });
      // Worker backs into the hero.
      worker.position.set(lerp(0.9, -0.5, clamp01((t - 1.4) / 1.6)), 0, lerp(-2.6, -1.1, clamp01((t - 1.4) / 1.6)));
      worker.rotation.y = Math.PI * 0.9;
      worker.userData.legs[0].rotation.x = t > 1.4 && t < 3 ? Math.sin(t * 9) * 0.4 : 0;
      worker.userData.legs[1].rotation.x = -worker.userData.legs[0].rotation.x;

      const truckX = t < 5.6 ? lerp(-16, -0.6, clamp01((t - 1.6) / 2.4)) : -0.6 + (t - 5.6) ** 2 * 2.6;
      truck.position.x = truckX;

      const flight = clamp01((t - 3) / 1.15);
      if (t < 3) {
        hero.position.set(-0.9 + Math.sin(t * 30) * (t > 2.7 ? 0.04 : 0), 0, -0.6);
        hero.rotation.set(0, 0, 0);
      } else if (flight < 1) {
        hero.position.set(lerp(-0.9, -1, flight), Math.sin(flight * Math.PI) * 2.4 + flight * 0.7, lerp(-0.6, 1.2, flight));
        hero.rotation.set(flight * Math.PI * 2, 0, flight * 1.2);
      } else {
        // Rattling around in the truck bed.
        hero.position.set(truckX - 0.5, 0.7 + Math.abs(Math.sin(t * 11)) * 0.14, 1.2);
        hero.rotation.set(0, 0, Math.sin(t * 8) * 0.25);
      }
      view.camera.position.x = lerp(0, Math.min(truckX, 7), clamp01((t - 5.6) / 2));
      view.camera.lookAt(view.camera.position.x - 1, 0.8, 0);
    },
  };
}
