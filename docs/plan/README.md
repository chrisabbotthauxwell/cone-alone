# Build plan

Source brief: "Cone Alone: One-Page Game Pitch"
(https://drive.google.com/file/d/1eyO70n66_RDaGMWfYrOj89LPM3JdOG-H/view)

| Section | Plan | Status |
| --- | --- | --- |
| 1. Physics and scaffold | [01-physics.md](01-physics.md) | Merged (PR 1) |
| 2. Districts and mechanics | [02-districts.md](02-districts.md) | Merged (PR 2) |
| 3. Art, audio and polish | [03-art-audio-polish.md](03-art-audio-polish.md) | Merged (PRs 4 and 5) |
| Playtest changes: handling, view, rolling, dragging, mouse look | [01](01-physics.md), [03](03-art-audio-polish.md) | Merged (PRs 7 to 11) |
| Playtest change: toppling off edges | [01](01-physics.md) | Merged (PR 13) |
| 4. Hosting on Azure | [04-azure-hosting.md](04-azure-hosting.md) | Azure set up; first deploy to confirm |
| 5. Cone types and cone select | [05-cone-types.md](05-cone-types.md) | Merged (PRs 14 to 23) |

## Parked (2027-01-01)

Reopened for edge toppling, then to plan sections 4 and 5. Section 5 is built;
section 4 is set up in Azure, with the first deploy still to confirm.

The owner played it, asked for the changes above, and is leaving it here.
What has not been checked, and what could come next, is at the end of
[03-art-audio-polish.md](03-art-audio-polish.md).

## How we work

- Develop on `claude/gifted-dirac-9vbo8q`, one PR per section into `main`,
  merged with a merge commit once `npm test` passes and, for anything visible,
  a browser playtest has been looked at. No force pushes.
- Update the section's plan and this table in the same PR as the work.
- The owner is comparing this structured build with a single-prompt build by
  another model (about 10 minutes), on time taken and quality. Report real
  elapsed time: work started 2027-01-01 16:27:46 UTC (epoch 1798820866).
