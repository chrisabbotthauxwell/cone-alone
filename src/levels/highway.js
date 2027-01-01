// District 5: almost midnight. Crosswinds, roadworks gaps, one last crossing, and the crew.
import { box, ground, ramp, bounds, land } from './util.js';

const lane = (z, dir, speed, phase) => ({
  type: 'lane', z, y: 1.5, from: -36 * dir, to: 36 * dir, speed, kind: 'truck', count: 3, phase,
  stop: 'sliproad', stopX: -3.2 * dir,
});

export default {
  id: 'highway',
  title: 'The Highway Overpass',
  subtitle: 'Junction 12 · blinking amber, dead ahead',
  sky: 'midnight',
  spawn: [0, 0, 0],
  goal: [0, 1.5, -71],
  killY: -7,
  solids: [
    ground(-3.5, 3.5, 4, -16, 'road', 0, { thick: 0.8 }),
    // Roadworks: the deck is missing in places.
    ground(-3.5, 3.5, -18.4, -23, 'road', 0, { thick: 0.8 }),
    ground(-1.4, 1.4, -25.4, -28.8, 'plate', 0, { thick: 0.3 }),
    ground(-3.5, 3.5, -31.4, -33, 'road', 0, { thick: 0.8 }),
    ramp(-3.5, 3.5, -33, 0, -39, 1.5, 'road'),
    ground(-3.5, 3.5, -39, -43, 'road', 1.5, { thick: 0.8 }),
    ground(-38, 38, -43, -53, 'road', 1.5, { thick: 0.8 }),
    ground(-3.5, 3.5, -53, -57, 'road', 1.5, { thick: 0.8 }),
    ground(-3.5, 3.5, -63, -76, 'road', 1.5, { thick: 0.8 }),
    // Low crash barriers along the first stretch.
    box(-3.7, -3.5, 0, 0.35, 4, -16, 'barrier'),
    box(3.5, 3.7, 0, 0.35, -2, -6, 'barrier'),
    ...bounds(14, 4, -76, -6, 14),
  ],
  winds: [
    { p: [0, 1.5, -10], s: [10, 4, 9], force: [30, 0], period: 4.6, duty: 1.6 },
    { p: [0, 1.5, -25], s: [10, 4, 12], force: [-26, 0], period: 5.2, duty: 1.4, offset: 2 },
    { p: [0, 3, -62], s: [10, 4, 10], force: [22, 0], period: 5, duty: 1.5, offset: 1 },
  ],
  stops: [{ id: 'sliproad', p: [0, 1.9, -41.8], s: [2.6, 1.5, 1.8], duration: 7 }],
  entities: [
    { type: 'stack', p: [2.4, 0, -3] },
    lane(-45.6, 1, 10, 0.2),
    lane(-50.4, -1, 12, 0.6),
    { type: 'mover', kind: 'lift', s: [3, 0.4, 2.6], speed: 2, wait: 1.6, path: [[0, 1.1, -58.4], [0, 1.1, -61.6]] },
  ],
  checkpoints: [[0, 0, -19.8], [0, 0, -31.8], [0, 1.5, -40], [0, 1.5, -54.5]],
  tapes: [[-2.6, 0.55, -11], [0, 1.35, -27.2], [0, 2.8, -60]],
  hints: [
    { p: [0, 0, -2], r: 3, text: 'Crosswinds. Stand still when they howl. A second cone on your head helps, too.' },
    { p: [0, 1.5, -40], r: 2.5, text: 'Last road to cross. You know the drill.' },
    { p: [0, 1.5, -55], r: 2.5, text: 'Take the scissor lift across.' },
    { p: [0, 1.5, -66], r: 3, text: 'There they are. Your crew.' },
  ],
  decor: [
    land(-90, 90, 40, -140, -20, 0x111427),
    { kind: 'crosswalk', p: [0, 1.52, -48], s: [5.4, 10] },
    { kind: 'stopspot', p: [0, 1.52, -41.8], s: [2.6, 1.8] },
    { kind: 'lamp', p: [-3.6, 0, -1] }, { kind: 'lamp', p: [3.6, 0, -21] }, { kind: 'lamp', p: [-3.6, 1.5, -40] },
    { kind: 'lamp', p: [3.6, 1.5, -55] },
    { kind: 'pillar', p: [0, -8, -8] }, { kind: 'pillar', p: [0, -8, -20] }, { kind: 'pillar', p: [0, -8, -36] },
    { kind: 'pillar', p: [0, -8, -66] },
    { kind: 'tower', p: [-34, -20, -10], h: 30 }, { kind: 'tower', p: [30, -20, -28], h: 24 },
    { kind: 'tower', p: [-28, -20, -70], h: 34 }, { kind: 'tower', p: [36, -20, -74], h: 28 },
    { kind: 'crew', p: [0, 1.5, -72.6] },
  ],
};
