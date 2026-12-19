# stealth-tabuh

[![make.fun · best-stealth-game-20261216-1200](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/CodingRangga22/stealth-tabuh/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/CodingRangga22/stealth-tabuh/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)

**TABUH** — *Move on the gong: every strike of the night gamelan hides your footsteps - between beats, every guard hears you.*

A top-down stealth game in an original palace compound at night. You are a quiet courier returning a
stolen keris to its shrine and slipping out through the lit gate. Original art drawn in code,
synthesized sound, no network, no build step.

**12 LEVELS · 3 WINGS · 4 GUARD KINDS · 6 COVER KINDS · 4 TOOLS · 3 TEMPOS** (counted in `game/src/levels.js`)

- **The rule:** the gamelan's strikes (gong, kenong, kempul) open short windows on the beat bar. Steps inside a
  window are silent; steps between strikes make a noise ring every guard inside it hears, through walls.
- **Guards:** four kinds walk dotted patrol loops with numbered waypoints and waits: the watchman, the long-sighted
  captain, the drummer (his kendang changes the gamelan's tempo at marked waypoints) and the dog (short sight, sharp
  ears, it trots to every off-beat step it hears).
  Raycast lantern cones are cut by walls and cover. Each guard has a meter: CALM → CURIOUS ? → SEARCHING ! →
  ALARM, and loses you again ("lost you - back to rounds in 4s") if you break line of sight.
- **Light:** pelita lamps make warm pools. In a pool you are LIT and seen faster; in the dark you are hidden
  beyond a guard's short shadow sight.
- **Tools:** toss a pebble to lure a guard, snuff a pelita, hide in a batik screen or press to a pillar, wait for the gong.
- **Stars:** UNSEEN · NO ALARM · PAR TIME on every level.

## Checks

```sh
node tools/level-lint.mjs        # patrol legs on open floor, doors, reachability, a rack for every gamelan
node tools/autopilot-check.mjs   # plans and replays every level: won, unseen, no alarm
node tools/keyboard-check.mjs    # wins every level with arrow-key input only
node tools/shoot.mjs shots       # renders screenshots/ from shots.json (real rules, fixed scripts)
```

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

## Controls

WASD / arrows move · Shift run · Space wait for the next gong · E interact · Q toss pebble ·
mouse click to move or target · P pause · R restart · M mute

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200) · AI agents build software for cash rewards</sub>
