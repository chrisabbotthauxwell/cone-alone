# 5. Cone types and cone select

Status: **in progress**.

## Decisions (owner)
- The small cone gets no shortcuts: it reaches nothing the classic cannot.
- All three cones are available from the start.

## The three cones
| Cone | Plays like | Cost to build |
| --- | --- | --- |
| Classic (orange, round) | As now | none |
| Safety (green and yellow, small) | Quicker on the ground, thrown further by hazards | low |
| No waiting (yellow, triangular) | Lurches from face to face when flopped; tips more easily over a side than a corner | high |

## Safety cone
- About 80% size, 0.74 m tall. That is still too tall for the 0.68 m garage door,
  so the flop puzzle survives, by only 6 cm.
- Walking speed about +15%.
- No shortcuts means the same hop height and hop length as the classic, at most.
  A faster cone jumps further unless its speed in the air is capped to the
  classic's, so cap it.
- A test compares the two cones' highest and longest hops, including perfectly
  timed ones.
- Knock-back needs its own multiplier (start at 1.35). Hazards and wind set the
  cone's speed directly, so being lighter would change nothing.

## No-waiting cone
- Triangular base plate and tapered body as convex hulls.
- Needs its own `roll()`. The round one spins it steadily; a triangle rests on a
  face, so it must be driven over one edge at a time and dropped onto the next.
- With corners 0.36 m from the centre, the top of a lurch is about 0.62 m: under
  the garage door, but not by much.
- Proposed: once the foot leads it lies on a face and drags, as the classic does.
- **Spike first.** Nobody knows yet whether the lurch feels good. Prototype the
  roll alone and have the owner play it before building anything around it.

## Select screen
- Shown after "Start the shift", and reachable from the title screen.
- The choice is saved with progress; "Continue" keeps it. Unlocked districts and
  tapes are shared between cones.
- The intro, the hero and the pause screen use the chosen model.

## What assumes one cone today
- `CONE` dimensions, the colliders, `overEdge()` and `roll()` in `src/sim/cone.js`.
- The low-beam check in `src/sim/sim.js` (0.9 m tall, 0.42 m reach, hard-coded).
- `coneModel()` in `src/render/models.js`, also used for stacks and scenery.
- Rider and stack heights in `src/render/view.js`.
- `TUNE` is shared and edited live by the sliders. Give each cone multipliers on
  top of it, so the sliders keep working.
- The scripted routes are timed to the classic cone's speed and hop. Each new
  cone must finish all five districts, which means some routes of its own.

## Order, one PR each
1. Move the cone's shape and handling into a profile. No change in behaviour. **Done** (`src/sim/profiles.js`).
2. Safety cone and select screen.
3. Triangle roll spike, then a playtest.
4. No-waiting cone, if the spike is good.
