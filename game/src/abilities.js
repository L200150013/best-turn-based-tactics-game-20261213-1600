// abilities.js — combat resolution: hit chance, flanking, cover,
// high ground, the Sapper-mark / Ranger-detonate combo, and Medic healing.
import { hasCover, isRidge, manhattan } from './grid.js';

export function flankingBonus(attacker, target, allies) {
  // Flanked: two allies stand on opposite sides of the target.
  const sides = new Set();
  for (const ally of allies) {
    if (!ally.alive || ally.id === attacker.id) continue;
    if (manhattan(ally.col, ally.row, target.col, target.row) !== 1) continue;
    if (ally.col < target.col) sides.add('W');
    if (ally.col > target.col) sides.add('E');
    if (ally.row < target.row) sides.add('N');
    if (ally.row > target.row) sides.add('S');
  }
  const opposite =
    (sides.has('W') && sides.has('E')) || (sides.has('N') && sides.has('S'));
  return opposite ? 2 : 0;
}

// Preview shown BEFORE the player commits: damage and hit chance plus
// the reasons behind them, so a miss is never a mystery.
export function previewAttack(attacker, target, allies, markedTiles) {
  const reasons = [];
  let hit = 85;
  let dmg = attacker.damage;
  if (attacker.weakened) {
    dmg = Math.max(1, dmg - 2);
    reasons.push('weakened -2 dmg');
  }
  if (hasCover(target.col, target.row)) {
    hit -= 25;
    reasons.push('target in cover -25%');
  }
  if (isRidge(attacker.col, attacker.row)) {
    hit += 10;
    reasons.push('high ground +10%');
  }
  const flank = flankingBonus(attacker, target, allies);
  if (flank > 0) {
    dmg += flank;
    hit += 15;
    reasons.push('flanking +' + flank + ' dmg, +15%');
  }
  const markedKey = target.col + ',' + target.row;
  const detonates = markedTiles.has(markedKey);
  if (detonates) {
    dmg += 4;
    reasons.push('marked tile detonates +4');
  }
  hit = Math.max(5, Math.min(98, hit));
  return { hit, dmg, reasons, detonates };
}

export function resolveAttack(attacker, target, allies, markedTiles, rng) {
  const preview = previewAttack(attacker, target, allies, markedTiles);
  const roll = Math.floor(rng() * 100) + 1;
  const hitRoll = roll <= preview.hit;
  let damage = 0;
  let blockedByCover = false;
  if (hitRoll) {
    damage = preview.dmg;
    if (hasCover(target.col, target.row)) {
      // Cover halves the damage of a shot that does land.
      damage = Math.max(1, Math.floor(damage / 2));
      blockedByCover = true;
    }
    target.hp = Math.max(0, target.hp - damage);
    if (target.hp === 0) target.alive = false;
  }
  if (preview.detonates) markedTiles.delete(target.col + ',' + target.row);
  return {
    hit: hitRoll,
    roll,
    chance: preview.hit,
    damage,
    blockedByCover,
    reasons: preview.reasons,
    killed: !target.alive,
  };
}

export function previewHeal(medic, ally) {
  if (manhattan(medic.col, medic.row, ally.col, ally.row) > 1) return null;
  if (ally.hp >= ally.maxHp) return null;
  return { amount: 5, target: ally };
}

export function resolveHeal(medic, ally) {
  const healed = Math.min(5, ally.maxHp - ally.hp);
  ally.hp += healed;
  return healed;
}

// Sapper marks an empty tile (or the tile under an enemy) with a charge.
export function markTile(sapper, col, row, markedTiles) {
  if (manhattan(sapper.col, sapper.row, col, row) > sapper.range) return false;
  markedTiles.add(col + ',' + row);
  return true;
}

export function effectiveRange(unit) {
  return unit.range + (isRidge(unit.col, unit.row) ? 1 : 0);
}
