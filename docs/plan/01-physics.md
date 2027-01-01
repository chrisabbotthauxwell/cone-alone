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

## Handling pass (PR 7)
- Hop buffer (0.15s) and ledge grace (0.16s); a coiled cone auto-springs off a ledge.
- Coiling slows the walk by up to 40% and release returns the speed.
- Doubling back bleeds momentum; changing direction accelerates 30% harder.
- Full coil 0.55s -> 0.45s.
- `TUNE` is mutable: `src/tune.js` edits it live. If the owner sends copied
  values, make them the defaults and rerun `npm test`.

## Rolling (PR 9)
- A flop falls sideways. `Cone.roll` turns the lying cone about the vertical as it
  travels, so it circles with the point inwards; it skids very little sideways.
- A push picks forwards or backwards; holding it keeps going round.
- `rollRadius` is 1.5. The shape alone gives about 1.1, which leaves only a few
  tens of centimetres in which to flop for the garage door.
