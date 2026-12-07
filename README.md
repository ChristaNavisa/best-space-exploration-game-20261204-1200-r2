# KESTREL DRIFT — A Survey of the Ember Expanse

[![Make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ChristaNavisa/best-space-exploration-game-20261204-1200-r2/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ChristaNavisa/best-space-exploration-game-20261204-1200-r2/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

Pilot the survey ship **RSV Kestrel** through the Ember Expanse. The star Ember
will flare in twelve minutes: scan all six planets, log the three lost relics,
mine ore, and sell it at Beacon Kestrel before the light takes the sky.

## How to play

- **W / ↑** — thrust (watch the fuel gauge)
- **A / D / ← / →** — steer
- **S / ↓** — brake
- **Click** — fly to that point
- **SPACE / E** — scan pulse, surveys the nearest world or relic in range
- **Hold close to a planet or belt rock** — the drill mines ore automatically
- **Dock at Beacon Kestrel** — refuel and sell ore
- **P** — pause, **M** — sound, **R** — fly again after the report

Six planets — Vireo, Cinder, Sable, Tide, Frost, Gale — each with its own
sites: algal reefs, magma vents, dune seas, storm cells, cryo geysers, ring
shepherds. Surveying a planet pays +150 cr; logging a relic pays +300 cr;
ore sells for 25 cr a unit. A full survey before the flare pays a +500 cr bonus.

## Run it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome.
No build step, no network requests; all art and sound are generated in code.

## Hand-in

`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the kit's vendored `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged frames of the real game (`game/src/shots.js` drives the
actual rules forward with an autopilot): mid-flight survey, relic discovery,
full-survey report, and the title screen.
