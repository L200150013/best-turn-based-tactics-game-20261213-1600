# Emberline Tactics

[![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/L200150013/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/L200150013/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game for the [make.fun bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600): **Make the best turn-based tactics game**. Command four wardens — Vanguard, Ranger, Medic and Sapper — against four ashen marauders on a 10×8 grid. Positioning matters: crates give cover, ridges grant high ground, ember vents burn the careless, and a Sapper's marked charge turns a Ranger's shot into a detonation.

## How to play

- Click a warden to select it. Blue tiles are where it can move, red tiles are its attack range.
- Click an enemy in range to preview damage and hit chance, click again to fire.
- Press **A** with the Sapper selected, then click a tile in range to mark it with a charge; a Ranger shot on a marked tile detonates for +4 damage. Press **A** with the Medic selected, then click an adjacent ally to heal 5 HP.
- **Space** ends the current unit's turn. **R** restarts the battle. **M** toggles sound.
- Win by defeating all marauders. Lose if every warden falls.

## Depth

- **Flanking:** two allies on opposite sides of an enemy grant +2 damage and +15% hit.
- **Cover:** standing next to a crate gives −25% to be hit and halves damage taken.
- **High ground:** attacking from a ridge gives +1 range and +10% hit.
- **Hazards:** ending a turn on an ember vent takes 2 burn damage.
- **Enemy intent:** every marauder declares what it will do before it acts.
- **Feedback:** every shot shows its roll against its chance, and a miss names its reason (cover, range, dodge) in the log.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network, no libraries — plain static files under `game/` (Canvas 2D + WebAudio synth). `main.ts` (Node 22, standard library only) hands the game in to `main.ts`'s `/output` via the vendored make.fun library.

## Files

- `game/index.html` — page, layout and log panel
- `game/src/grid.js` — 10×8 battlefield, terrain, reachability
- `game/src/units.js` — warden and marauder classes, squads, initiative
- `game/src/abilities.js` — hit chance, flanking, cover, high ground, combo, heal
- `game/src/ai.js` — enemy decisions and visible intent
- `game/src/render.js` — canvas drawing: board, overlays, units, turn order bar
- `game/src/game.js` — state machine, input, phases, victory/defeat
- `game/src/audio.js` — WebAudio synth sound effects
