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

## Drag and mouse look (PR 10)
- Pushing a flopped cone rolls it until the foot leads (tip trailing), then it
  hauls itself that way in lurches (`dragSpeed`). Releasing stops it. With no
  push it still coasts on its curve and rolls down slopes.
- The garage door no longer needs a well-placed flop: hold forward and it drags under.
- The mouse turns the camera with no button held (`src/input.js`). Pointer lock
  where the page allows it; losing the lock (Esc) pauses.
- The tip keeps the roll's momentum into the drag: a damped pendulum swings it
  about 20 degrees past straight and back before settling (`swingDamping`).

## Falling off things (PR 13)
- With nothing under the centre of mass, the cone is left to gravity: no walking,
  rolling or balance, and grip so it pivots on the edge. Further over falls faster.
- Once it has gone over it does not right itself until it lands, so walking off a
  block lands on its side. Kerbs are fine, and a hop still lands on its foot.
- Early on (under about 18 degrees), pushing back towards the ground saves it.
- A flopped cone tumbles the same way; if it lands on its foot it is standing.
