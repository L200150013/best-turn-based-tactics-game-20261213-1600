// ai.js — enemy turns: pick a target, close the distance, strike when
// in range. Each enemy declares its intent before acting so the player
// can read the battlefield, not guess at it.
import { key, manhattan, reachableTiles } from './grid.js';
import { effectiveRange, previewAttack } from './abilities.js';

export function planIntent(enemy, players, allUnits) {
  const targets = players.filter((p) => p.alive);
  if (targets.length === 0) {
    enemy.intent = 'no target';
    return null;
  }
  // Prefer the weakest living warden, then the closest one.
  targets.sort(
    (a, b) => a.hp - b.hp || manhattan(enemy.col, enemy.row, a.col, a.row) -
      manhattan(enemy.col, enemy.row, b.col, b.row),
  );
  const target = targets[0];
  const dist = manhattan(enemy.col, enemy.row, target.col, target.row);
  if (dist <= effectiveRange(enemy)) {
    enemy.intent = 'attacks ' + target.name + ' (' + target.hp + ' HP)';
  } else {
    enemy.intent = 'advances on ' + target.name;
  }
  return target;
}

// One enemy step: move toward its target if out of range, then attack if
// able. Returns a list of plain action records the game loop animates.
export function takeEnemyTurn(enemy, players, allUnits, markedTiles, rng) {
  const actions = [];
  const target = planIntent(enemy, players, allUnits);
  if (!target) return actions;
  const occupied = new Set(
    allUnits.filter((u) => u.alive && u.id !== enemy.id).map((u) => key(u.col, u.row)),
  );
  const range = effectiveRange(enemy);
  if (manhattan(enemy.col, enemy.row, target.col, target.row) > range) {
    // Walk the reachable tile that gets closest to the target.
    const tiles = reachableTiles(enemy.col, enemy.row, enemy.move, occupied);
    let best = null;
    let bestDist = manhattan(enemy.col, enemy.row, target.col, target.row);
    for (const k of tiles) {
      const [c, r] = k.split(',').map(Number);
      const d = manhattan(c, r, target.col, target.row);
      if (d < bestDist) {
        bestDist = d;
        best = [c, r];
      }
    }
    if (best) {
      actions.push({
        type: 'move', unit: enemy, from: [enemy.col, enemy.row], to: best,
      });
      enemy.col = best[0];
      enemy.row = best[1];
    }
  }
  if (manhattan(enemy.col, enemy.row, target.col, target.row) <= range) {
    const allies = allUnits.filter((u) => u.side === 'enemy');
    const preview = previewAttack(enemy, target, allies, markedTiles);
    actions.push({
      type: 'attack', unit: enemy, target, preview,
    });
  }
  enemy.moved = true;
  enemy.acted = true;
  return actions;
}
