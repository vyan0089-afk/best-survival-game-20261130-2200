# Ember Isle — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/vyan0089-afk/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/vyan0089-afk/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A 2D survival game for the make.fun **best-survival-game-20261130-2200** bounty.
Rani the castaway is stranded on Ember Isle. Gather wood, stone, berries and
fiber, build a campfire and a shelter before dark — then survive the ember
wolves for three nights. One full day lasts 150 seconds; night brings cold,
darkness and wolves that fear fire.

## How to play

Serve the game (no build step, no network):

```sh
node serve.ts
```

then open <http://localhost:8080> in desktop Chrome.

| Key / mouse | Action |
| --- | --- |
| WASD / arrows | Move Rani |
| Click | Chop a tree, mine a rock, pick berries / fiber, attack a wolf |
| Space | Eat a berry (+25 hunger) |
| 1–4 then F | Build: Campfire, Shelter, Torch, Spear |
| P / Esc | Pause |
| M | Mute |

## The rules

- **Health (100)** and **Hunger (100)**: hunger drains all the time; eat
  berries to refill it. At 0 hunger, health drains. Health regenerates slowly
  while hunger stays above 60.
- **Day–night**: a full cycle is ~150 s (day ~100 s, night ~50 s). At night
  the dark closes in, the cold drains health unless Rani is near a campfire,
  a torch or inside a shelter — and 2–4 ember wolves come hunting.
- **Gather**: trees give Wood (3 hits), rocks give Stone, berry bushes give
  Berries, tall grass gives Fiber. Nodes regrow after a while.
- **Build**: Campfire (5 Wood + 3 Stone) gives light and warmth and scares
  wolves; Shelter (8 Wood + 4 Fiber) heals and is safe; Torch (2 Wood +
  1 Fiber) is portable light; Spear (3 Wood + 2 Fiber) doubles attack damage.
- **Win**: survive 3 nights and see the dawn of day 4. **Lose**: health
  reaches 0.

## Layout

- `game/index.html` — page, canvas and the screen-reader status line.
- `game/src/config.js` — every tuning number, palette colour and craft cost.
- `game/src/random.js` — seeded RNG (mulberry32); `?seed=N` fixes the island.
- `game/src/input.js` — keyboard + mouse into game actions.
- `game/src/island.js` — the island: pond and every gatherable node, from seed.
- `game/src/wolves.js` — the night pack: spawn, chase, attack, fear of fire.
- `game/src/crafting.js` — recipes, cost checks and paying for a craft.
- `game/src/world.js` — the state and its rules: clock, vitals, gather, build.
- `game/src/audio.js` — synthesised WebAudio effects (no audio files).
- `game/src/render.js` — all canvas drawing: world, night lighting, HUD, screens.
- `game/src/shots.js` — the four staged screenshot scenes.
- `game/src/main.js` — boot and the fixed-step 1/60 s loop.
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play.
- `shots.json` — the four screenshots and the `?shot=` URL that stages each.

All art is drawn on canvas and all sound is synthesised in code; the game is
fully original and loads nothing over the network.
