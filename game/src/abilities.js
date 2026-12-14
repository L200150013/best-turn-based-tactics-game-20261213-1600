// abilities.js — combat maths: every modifier that turns positioning into
// numbers (forest cover, high ground, flanking, curses, planted charges),
// plus the attack preview the player sees before committing.

import { terrainAt, manhattan, hasLineOfSight } from './grid.js';

export function effectiveRange(mission, unit) {
  const terrain = terrainAt(mission, unit.x, unit.y);
  return unit.range + (terrain && terrain.high ? 1 : 0);
}

export function inRange(mission, attacker, target) {
  const d = manhattan(attacker.x, attacker.y, target.x, target.y);
  return d >= 1 && d <= effectiveRange(mission, attacker) &&
    hasLineOfSight(mission, attacker.x, attacker.y, target.x, target.y);
}

// Flanking: an ally of the attacker stands on the exact opposite side of
// the target. Worth +2 damage and +15% hit — positioning you can plan.
export function isFlanked(attacker, target, units) {
  const dx = Math.sign(target.x - attacker.x);
  const dy = Math.sign(target.y - attacker.y);
  if (dx === 0 && dy === 0) return false;
  return units.some((u) => u.hp > 0 && u.side === attacker.side && u !== attacker &&
    u.x === target.x + dx && u.y === target.y + dy);
}

// The full preview: final damage, final hit chance, and the list of
// human-readable reasons behind both, shown in the preview card and log.
export function previewAttack(mission, attacker, target, units, charges) {
  const reasons = [];
  let dmg = attacker.dmg;
  let hit = 85;
  const attackerTerrain = terrainAt(mission, attacker.x, attacker.y);
  const targetTerrain = terrainAt(mission, target.x, target.y);

  if (attackerTerrain && attackerTerrain.high) {
    dmg += 1; hit += 15;
    reasons.push('High ground +1 dmg, +15% hit');
  }
  if (targetTerrain && targetTerrain.cover) {
    hit -= 25;
    reasons.push('Forest cover −25% hit, damage halved');
  }
  if (isFlanked(attacker, target, units)) {
    dmg += 2; hit += 15;
    reasons.push('Flanking +2 dmg, +15% hit');
  }
  if (attacker.cursed > 0) {
    hit -= 20;
    reasons.push('Cursed −20% hit');
  }
  const charge = charges.find((c) => c.x === target.x && c.y === target.y);
  if (charge) reasons.push('Planted charge: +5 AoE blast');

  if (targetTerrain && targetTerrain.cover) dmg = Math.ceil(dmg / 2);
  hit = Math.max(15, Math.min(100, hit));
  return { dmg, hit, reasons, detonates: Boolean(charge) };
}

// Apply damage through a shield first. Returns what actually got through.
export function dealDamage(unit, amount) {
  let left = amount;
  if (unit.shield > 0) {
    const absorbed = Math.min(unit.shield, left);
    unit.shield -= absorbed;
    left -= absorbed;
  }
  unit.hp = Math.max(0, unit.hp - left);
  unit.flash = 1;
  return left;
}

// Why a shot missed, in words a player can learn from.
export function missReason(mission, target, preview) {
  const terrain = terrainAt(mission, target.x, target.y);
  if (terrain && terrain.cover) return 'the forest cover swallowed the shot';
  if (preview.reasons.some((r) => r.startsWith('Cursed'))) return 'the curse dragged the aim wide';
  return 'the target ducked at the last instant';
}
