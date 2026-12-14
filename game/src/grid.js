// grid.js — the two battlefields: terrain layout, what each tile does,
// and pathfinding (breadth-first reachability) for movement overlays.

export const COLS = 11;
export const ROWS = 8;

// Terrain legend (one character per tile in the maps below):
//   .  meadow        plain ground
//   F  forest        cover: -25% to be hit, halves damage taken
//   H  hill          high ground: +1 range, +15% hit, +1 damage
//   W  river         impassable, blocks movement (not shots)
//   #  stone wall    impassable and blocks line of sight
//   L  lava vent     hazard: 3 burn damage at the end of your turn
//   B  beacon        standing here heals 2 HP at the start of your turn
export const TERRAIN = {
  '.': { name: 'Meadow', passable: true, blocksSight: false },
  'F': { name: 'Forest', passable: true, blocksSight: false, cover: true },
  'H': { name: 'Hill', passable: true, blocksSight: false, high: true },
  'W': { name: 'River', passable: false, blocksSight: false },
  '#': { name: 'Stone wall', passable: false, blocksSight: true },
  'L': { name: 'Lava vent', passable: true, blocksSight: false, hazard: 3 },
  'B': { name: 'Beacon', passable: true, blocksSight: false, beacon: true },
};

export const MISSIONS = [
  {
    id: 1,
    title: 'Mission 1 — Break the Ashen Line',
    objective: 'Defeat all 5 raiders',
    theme: 'meadow',
    map: [
      '..F..#...F.',
      '.F...#..W..',
      '...HH...W.F',
      '.F.H.B..W..',
      '..L....#W.F',
      '.LL.F...W..',
      '....F.H....',
      '..F....H.F.',
    ],
    heroes: [[2, 7], [4, 6], [6, 7], [8, 6]],
    raiders: [[5, 0], [2, 1], [8, 1], [4, 2], [9, 3]],
  },
  {
    id: 2,
    title: 'Mission 2 — Hold the Beacon',
    objective: 'Hold the beacon for 4 rounds',
    theme: 'dusk',
    map: [
      '.F..W...F..',
      '....W.H....',
      '..#WW...#..',
      '.F..B.F....',
      '....W...L..',
      '.H..W..LL..',
      '....W.F....',
      '..F.W...H..',
    ],
    heroes: [[3, 6], [5, 7], [7, 6], [4, 5]],
    raiders: [[2, 0], [8, 0], [9, 2], [1, 3], [8, 4]],
  },
];

export function tileAt(mission, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return mission.map[y][x];
}

export function terrainAt(mission, x, y) {
  const code = tileAt(mission, x, y);
  return code === null ? null : TERRAIN[code];
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// Every tile a unit can walk to with `points` movement. Occupied tiles and
// impassable terrain block the path; allies may be walked through but not
// stopped on, enemies block completely.
export function reachableTiles(mission, unit, units) {
  const key = (x, y) => x + ',' + y;
  const occupied = new Map();
  for (const u of units) if (u.hp > 0 && u !== unit) occupied.set(key(u.x, u.y), u);
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const queue = [[unit.x, unit.y]];
  const result = new Map();
  while (queue.length) {
    const [x, y] = queue.shift();
    const d = dist.get(key(x, y));
    if (d >= unit.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (dist.has(k)) continue;
      const terrain = terrainAt(mission, nx, ny);
      if (!terrain || !terrain.passable) continue;
      const blocker = occupied.get(k);
      if (blocker && blocker.side !== unit.side) continue;
      dist.set(k, d + 1);
      queue.push([nx, ny]);
      if (!blocker) result.set(k, { x: nx, y: ny, cost: d + 1 });
    }
  }
  return result;
}

// Line of sight: sample the segment between tile centres; a stone wall
// anywhere strictly between the two tiles blocks the shot.
export function hasLineOfSight(mission, ax, ay, bx, by) {
  const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 4;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.round(ax + (bx - ax) * t);
    const y = Math.round(ay + (by - ay) * t);
    if ((x === ax && y === ay) || (x === bx && y === by)) continue;
    const terrain = terrainAt(mission, x, y);
    if (terrain && terrain.blocksSight) return false;
  }
  return true;
}
