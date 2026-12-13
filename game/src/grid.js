// grid.js — the 10x8 battlefield: terrain layout and tile math.
// Terrain codes: '.' open ground, '#' cover crate, '^' high ridge,
// '~' ember vent (hazard), 'x' blocked rubble (impassable).
export const COLS = 10;
export const ROWS = 8;
export const TILE = 60;
export const ORIGIN_X = 16;
export const ORIGIN_Y = 60;

// Hand-drawn map: two ridges frame the middle, crates give cover lanes,
// ember vents punish careless end-of-turn positions.
export const MAP_ROWS = [
  '..........',
  '..#....#..',
  '...^^.....',
  '.~~....~~.',
  '.~~....~~.',
  '.....^^...',
  '..#....#..',
  '..........',
];

export function tileAt(col, row) {
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return 'x';
  return MAP_ROWS[row][col];
}

export function inBounds(col, row) {
  return col >= 0 && col < COLS && row >= 0 && row < ROWS;
}

export function isPassable(col, row) {
  const t = tileAt(col, row);
  return t !== 'x' && t !== '#';
}

export function isCover(col, row) {
  return tileAt(col, row) === '#';
}

export function isRidge(col, row) {
  return tileAt(col, row) === '^';
}

export function isVent(col, row) {
  return tileAt(col, row) === '~';
}

// A unit standing next to a crate is "in cover" from attacks.
export function hasCover(col, row) {
  return (
    isCover(col + 1, row) || isCover(col - 1, row) ||
    isCover(col, row + 1) || isCover(col, row - 1)
  );
}

export function manhattan(aCol, aRow, bCol, bRow) {
  return Math.abs(aCol - bCol) + Math.abs(aRow - bRow);
}

export function key(col, row) {
  return col + ',' + row;
}

// Breadth-first reachable tiles within `range` steps, avoiding rubble,
// crates and occupied tiles. Returns a Set of "col,row" keys.
export function reachableTiles(startCol, startRow, range, occupied) {
  const seen = new Set([key(startCol, startRow)]);
  const dist = new Map([[key(startCol, startRow), 0]]);
  const queue = [[startCol, startRow]];
  while (queue.length > 0) {
    const [c, r] = queue.shift();
    const d = dist.get(key(c, r));
    if (d >= range) continue;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (!inBounds(nc, nr) || !isPassable(nc, nr)) continue;
      const k = key(nc, nr);
      if (seen.has(k) || occupied.has(k)) continue;
      seen.add(k);
      dist.set(k, d + 1);
      queue.push([nc, nr]);
    }
  }
  seen.delete(key(startCol, startRow));
  return seen;
}

// Tiles an attacker on (col,row) can shoot from: every tile within
// Manhattan range, drawn as the red range overlay. (Occupied tiles are
// still the only valid targets; the overlay shows the whole reach.)
export function attackableTiles(col, row, range, occupied) {
  const out = new Set();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (c === col && r === row) continue;
      if (manhattan(col, row, c, r) > range) continue;
      out.add(key(c, r));
    }
  }
  return out;
}

export function colLabel(col) {
  return String.fromCharCode(65 + col); // A..J
}

export function tileName(col, row) {
  return colLabel(col) + (row + 1);
}
