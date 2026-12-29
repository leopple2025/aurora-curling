# aurora-curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/leopple2025/aurora-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/leopple2025/aurora-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Aurora Curling** — a complete top-down curling game under the northern lights.
You skip EMBER (orange) against the CPU's FROST (blue) over 4 ends, 8 stones
each per end, alternating deliveries with the hammer throwing last.

- 🎯 Mouse aims, A/D sets the curl, hold & release SPACE for weight
- 🧹 Sweep with mouse/S while the stone slides: it runs farther and straighter,
  leaving a bright brush trail on the ice
- 🥌 Real stone physics: friction, curl that bites as the stone slows,
  granite collisions, hog-line and back-line rules
- 🧠 A thinking opponent: Frost draws, guards, freezes and takes out your
  shot stone, with human-like error
- 🏠 Proper scoring — only the closest stone counts, hammer passes to the
  team that didn't score
- 🔊 Fully synthesized sound (granite clicks, brush swish, delivery rumble),
  no audio files, no network requests, no libraries

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Node 22+ for
`main.ts`, which copies `game/` and `screenshots/` to `/output` and writes
the judge's `dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
