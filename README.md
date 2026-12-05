# Starlight Survey

[![best-space-exploration-game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/rwei28883-beep/space-game-20261205/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/rwei28883-beep/space-game-20261205/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Pilot the survey ship **Kestrel-9** across the fictional **Veyra system**: scan all
seven sites — six planets and the silent derelict *The Pale Ark* — gather their
cargo, and bring the charts home to Haven Ring.

Entry for the [best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) on make.fun.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

Or open `game/index.html` from any static server. No build step, no network
requests — every asset is generated in code.

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Thrust (with real drift and inertia) |
| Space | Brake |
| Mouse click | Autopilot waypoint — the ship steers itself there |
| E | Scan a nearby site (takes ~2 s, stay in range) |
| P / Esc | Pause |
| M | Mute |
| Enter | Launch / restart |

## The game

- **A map worth crossing** — six original planets on their own orbits (scorched
  Cinder, marshy Tessell, ocean Kestrel, ringed gas giant Marrow, crystal Pale,
  violet Nantucket), an asteroid belt between Kestrel and Marrow, the derelict
  Pale Ark, and Haven Ring home station.
- **Fuel is a decision** — thrust burns fuel; refuel only by docking at Haven
  Ring. Going further pays more, and costs more to get home.
- **Hazards** — the belt's rocks dent your hull, and flying too close to the
  star Veyra burns it. Lose the hull or run dry adrift and the survey ends.
- **Discoveries change the next move** — every scan logs a unique discovery,
  banks cargo (ferrum ore, spores, water ice, helium-3, crystal, aether gas,
  archive cores) and credits. Deliver all seven charts to Haven Ring to win.
- **Feel and polish** — engine flame and sparks, scan pulse rings, screen
  shake on impacts, a live discovery log, a minimap, and a fully synthesised
  WebAudio soundscape (no audio files).

## Files

- `game/index.html` — the page; `game/src/` is the game, one job per file:
  `config.js` (system data), `random.js` (seeded RNG), `audio.js` (synth
  sounds), `input.js` (keyboard + mouse), `world.js` (simulation), `render.js`
  (all canvas drawing), `shots.js` (staged screenshot scenes), `main.js`
  (loop and screens).
- `main.ts` — the make.fun hand-in program (Node 22): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — four real renders of the game itself.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
