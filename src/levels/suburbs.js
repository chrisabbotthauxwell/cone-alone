// District 1: golden hour. Teaches walk, hop, charged hop, flop, ding, and the skateboard.
import { box, ground, ramp, bounds, land } from './util.js';

const verge = 0x4c7038;
const slope = (x0, x1) => ({ ...ramp(x0, x1, -40, -0.04, -56, -3.04, 'grass'), kind: 'slab', color: verge });

const lawn = (z, path) => ({ type: 'mover', kind: 'mower', r: 0.55, h: 0.6, speed: 2.4, hazard: true, path: [[-path, 0, z], [path, 0, z]], wait: 0.5 });

export default {
  id: 'suburbs',
  title: 'The Suburbs',
  subtitle: 'Maple Close · you fell off the truck',
  sky: 'golden',
  spawn: [0, 0, 0],
  goal: [0, -3, -66],
  killY: -9,
  solids: [
    ground(-6, 6, 4, -5, 'asphalt'),
    ground(-6, 6, -5, -9, 'grass', 0.3),
    ground(-6, 6, -9, -22, 'asphalt'),
    // A pile of moving boxes: needs a properly charged hop.
    box(-6, 6, 0, 0.95, -13.2, -13.9, 'cardboard'),
    // Half-shut garage door: roll under it.
    box(-6, 6, 0.68, 2.3, -18.9, -19.1, 'garage', { limbo: true }),
    ground(-6, 6, -22, -31, 'grass'),
    ground(-6, 6, -31, -40, 'paving'),
    // Garden wall with one gate, and a dog in it.
    box(-6, -0.55, 0, 2.25, -34.8, -35.3, 'brick'),
    box(0.55, 6, 0, 2.25, -34.8, -35.3, 'brick'),
    ramp(-6, 6, -40, 0, -56, -3, 'asphalt'),
    ground(-6, 6, -56, -70, 'asphalt', -3, { thick: 1 }),
    // Parked cars on the hill.
    box(-4.4, -2.4, -1.6, -0.2, -44, -47, 'car', { color: 0x4d7ea8 }),
    box(1.8, 3.8, -2.4, -1.1, -49, -52, 'car', { color: 0xb5524a }),
    // A low shed on the left for the first strip of tape.
    box(-6, -4.2, 0, 1.25, -7, -11, 'shed'),
    ...bounds(6, 4, -70),
  ],
  entities: [
    lawn(-24.5, 4.6),
    lawn(-28, 4.6),
    { type: 'dog', p: [0, 0, -34.9], yaw: 0, range: 7.5 },
    { type: 'skateboard', p: [0, 0, -38.5] },
    { type: 'ped', path: [[-5, -3, -61], [5, -3, -61]], speed: 1.1, wait: 1.5 },
  ],
  checkpoints: [[0, 0, -10.5], [0, 0, -20.8], [0, 0, -30.5], [0, 0, -37], [0, -3, -58]],
  tapes: [[-5.1, 1.75, -9], [4.5, 0.45, -26.2], [0, -1.3, -48]],
  hints: [
    { p: [0, 0, 0], text: 'Move with WASD or the arrows. Keep going: momentum builds as you wobble.' },
    { p: [0, 0, -3], r: 2, text: 'Tap SPACE to hop the kerb.' },
    { p: [0, 0, -10.5], r: 2.5, text: 'HOLD space to coil up, release to spring. Taller hops need a longer hold.' },
    { p: [0, 0, -16.5], r: 2.5, text: 'Too low to walk under. Get close, press C to flop, roll through on the curve, then SPACE to stand.' },
    { p: [0, 0, -22], r: 2.5, text: 'Rogue lawnmowers. Pick your moment.' },
    { p: [0, 0, -31.5], r: 3, text: 'Press E to DING from the side. Dogs cannot resist a hollow noise.' },
    { p: [0, 0, -37], r: 2, text: 'A skateboard! Walk onto it. SPACE hops off.' },
  ],
  decor: [
    land(-90, -6, 30, -40, -0.04, verge), land(6, 90, 30, -40, -0.04, verge), land(-6, 6, 30, 4, -0.04, verge),
    slope(-90, -6), slope(6, 90),
    land(-90, -6, -56, -175, -3.04, verge), land(6, 90, -56, -175, -3.04, verge), land(-6, 6, -70, -175, -3.04, verge),
    { kind: 'house', p: [-11, 0, -4], color: 0xe8c9a0 },
    { kind: 'house', p: [11, 0, -10], color: 0xb7cbb8, ry: Math.PI },
    { kind: 'house', p: [-11, 0, -20], color: 0xd9a7a0 },
    { kind: 'house', p: [11, 0, -28], color: 0xc4c7e0, ry: Math.PI },
    { kind: 'house', p: [-11, -1, -45], color: 0xe8d9a0 },
    { kind: 'house', p: [11, -2, -55], color: 0xa9c4d6, ry: Math.PI },
    { kind: 'fence', from: [-6, 0, 4], to: [-6, 0, -40] },
    { kind: 'fence', from: [6, 0, 4], to: [6, 0, -40] },
    { kind: 'tree', p: [-8, 0, -14] }, { kind: 'tree', p: [8, 0, -2] }, { kind: 'tree', p: [8, 0, -20] },
    { kind: 'tree', p: [-8, 0, -31] }, { kind: 'tree', p: [8, -1, -44] }, { kind: 'tree', p: [-8, -2, -55] },
    { kind: 'lamp', p: [5.6, 0, -6] }, { kind: 'lamp', p: [-5.6, 0, -30] }, { kind: 'lamp', p: [5.6, -3, -62] },
    { kind: 'busstop', p: [0, -3, -67.6] },
  ],
};
