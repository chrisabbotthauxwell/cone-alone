# 5. Cone types and cone select

Status: **done**. All three cones are in the main game.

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

## How it is built
- `src/sim/profiles.js` holds each cone's shape, look and multipliers. The
  sliders still set the shared `TUNE` values underneath.
- Speed: 1.15 on the ground. It is taken off again as the cone hops, flops or
  goes over an edge, so the longest hop is the same as the classic's (5.35 m).
- Knocks and wind: 1.35, sideways only, so nothing throws it higher.
- `test/cones.test.js` holds the no-shortcut rules, for both new cones.
  `test/levels.test.js` finishes all five districts with every cone.
- The triangle has its own `lurch()` in `src/sim/cone.js` and three-sided
  colliders and model.

## How the no-waiting cone rolls
- Pushed, it hauls itself up onto an edge, hangs, drops onto the next face and
  goes again: about 33 degrees of turn each time.
- Rhythm, after the owner's first playtest: slower up than down, with a heavy
  first heave and momentum after. About 0.50 s up and 0.20 s down, then 0.38 and
  0.20, then 0.22 and 0.13. Stopping loses the momentum.
- Into the drag the point swings about 18 degrees past straight and back, like
  the classic's, sliding on its face. The owner likes both.
- `heaveSlow`, `heaveQuick`, `drop`, `gather` and `slew` are the numbers to tune.
  `npm run build:prototype` makes a practice yard with sliders for them and `V`
  to swap to the classic. The main game's `T` panel does not have these sliders.
- Standing up within about 0.8 m past the garage door leaves any cone leaning on
  it; crawling further and standing again frees it. The scripted route aims
  far enough past for all three.

## Not checked
- No person has played a district as the no-waiting cone.
- The disguise is a round orange cone worn on top, which hides most of the
  triangle (and of the safety cone).
- Whether the safety cone feels good to play, and whether highway gusts are now
  too harsh for it.

## Order, one PR each
1. Move the cone's shape and handling into a profile. No change in behaviour. **Done** (`src/sim/profiles.js`).
2. Safety cone and select screen. **Done.**
3. Triangle roll spike, then a playtest. **Done: the owner likes the roll.**
4. No-waiting cone in the main game. **Done.**
