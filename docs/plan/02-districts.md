# 2. Districts and mechanics

Status: **done**, merged in PR 2.

## Delivered
| District | File | Signature mechanics |
| --- | --- | --- |
| Suburbs | `suburbs.js` | hop, charged hop, flop-roll, mowers, dog + ding, skateboard |
| Shopping Precinct | `precinct.js` | slick floor, cafe crowd, cleaner (freeze / disguise / Roomba), escalators |
| Canal & Park | `canal.js` | moving barges, footbridge, ducks, pigeon glide |
| Downtown | `downtown.js` | stop traffic by standing still, scaffolding, updraft, ride a bus |
| Highway Overpass | `highway.js` | crosswinds, roadworks gaps, lorries, scissor lift, the crew |

- `test/bot.js` + `test/routes.js` finish every district with player inputs only.

## Decisions
- Forward is -z, ground is y = 0. Level data is plain objects (`src/levels/`).
- `drops` zones respawn the cone where a fall would otherwise strand it.
- If a level's geometry changes, its route in `test/routes.js` must still pass.

## Not verified
- The bots prove completability, not that it is fun or that the difficulty is right.
- The optional tapes and the bus ride are not exercised by any route.
