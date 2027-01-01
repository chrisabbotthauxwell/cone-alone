# 3. Art, audio and polish

Status: **done**, merged in PR 4, hardened in PR 5.

## Renderer (`src/render/`)
- [x] Procedural weathered textures (asphalt, brick, tiles, worn reflective tape)
- [x] Sky gradient and lighting per district, golden hour to midnight
- [x] Cone model with stripes, squash and stretch, waddle
- [x] Meshes for every solid, entity, zone and decor kind used in `src/levels/`
- [x] Particles, bloom on lamps and amber beacons

## Shell (`src/`)
- [x] Keyboard, mouse camera, gamepad, touch
- [x] Procedural audio: acoustic pluck + warm pad music, Foley, ding
- [x] Title, intro (knocked into the pickup), HUD with night-shift clock,
      district cards, pause, ending

## Ship
- [x] Single-file build (`vite-plugin-singlefile`)
- [x] Playwright smoke test and screenshots of every district, then fix what looks wrong
- [x] README with controls and how to run

## Checked
- `tools/shots.mjs`: no page errors; all five cleared screens and the ending
  are reached; keyboard moves the cone; phone layout.
- `test/mechanics.test.js`: Roomba, bus ride, cleaner, disguise, wind.

## Not checked
- Audio has not been heard (headless browser).
- Gamepad and real touch input have not been tried on hardware.
- Tapes the bots do not pass over were placed by geometry, not collected in a test.
- Frame rate on a real GPU.

## Brighter and more open (PR 8)
- [x] Camera further back (6.2), flatter (pitch 0.35), aimed 1.6m past the cone
- [x] Brighter lights and road textures, fog pushed out, less night bloom
- [x] `View.horizon`: a far skyline, and a blinking amber light over districts 1-4
- [x] Garage door, garden wall and mall walls lowered; scenery floors extended
- A full perfect hop rises about 2.04m, so walls that must block stay above 2.1m.

## Next, if wanted
- A human playtest for feel and difficulty, then tune `TUNE` in `src/sim/cone.js`.

## Hosted copy
Private artifact: https://claude.ai/artifact/2gSVtjoKNGtpfTDjUpKTKq
(republish `dist/index.html` after `npm run build`). Not yet opened in the
artifact frame, so WebAssembly there is unconfirmed.
