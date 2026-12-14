# Beaconfall Tactics

[![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/L200150013/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/L200150013/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game for the [make.fun bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600): **Make the best turn-based tactics game**. Four heroes — Vanguard, Ranger, Medic and Sapper, each with its own silhouette and ability — face five raiders (a horned Brute, axe Grunts, a wasp-kin Stinger and a curse-slinging Hexer) on an 11×8 battlefield of forests, hills, a river, stone walls, lava vents and a healing beacon. Two missions: break the ashen line, or hold the beacon for four rounds across the river.

## How to play

- Units act in speed order, shown in the turn-order bar. Blue tiles are where the active hero can move; the red outline is attack range, with brackets on every raider who can be shot.
- Click a raider in range to preview damage and hit chance — with every modifier listed — then click again to fire. No blind shots.
- Press **A** for the active hero's ability: Shield Bash (push + stun), Piercing Arrow (hits the raider behind the target too), Field Dressing (heal + shield + cleanse), or Plant Charge (a marked tile that detonates for 5 AoE damage when any shot lands on it).
- **Space** ends the turn, **R** restarts, **1/2** switch mission, **M** toggles sound. Arrow keys + Enter play without a mouse.
- Red target markers show who each raider hunts before it acts. Win by defeating all raiders (or holding the beacon); lose if every hero falls.

## Depth

- **Forest cover:** −25% to be hit and damage halved. **High ground:** +1 range, +15% hit, +1 damage. **Flanking:** an ally on the far side of the target grants +2 damage and +15% hit.
- **Terrain that bites:** rivers and walls block movement (walls block shots too), lava vents burn 3 HP at end of turn, the beacon heals 2 HP.
- **Status effects:** Stinger poison, Hexer curses (−20% hit), Shield Bash stuns, Medic shields — all shown as badges over the unit.
- **Feedback:** floating damage numbers, blast rings, and a battle log that explains every miss ("the forest cover swallowed the shot") with the actual roll.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network, no libraries — plain static files under `game/` (Canvas 2D + WebAudio synth). `main.ts` (Node 22, standard library only) hands the game in via the vendored make.fun library.

## Files

- `game/index.html` — page shell, full-frame 1280×720 canvas
- `game/src/grid.js` — two battlefields, terrain rules, pathfinding, line of sight
- `game/src/units.js` — hero and raider classes, squads, initiative order
- `game/src/abilities.js` — combat maths: cover, high ground, flanking, previews
- `game/src/ai.js` — raider behaviour and telegraphed intent
- `game/src/render.js` — canvas drawing: terrain, unit figures, overlays, panels
- `game/src/game.js` — state machine, input, abilities, victory/defeat
- `game/src/audio.js` — WebAudio synth sound effects
