# 1. Physics and scaffold

Status: **done**, merged in PR 1.

## Delivered
- Vite + three.js + Rapier (`@dimforge/rapier3d-compat`).
- Headless simulation in `src/sim/` (no DOM): `sim.js` (world, zones, events),
  `cone.js` (the hero), `entities.js` (everything else that moves).
- Feel tests in `test/physics.test.js`.

## Decisions
- The renderer only reads simulation state and drains `sim.events`.
- Input is `{mx, mz, jump, flop, ding, reset}` with `mx`/`mz` in world space.
- Heavy octagonal base with a rounded edge (stops snagging on floor seams).
- Balance is a velocity-level correction. The waddle is drawn by the renderer,
  not simulated.
- Solids marked `limbo: true` bonk an upright cone, so only a flopped one passes.
