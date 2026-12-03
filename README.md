# SLIPSTREAM-12 — 4 Circuits · 12 Racers · 5 Laps

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/muhammadaldy198/slipstream-12/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/muhammadaldy198/slipstream-12/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A pseudo-3D championship racer built for the
[make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).
Brake early, drift the hairpin, ride the slipstream, spend the nitro.

## The championship

Four original circuits, five laps each, twelve named racers, points
25-18-15-12-10-8-6-4-2-1 per round:

1. **Solmar Coast** — sunset causeway, fast sweepers over the sea
2. **Velharbor Night** — neon harbour streets, tight and close
3. **Kestrel Pass** — alpine rain, 82% grip, early braking wins
4. **Dunmore Dunes** — desert dawn final, blind crests

Four car silhouettes that play differently: Falcon GT (balanced),
Viper RS (top speed), Mule 4x4 (rain traction), Dart S (launch).

## Systems

- **Drift** (SPACE + steer): slide the corner, charge nitro, smoke the tires
- **Slipstream**: sit in a rival's wake for a draft tow and nitro charge
- **Nitro** (SHIFT): 27% top-speed boost with exhaust flames and speed lines
- Corners reward braking early: centrifugal push throws you wide, off-road
  and scenery cost real speed, contact with rivals scrubs momentum
- Rubber-banded rival AI keeps the 12-car field close for a whole race
- 5-light starts, lap/position/speed HUD, live minimap, timing tower,
  synthesized engine/skid/countdown audio (no audio files)

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake |
| ← → / A D | Steer |
| SPACE | Drift |
| SHIFT | Nitro |
| P / M | Pause / mute |
| Mouse | Pick circuit + car, start |

## Run

Open `game/index.html` in desktop Chrome — static files, no network, no build
step. Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` writes `game/`,
`screenshots/` and `dossier.json`.

Source is split one job per file under `game/src/`: `tracks.js` (circuits),
`cars.js` (field + AI), `physics.js` (drift/slipstream/nitro), `render.js`
(pseudo-3D road), `hud.js` (HUD + screens), `input.js`, `audio.js`, `main.js`.

MIT licensed. Original idea, art, names and sounds.
