// District 3: blue hour. Barges, a narrow bridge, territorial ducks, and one startled pigeon.
import { box, ground, bounds, land } from './util.js';

const barge = (z, speed, offset) => ({
  type: 'mover', kind: 'barge', s: [4.2, 0.5, 3], speed, offset, wait: 1.2,
  path: [[-4, -0.52, z], [4, -0.52, z]],
});

export default {
  id: 'canal',
  title: 'The Canal & Park',
  subtitle: 'Willow Lock · you float poorly',
  sky: 'bluehour',
  spawn: [0, 0, 0],
  goal: [0, 0, -65],
  killY: -6,
  solids: [
    ground(-8, 8, 4, -8, 'grass', 0, { thick: 3 }),
    ground(-8, 8, -18.3, -26, 'grass', 0, { thick: 3 }),
    // The footbridge.
    box(-0.5, 0.5, -0.3, 0, -26, -34.5, 'wood'),
    ground(-8, 8, -34.5, -41, 'grass', 0, { thick: 3 }),
    ground(-8, 8, -51, -70, 'grass', 0, { thick: 3 }),
    // Canal bed, far below the waterline.
    ground(-9, 9, 4, -70, 'mud', -3),
    box(-6.5, -4.8, 0, 0.9, -21, -22.7, 'bench'),
    box(3.5, 5.2, 0, 0.9, -55, -56.7, 'bench'),
    ...bounds(8, 4, -70),
  ],
  water: [{ p: [0, -1.6, -34], s: [76, 2.5, 90] }],
  entities: [
    barge(-10.8, 1.5, 0),
    barge(-15.3, 1.9, 1.5),
    { type: 'duck', path: [[-3.2, -0.15, -28.6], [3.2, -0.15, -28.6]], speed: 1.5, wait: 0.8 },
    { type: 'duck', path: [[3.2, -0.15, -32], [-3.2, -0.15, -32]], speed: 1.8, wait: 0.8 },
    { type: 'duck', path: [[-6, -0.5, -45], [-2, -0.5, -47], [-5, -0.5, -49]], speed: 0.6, loop: true },
    { type: 'pigeon', p: [0, 0, -37.5] },
    { type: 'dog', p: [-5, 0, -59], yaw: 1.2, range: 7 },
    { type: 'ped', path: [[-6, 0, -55], [2, 0, -55]], speed: 0.9, wait: 2 },
  ],
  checkpoints: [[0, 0, -6], [0, 0, -20], [0, 0, -36], [0, 0, -53]],
  tapes: [[-3.4, 0.6, -15.3], [0, 0.55, -30.3], [0, 1.4, -46]],
  hints: [
    { p: [0, 0, -4], r: 3.5, text: 'Barges. Hop across, and let them carry you.' },
    { p: [0, 0, -24], r: 2.5, text: 'Narrow bridge, territorial ducks. Wait for a gap.' },
    { p: [0, 0, -35], r: 3, text: 'Too far to jump. Waddle onto that pigeon to trap it, then HOLD space in the air to glide.' },
  ],
  decor: [
    land(-75, -36, 30, -175, 0, 0x2f5236, 3), land(36, 75, 30, -175, 0, 0x2f5236, 3), land(-36, 36, -77, -175, 0, 0x2f5236, 3),
    ...[-38, 38].flatMap((x) => [0, -11, -23, -34, -47, -58, -70].map((z, i) => ({ kind: 'tree', p: [x + (i % 3), 0, z] }))),
    ...[-24, -12, 0, 12, 24].map((x, i) => ({ kind: 'tree', p: [x, 0, -80 - (i % 2) * 4] })),
    { kind: 'tree', p: [-7, 0, -3] }, { kind: 'tree', p: [7, 0, 1] }, { kind: 'tree', p: [7, 0, -23] },
    { kind: 'tree', p: [-10, 0, -30] }, { kind: 'tree', p: [10, 0, -38] }, { kind: 'tree', p: [-7, 0, -53] },
    { kind: 'tree', p: [7, 0, -62] }, { kind: 'tree', p: [-6, 0, -67] },
    { kind: 'lamp', p: [-3, 0, -6] }, { kind: 'lamp', p: [3, 0, -20] }, { kind: 'lamp', p: [-3, 0, -39] },
    { kind: 'lamp', p: [3, 0, -53] }, { kind: 'lamp', p: [-3, 0, -65] },
    { kind: 'reeds', p: [-7, -0.35, -10] }, { kind: 'reeds', p: [7, -0.35, -16] }, { kind: 'reeds', p: [6, -0.35, -44] },
    { kind: 'arch', p: [0, 0, -67] },
  ],
};
