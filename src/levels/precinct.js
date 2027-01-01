// District 2: dusk. Slick floors, cafe crowds, a watchful cleaner, and escalators.
import { box, ground, ramp, bounds, land } from './util.js';

const escalatorSpeed = 1.8;
const rise = 3.2, run = 8;
const len = Math.hypot(rise, run);

export default {
  id: 'precinct',
  title: 'The Shopping Precinct',
  subtitle: 'Brightside Arcade · late-night opening',
  sky: 'dusk',
  spawn: [0, 0, 0],
  goal: [0, 3.2, -68],
  killY: -8,
  solids: [
    ground(-6, 6, 4, -4, 'tiles'),
    ground(-6, 6, -4, -14, 'polished', 0, { slick: true }),
    ground(-6, 6, -14, -40, 'tiles'),
    // Planters to steer around on the ice-rink floor.
    box(-1.4, 1.4, 0, 0.9, -8, -9.2, 'planter'),
    box(-6, -2.8, 0, 0.9, -11.5, -12.5, 'planter'),
    box(2.8, 6, 0, 0.9, -11.5, -12.5, 'planter'),
    // Cafe counter and tables.
    box(-6, -4, 0, 1.1, -15, -23, 'counter'),
    box(2.4, 3.6, 0, 0.75, -16.5, -17.7, 'table'),
    box(-2.6, -1.4, 0, 0.75, -19.2, -20.4, 'table'),
    box(3.2, 4.4, 0, 0.75, -21.5, -22.7, 'table'),
    // Escalators: the left one goes up, the right one stubbornly comes down.
    ramp(-3.2, -0.6, -40, 0, -48, rise, 'escalator', { conveyor: [0, (rise / len) * escalatorSpeed, (-run / len) * escalatorSpeed] }),
    ramp(0.6, 3.2, -40, 0, -48, rise, 'escalator', { conveyor: [0, (-rise / len) * escalatorSpeed, (run / len) * escalatorSpeed] }),
    box(-6, -3.2, 0, 4.2, -40, -48, 'shopfront'),
    box(-0.6, 0.6, 0, 4.2, -40.6, -48, 'shopfront'),
    box(3.2, 6, 0, 4.2, -40, -48, 'shopfront'),
    // The upper walkway, broken over the atrium fountain.
    ground(-6, 6, -48, -54, 'tiles', rise, { thick: 0.4 }),
    ground(-2, 2, -56.4, -60, 'tiles', rise, { thick: 0.4 }),
    ground(-6, 6, -62.6, -72, 'tiles', rise, { thick: 0.4 }),
    ground(-6, 6, -48, -72, 'fountain', -1.2),
    ...bounds(6, 4, -72),
  ],
  water: [{ p: [0, -0.6, -60], s: [12, 1.4, 24] }],
  entities: [
    { type: 'ped', path: [[-3.4, 0, -18], [5.4, 0, -18]], speed: 1.5 },
    { type: 'ped', path: [[5.4, 0, -21], [-3.4, 0, -21]], speed: 1.9 },
    { type: 'ped', path: [[-3, 0, -2], [3, 0, -2]], speed: 0.8, wait: 2, offset: 1 },
    { type: 'cleaner', p: [5.2, 0, -31], yaw: -Math.PI / 2, sweep: 0.9, period: 7, range: 9, fov: 1.1 },
    { type: 'stack', p: [-4.8, 0, -25] },
    { type: 'mover', kind: 'roomba', r: 0.7, h: 0.18, speed: 1.6, path: [[1.6, 0, -25], [1.6, 0, -38.5]], wait: 2.2 },
    { type: 'ped', path: [[-4, 3.2, -66], [4, 3.2, -66]], speed: 1.3, wait: 1 },
  ],
  checkpoints: [[0, 0, -14.8], [0, 0, -23.8], [-1.9, 0, -38.8], [-1.9, 3.2, -50]],
  tapes: [[0, 1.5, -8.6], [-5, 1.9, -19], [0, 4.6, -58.2]],
  hints: [
    { p: [0, 0, -3], text: 'Freshly waxed floor. Steering is a suggestion.' },
    { p: [0, 0, -23.8], r: 3, text: 'The cleaner returns stray cones to Lost Property. Freeze when watched, hitch a Roomba, or find a disguise.' },
    { p: [0, 0, -39], r: 3, text: 'Two escalators. One of them is on your side.' },
    { p: [0, 3.2, -50], r: 3.5, text: 'Mind the fountain. You float very poorly. Take a run-up.' },
  ],
  decor: [
    // The rest of the mall: floor and walls, so the arcade is not floating in the sky.
    land(-40, 40, 30, -110, -1.3, 0x4a3f58),
    { kind: 'slab', p: [-17, 3, -34], s: [1, 10, 100], color: 0x6e5f80 },
    { kind: 'slab', p: [17, 3, -34], s: [1, 10, 100], color: 0x6e5f80 },
    { kind: 'slab', p: [0, 3, -82], s: [34, 10, 1], color: 0x5a4d6e },
    land(-16.5, -6, 4, -40, -0.03, 0x9a8c7a), land(6, 16.5, 4, -40, -0.03, 0x9a8c7a),
    { kind: 'shop', p: [-8, 0, -8], name: 'BEAN & GONE', color: 0xd98c5f },
    { kind: 'shop', p: [8, 0, -8], name: 'SOCK WORLD', color: 0x7fa7c9, ry: Math.PI },
    { kind: 'shop', p: [-8, 0, -28], name: 'PHONES 4 FOLK', color: 0x9cc48a },
    { kind: 'shop', p: [8, 0, -36], name: 'LOST PROPERTY', color: 0xc98ac0, ry: Math.PI },
    { kind: 'shop', p: [-8, 3.2, -62], name: 'THE CANDLE HUT', color: 0xd9b45f },
    { kind: 'shop', p: [8, 3.2, -66], name: 'EXIT', color: 0x78b8a8, ry: Math.PI },
    { kind: 'parasol', p: [3, 0.75, -17.1] }, { kind: 'parasol', p: [-2, 0.75, -19.8] },
    { kind: 'lamp', p: [-5.6, 0, 1] }, { kind: 'lamp', p: [5.6, 0, -15] }, { kind: 'lamp', p: [-5.6, 0, -34] },
    { kind: 'lamp', p: [5.6, 3.2, -50] }, { kind: 'lamp', p: [-5.6, 3.2, -70] },
    { kind: 'arch', p: [0, 3.2, -69.8] },
  ],
};
