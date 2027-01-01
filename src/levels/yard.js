// A place to try a cone out, outside the five districts. Used by the prototype build.
import { box, ground, ramp, bounds } from './util.js';

export default {
  id: 'yard',
  title: 'Practice yard',
  subtitle: 'Nothing here is trying to hurt you',
  sky: 'golden',
  practice: true, // no goal, nothing to collect
  spawn: [0, 0, 6],
  goal: [0, 0, -34], // only places the skyline
  solids: [
    ground(-14, 14, 14, -34, 'asphalt'),
    // Left: the low door from the Suburbs.
    box(-9, -3, 0.68, 2.3, -5.9, -6.1, 'garage', { limbo: true }),
    // Right: up a ramp to a ledge with a drop on three sides.
    ramp(3, 8, -2, 0, -9, 1.2, 'paving'),
    box(3, 8, 0, 1.2, -9, -14, 'paving'),
    // Ahead: a kerb.
    ground(-2.5, 2.5, -10, -18, 'grass', 0.25),
    ...bounds(12, 13, -32),
  ],
  hints: [
    { p: [0, 0, 6], r: 3, text: 'Press C to flop, then hold W. Let go any time. SPACE to stand. V swaps cones.' },
  ],
  decor: [
    { kind: 'house', p: [-16, 0, -6], color: 0xe8c9a0 },
    { kind: 'house', p: [16, 0, -14], color: 0xb7cbb8, ry: Math.PI },
    { kind: 'tree', p: [-14, 0, -20] }, { kind: 'tree', p: [14, 0, 2] },
  ],
};
