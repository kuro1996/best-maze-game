# Emberlight Labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/kuro1996/best-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/kuro1996/best-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

![Emberlight Labyrinth](screenshots/1-cover.jpg)

A maze game for the [make.fun](https://make.fun) **best maze game** bounty
(`best-maze-game-20261212-1200`).

You are a little lantern firefly lost in a dark labyrinth. Find the key, open
the locked door, and reach the Moon Gate — before your lantern oil runs out.
Every step burns oil, so a wrong turn costs you; embers scattered through the
maze refill the lantern. Spike traps sting. Three floors grow larger and
darker, and a minimap fills in as you explore.

## How to play

- **Move:** WASD or arrow keys, click a tile to walk there, or use the
  on-screen pad (mouse).
- **Pause:** P or Esc. **Mute:** M. **Start / restart:** Space or click.
- **Goal:** key → door → Moon Gate, on all three floors. The run is timed and
  counts your steps and embers.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: plain static files under `game/`, all sound
synthesised with WebAudio. Screenshots are real renders of the game itself,
staged deterministically with `?shot=cover|floor2|key|victory&seed=7`.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — tuning numbers and palette
- `game/src/random.js` — seeded random source
- `game/src/maze.js` — maze carving, key/door/embers/spikes, pathfinding
- `game/src/player.js` — the run: movement, oil, pickups, floors, win/lose
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/render.js` — canvas painting, fog of war, HUD, minimap
- `game/src/input.js` — keyboard, click-to-move, on-screen pad
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — boot and the fixed-step loop
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes the dossier)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
