// District 4: night. Rush-hour traffic, scaffolding, rooftop updrafts, and a bus.
import { box, ground, bounds, land } from './util.js';

const lane = (z, dir, speed, kind, count, phase) => ({
  type: 'lane', z, from: -34 * dir, to: 34 * dir, speed, kind, count, phase,
  stop: 'crossing', stopX: -3 * dir,
});

export default {
  id: 'downtown',
  title: 'Downtown Rush Hour',
  subtitle: 'Fifth & Main · everybody is going home',
  sky: 'night',
  spawn: [0, 0, 1.5],
  goal: [0, 6.6, -59],
  killY: -5,
  solids: [
    ground(-12, 12, 4, -4, 'paving'),
    ground(-36, 36, -4, -18, 'road'),
    ground(-12, 12, -18, -44, 'paving'),
    // Bus shelter, reachable by way of a bin: drop from here onto the buses.
    box(6.2, 7.4, 0, 1.05, -2.6, -3.8, 'bin'),
    box(3.4, 5.9, 2.0, 2.2, -2.2, -4.1, 'shelter'),
    // Scaffolding.
    box(-1.5, 1.5, 0.9, 1.1, -23, -25.4, 'scaffold'),
    box(2.2, 5.2, 2.0, 2.2, -24.5, -27, 'scaffold'),
    box(-1.6, 1.2, 3.1, 3.3, -26.5, -29.2, 'scaffold'),
    // First rooftop.
    box(-5, 5, 0, 3.3, -30, -36, 'building'),
    // Second rooftop: the vent on the street between them blows you up to it.
    box(-5, 5, 0, 6.6, -40, -47, 'building'),
    box(-2, 2, 0, 0.2, -36, -40, 'vent'),
    // Gap hop to the crane deck and the ramp out of town.
    box(-2.5, 2.5, 6.2, 6.6, -48.8, -52.4, 'scaffold'),
    box(-5, 5, 0, 6.6, -54.4, -63, 'building'),
    ground(-12, 12, -44, -66, 'paving', -0.01),
    ...bounds(12, 4, -66, -4, 16),
  ],
  // Falling off the rooftops puts you back on them.
  drops: [{ p: [0, 1.5, -53.5], s: [26, 5, 25] }],
  updrafts: [{ p: [0, 4.2, -38.2], s: [4, 8.4, 3], strength: 44, max: 7 }],
  stops: [{ id: 'crossing', p: [0, 0.4, -3.1], s: [2.4, 1.5, 1.6], duration: 7 }],
  entities: [
    lane(-6.5, 1, 7.5, 'bus', 3, 0.1),
    lane(-11, -1, 9, 'car', 4, 0.4),
    lane(-15.5, 1, 8, 'van', 3, 0.7),
    { type: 'ped', path: [[-9, 0, -20.5], [9, 0, -20.5]], speed: 1.9 },
    { type: 'ped', path: [[8, 0, -0.5], [-8, 0, -0.5]], speed: 1.4, wait: 1 },
    { type: 'stack', p: [-6, 0, -21.5] },
    { type: 'pigeon', p: [3.5, 3.3, -33] },
  ],
  checkpoints: [[0, 0, -19.5], [0, 3.3, -31.5], [0, 6.6, -42]],
  tapes: [[9, 2.5, -6.5], [4, 3.0, -25.6], [0, 8.2, -38.5]],
  hints: [
    { p: [0, 0, 1], r: 3, text: 'You ARE a safety hazard. Stand still on the striped patch and traffic will stop.' },
    { p: [0, 0, -19.5], r: 3, text: 'Up the scaffolding. Charge your hops.' },
    { p: [0, 3.3, -34], r: 3, text: 'A rooftop vent. Hop into the updraft and drift forward at the top.' },
  ],
  decor: [
    land(-70, 70, 30, -120, -0.08, 0x23253a),
    { kind: 'tower', p: [-18, 0, -2], h: 18 }, { kind: 'tower', p: [18, 0, 0], h: 24 },
    { kind: 'tower', p: [-19, 0, -26], h: 28 }, { kind: 'tower', p: [19, 0, -30], h: 16 },
    { kind: 'tower', p: [-16, 0, -48], h: 22 }, { kind: 'tower', p: [17, 0, -55], h: 30 },
    { kind: 'tower', p: [0, 0, -76], h: 20 },
    { kind: 'trafficlight', p: [-3.4, 0, -3.8] }, { kind: 'trafficlight', p: [3.4, 0, -18.2], ry: Math.PI },
    { kind: 'crosswalk', p: [0, 0.01, -11], s: [5, 14] },
    { kind: 'stopspot', p: [0, 0.02, -3.1], s: [2.4, 1.6] },
    { kind: 'lamp', p: [-7, 0, -3.5] }, { kind: 'lamp', p: [10, 0, -18.5] }, { kind: 'lamp', p: [-10, 0, -34] },
    { kind: 'arch', p: [0, 6.6, -61.5] },
  ],
};
