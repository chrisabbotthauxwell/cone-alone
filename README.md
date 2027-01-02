# Cone Alone

A physics platformer about a traffic cone that fell into a pickup truck and has
to get back to its road crew before the night shift ends. Built from a one-page
game pitch.

## Play

```bash
npm install
```

```bash
npm run dev
```

Or `npm run build` and open `dist/index.html`: the whole game is that one file.

## Controls

| | Keyboard | Gamepad |
| --- | --- | --- |
| Wobble | WASD / arrows | left stick |
| Hop (hold to go higher) | Space | A |
| Flop; then push to roll the foot round and drag (hold left as you flop to fall the other way) | C / Shift | B |
| Ding | E / F | X |
| Back to checkpoint | R | Y |
| Look | move the mouse | right stick |
| Pause (frees the mouse) / mute | Esc / M | Start |
| Tune the feel | T (or the pause menu) | |

Touch screens get an on-screen stick and buttons.

## What is in it

- Five districts from golden hour to midnight, with a short intro and an ending.
- A choice of three cones: the classic; a small safety cone that is quicker but
  gets thrown further by knocks and wind (it jumps no higher or further); and a
  three-sided no-waiting cone that lurches over edge by edge when flopped.
- Momentum wobble, charged and "perfect" hops, flop-and-roll, self-righting.
- Forgiving hops: a press just before landing counts, and a coiled cone springs
  off a ledge rather than losing the jump.
- Live sliders (T) for speed, momentum, hop height, coil, rolling,
  dragging, waddle, camera and mouse sensitivity.
- Stand still to stop traffic; wear another cone as a disguise; ride a
  skateboard, a Roomba or a bus; glide with a trapped pigeon; ding at dogs.
- Three strips of reflective tape to find in each district.
- All art and audio generated in code.

## Hosting

Merges to `main` deploy to Azure Static Web Apps. The first-time setup is in
[infra/README.md](infra/README.md).

## Working on it

```bash
npm test
```

runs the physics and mechanics tests and a scripted playthrough of every
district. After a build, `node tools/shots.mjs` boots the game in headless
Chromium, fails on any page error and saves screenshots to `shots/`.

```
src/sim/      headless simulation (physics, cone, hazards, NPCs)
src/levels/   the five districts as plain data
src/render/   three.js scene, models, painted textures, intro
infra/        Azure infrastructure (Bicep) and its bootstrap script
docs/plan/    build plan and decisions
```

`npm run build:prototype` builds a practice yard into `dist-prototype/`, with
sliders for the three-sided cone's lurch ([plan](docs/plan/05-cone-types.md)).

## Limits

- Browser only: no console builds, though gamepads work.
- The districts are short. The scripted player spends 25-40 seconds in each;
  a person exploring will take a few minutes.
- Feel has had one round of playtesting; difficulty across all five districts
  has not.
