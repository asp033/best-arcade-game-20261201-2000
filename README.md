# Nebula Salvage — 星云打捞

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/asp033/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/asp033/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An entry for the [make.fun](https://make.fun) competition
[best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000):
**"Make the best arcade game."**

**Nebula Salvage** is an original 2D arcade game, written from scratch in
plain HTML/CSS/JavaScript (no libraries, no network, no build step). You pilot
a salvage craft through a violet nebula, dodging tumbling asteroids and
recovering golden energy cores.

## How to play

Open `game/index.html` in a desktop browser — it plays immediately, offline.

- **WASD / arrow keys** — fly the salvage craft (same-frame response)
- **Mouse click** — fly toward the clicked point
- **Space** — dash: a short burst of speed with brief invulnerability that
  shatters asteroids in your path (cooldown shown under the ship)
- **P** — pause, **R** — restart instantly, **Enter** — start

## Scoring — risk pays

- **Collect a core:** 50 points × combo multiplier (combo grows with
  consecutive pickups, up to ×5; taking a hit resets it)
- **Graze:** skim an asteroid's edge without touching it, +10
- **Dare:** shatter an asteroid by dashing through it, +25
- **Wave clear:** 200 + 50 × wave bonus
- **Extra life:** every 5,000 points, up to 5 lives

Waves escalate: more asteroids, faster, from every direction. A wave ends
when its asteroids are gone; then a short breather and the next wave begins.

Every death names its cause on the game-over screen — "撞上陨石" (hit a
rock) or "被陨石群包围" (surrounded by a rock swarm) — beside your final
score, best wave, and run statistics (cores recovered, best combo, grazes,
dare shatters, survival time).

## Look and sound

Hand-drawn canvas sprites on a deep-violet nebula: a bright cyan salvage
craft with golden claws, orange-red cratered asteroids, pulsing golden
cores, particle explosions, engine trails, a light screen shake, and
synthesised WebAudio sound effects (all inline, no audio files).

## Layout

- `game/index.html` — page, HUD (score top centre, lives top left, wave
  top right) and overlays
- `game/style.css` — the nebula theme
- `game/main.js` — game loop, state machine, waves, collisions, scoring,
  and the `window.NEBULA.setScene` staging hook
- `game/player.js` — the salvage craft: movement, dash, drawing
- `game/asteroids.js` — the tumbling rock field
- `game/cores.js` — the energy cores
- `game/particles.js` — sparks, floating text, nebula backdrop, screen shake
- `game/audio.js` — synthesised WebAudio sound effects
- `game/hud.js` — the DOM HUD and screens
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` (deterministic, Node 22 stdlib only)
- `screenshots/` — real browser renders of the game

## License

MIT — see [LICENSE](LICENSE).
