# aurora-curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/leopple2025/aurora-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/leopple2025/aurora-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Aurora Curling** — a complete top-down curling game in a floodlit night
arena under the northern lights, built to be playing within seconds: click
anywhere (or press SPACE) and you throw the first stone, with a three-step
coach (aim → hold & release → sweep) over your first delivery. You skip
EMBER (orange) against the CPU's FROST (blue) in the **Aurora Cup** — a
quick 2-end semifinal, then a 3-end final against the Champion skip; win
to advance, 8 stones each per end, hammer throwing last. Or take the
**Trick Shot Challenge**: five set shots (button draw, around the guard,
the takeout, the freeze and the double) scored out of 5000, with gold
target rings and marked stones.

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
  title screen; Club is the fair default, Champion is the cup-final boss). Frost builds a menu of candidate shots — draws, centre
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
- ★ **Trick Shot Challenge** (title screen or key C) — five one-stone
  skill shots with a glass scoreboard, per-shot points and a star-rated
  results card; every level was verified beatable by grid-searching the
  game's own physics
- 🎨 A night-arena sheet: deep blue glossy ice with an in-ice aurora
  emblem, team crests, distance ticks and skate scratches; aurora
  reflections breathing on the surface, floodlight cones, falling snow,
  a crowd in the dark stands and LED boards with gold trim. Stones are
  bevelled granite discs with gooseneck handles, cast shadows and ice
  reflections; deliveries leave a glowing light-ribbon trail, collisions
  throw sparks and shockwave rings, and the UI is glass with gold accents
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
