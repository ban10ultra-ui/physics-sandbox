[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=badge&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![make.fun rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ban10ultra-ui/physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=badge&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![make.fun reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ban10ultra-ui/physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=badge&utm_campaign=best-physics-sandbox-game-20261129-0300)

# WRECKYARD — Physics Sandbox Game

A 2D verlet-physics sandbox game that runs fully offline in a desktop
browser, for the make.fun bounty "Make the best physics sandbox game".

Build towers, bridges and vehicles from wood, steel, glass and rubber, then
smash them with wrecking balls, bombs, gravity flips (Moon/Earth/Jupiter),
wind and earthquakes-by-hand. Three challenges: Bridge the Gap, Tower Topple
and Egg Shelter. No libraries, no network, no audio files — the sounds are
synthesized with WebAudio.

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the kit's vendored
library. Serve the game locally with `node serve.ts`, then open
http://localhost:8080.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
