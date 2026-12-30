# aurora-curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/leopple2025/aurora-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/leopple2025/aurora-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Aurora Curling** — a complete top-down curling game under the northern lights.
You skip EMBER (orange) against the CPU's FROST (blue) over 4 ends, 8 stones
each per end, alternating deliveries with the hammer throwing last.

- 🎯 Mouse aims with a live curl prediction and resting ghost; A/D sets the
  curl, hold & release SPACE (or the mouse) for weight on a zoned meter
  (hogged / guard / house / takeout, with a button tick)
- 🧹 Sweep with mouse/S while the stone slides: it runs farther and
  straighter, brushes scrubbing and ice spraying — Frost sweeps its own
  stones too when they look light
- 🥌 Real stone physics at a fixed 120 Hz step: friction, curl that bites
  as the stone slows, granite collisions with shockwave rings and screen
  shake, hog-line, back-line and free-guard-zone rules (guards are
  protected for the first five stones of an end)
- 🧠 A skip that thinks — three difficulties (keys 1/2/3, pick on the
  title screen). Frost builds a menu of candidate shots — draws, centre
  and corner guards, freezes, hit-and-rolls, peels and takeouts —
  simulates every one on a clone of the sheet with the real physics,
  scores the position each would leave (discounting early points it
  cannot yet defend), and plays the best. **Champion** (the default) is
  close to invincible: a tripled menu with both turns of curl, tap-backs
  and raises, local refinement of angle/weight/spin around the best
  lines, a one-ply lookahead that judges each finalist by the position
  left after *your* best reply, and near-zero execution error. Casual
  and Club keep the human error in, for a fair fight. Frost telegraphs
  its shot while it reads the house. Measured headlessly with the game's
  own physics: Champion beat Club **40–0** in full 4-end matches
  (average score 8.9–0.9) and Casual **20–0** (11.2–0.7); with the last
  stone against a counting rival stone it stole the point **95/100**
  times; its takeout removed the target from the house **60/60** times;
  an open draw finished a median of **1px** from the button
- 🏠 Proper scoring — only the closest stone counts (gold-ringed), hammer
  passes to the team that didn't score
- 🎨 A floodlit sheet under animated aurora: pebbled ice with aurora
  reflections, bevelled granite, brush trails that melt away, glass
  scoreboard with stones-remaining pips
- 🔊 Fully synthesized sound (granite clicks panned by impact, brush
  swish, delivery whoosh, charging tone, hog buzzer, chimes), no audio
  files, no network requests, no libraries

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
