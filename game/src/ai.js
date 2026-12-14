// ai.js — raider behaviour. Every raider telegraphs its intent (who it will
// hunt, shown as a target marker over that hero) before it acts, then on
// its turn walks toward its prey and strikes if it can reach.

import { reachableTiles, manhattan, terrainAt } from './grid.js';
import { inRange, effectiveRange } from './abilities.js';

export function chooseTarget(raider, heroes) {
  const alive = heroes.filter((h) => h.hp > 0);
  if (!alive.length) return null;
  // Brutes and grunts chase the closest hero; stingers and hexers prefer
  // the frailest hero they can plausibly reach.
  if (raider.kind === 'stinger' || raider.kind === 'hexer') {
    return alive.slice().sort((a, b) =>
      (a.hp + manhattan(raider.x, raider.y, a.x, a.y) * 2) -
      (b.hp + manhattan(raider.x, raider.y, b.x, b.y) * 2))[0];
  }
  return alive.slice().sort((a, b) =>
    manhattan(raider.x, raider.y, a.x, a.y) - manhattan(raider.x, raider.y, b.x, b.y))[0];
}

export function refreshIntents(units) {
  const heroes = units.filter((u) => u.side === 'hero');
  for (const u of units) {
    if (u.side !== 'raider' || u.hp <= 0) { u.intent = null; continue; }
    const target = chooseTarget(u, heroes);
    u.intent = target ? { targetId: target.id, label: 'hunts ' + target.name } : null;
  }
}

// Decide one raider turn: where to walk and who to hit afterwards.
// Returns { moveTo: {x,y}|null, target: unit|null }.
export function planRaiderTurn(mission, raider, units) {
  const heroes = units.filter((u) => u.side === 'hero' && u.hp > 0);
  const prey = chooseTarget(raider, heroes);
  if (!prey) return { moveTo: null, target: null };
  if (inRange(mission, raider, prey)) return { moveTo: null, target: prey };

  const reach = reachableTiles(mission, raider, units);
  let best = null;
  let bestScore = Infinity;
  for (const tile of reach.values()) {
    const d = manhattan(tile.x, tile.y, prey.x, prey.y);
    const terrain = terrainAt(mission, tile.x, tile.y);
    let score = d * 10 + tile.cost;
    if (terrain && terrain.cover) score -= 6;      // raiders like cover too
    if (terrain && terrain.high) score -= 4;       // and high ground
    if (terrain && terrain.hazard) score += 40;    // but not lava
    if (d <= effectiveRange(mission, { ...raider, x: tile.x, y: tile.y })) score -= 100;
    if (score < bestScore) { bestScore = score; best = tile; }
  }
  if (!best) return { moveTo: null, target: null };
  const moved = { ...raider, x: best.x, y: best.y };
  const target = heroes.find((h) => inRange(mission, moved, h)) || null;
  return { moveTo: { x: best.x, y: best.y }, target };
}
