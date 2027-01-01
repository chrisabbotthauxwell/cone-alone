// Level-building shorthand. Forward is -z; ground level is y = 0.

/** Axis-aligned block from its extents. */
export function box(x0, x1, y0, y1, z0, z1, mat, extra = {}) {
  return {
    p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    s: [Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)],
    mat,
    ...extra,
  };
}

/** A slab whose top face is at `top`. */
export const ground = (x0, x1, z0, z1, mat, top = 0, extra = {}) =>
  box(x0, x1, top - (extra.thick ?? 1), top, z0, z1, mat, extra);

/** A sloped slab whose top face runs from (z0, y0) to (z1, y1). */
export function ramp(x0, x1, z0, y0, z1, y1, mat, extra = {}) {
  const dz = z0 - z1, dy = y1 - y0;
  const length = Math.hypot(dz, dy);
  const angle = Math.atan2(dy, dz);
  const t = extra.thick ?? 0.6;
  return {
    p: [(x0 + x1) / 2, (y0 + y1) / 2 - Math.cos(angle) * t / 2, (z0 + z1) / 2 - Math.sin(angle) * t / 2],
    s: [x1 - x0, t, length],
    r: [angle, 0, 0],
    mat,
    ...extra,
  };
}

/** Scenery slab (decor only) from its extents. */
export const land = (x0, x1, z0, z1, top, color, thick = 0.5) => ({
  kind: 'slab', p: [(x0 + x1) / 2, top - thick / 2, (z0 + z1) / 2], s: [x1 - x0, thick, Math.abs(z0 - z1)], color,
});

/** Invisible walls keeping the cone inside a corridor. */
export const bounds = (halfWidth, z0, z1, y0 = -4, y1 = 9) => [
  box(-halfWidth - 1, -halfWidth, y0, y1, z0, z1, 'none', { hidden: true }),
  box(halfWidth, halfWidth + 1, y0, y1, z0, z1, 'none', { hidden: true }),
  box(-halfWidth, halfWidth, y0, y1, z0, z0 + 1, 'none', { hidden: true }),
  box(-halfWidth, halfWidth, y0, y1, z1 - 1, z1, 'none', { hidden: true }),
];
