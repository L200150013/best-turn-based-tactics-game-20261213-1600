// units.js — unit classes, squad setup and initiative order.
// Player wardens (blue side) and ashen marauders (red side) are original
// designs: no borrowed names, characters or art from any commercial game.

export const PLAYER_CLASSES = {
  vanguard: {
    name: 'Vanguard', hp: 15, move: 3, range: 1, damage: 6, speed: 5,
    color: '#4da3ff', dark: '#1c4d8f', glyph: 'V',
    blurb: 'Shield-bearer. Hits hard up close, soaks damage for the squad.',
  },
  ranger: {
    name: 'Ranger', hp: 9, move: 3, range: 4, damage: 4, speed: 7,
    color: '#7ee081', dark: '#2c6b34', glyph: 'R',
    blurb: 'Longbow. Long reach; detonates marked tiles for +4 damage.',
  },
  medic: {
    name: 'Medic', hp: 10, move: 3, range: 2, damage: 2, speed: 6,
    color: '#ffd479', dark: '#8a6a1e', glyph: 'M',
    blurb: 'Field surgeon. Heals an adjacent ally for 5 instead of attacking.',
  },
  sapper: {
    name: 'Sapper', hp: 10, move: 4, range: 3, damage: 3, speed: 8,
    color: '#c99df5', dark: '#5b2f8f', glyph: 'S',
    blurb: 'Trapper. Marks a tile with a charge; a Ranger shot sets it off.',
  },
};

export const ENEMY_CLASSES = {
  grunt: {
    name: 'Grunt', hp: 10, move: 3, range: 1, damage: 4, speed: 4,
    color: '#ff6b5e', dark: '#7a1f16', glyph: 'G',
    blurb: 'Ashen foot soldier. Closes in and swings its cleaver.',
  },
  stalker: {
    name: 'Stalker', hp: 8, move: 3, range: 3, damage: 4, speed: 8,
    color: '#ff9e57', dark: '#7a3d10', glyph: 'K',
    blurb: 'Skirmisher. Keeps its distance and peppers the squad.',
  },
  hexer: {
    name: 'Hexer', hp: 7, move: 2, range: 3, damage: 3, speed: 6,
    color: '#e07be0', dark: '#5e2a5e', glyph: 'H',
    blurb: 'Cinder caster. Weakens its target: -2 damage on its next hit.',
  },
  brute: {
    name: 'Brute', hp: 16, move: 2, range: 1, damage: 7, speed: 3,
    color: '#d84a4a', dark: '#5e1414', glyph: 'B',
    blurb: 'Hulking marauder. Slow, but one clean hit hurts badly.',
  },
};

let nextId = 1;

export function makeUnit(side, classKey, col, row) {
  const defs = side === 'player' ? PLAYER_CLASSES : ENEMY_CLASSES;
  const def = defs[classKey];
  return {
    id: nextId++,
    side,
    classKey,
    name: def.name,
    col,
    row,
    hp: def.hp,
    maxHp: def.hp,
    move: def.move,
    range: def.range,
    damage: def.damage,
    speed: def.speed,
    color: def.color,
    dark: def.dark,
    glyph: def.glyph,
    blurb: def.blurb,
    moved: false,
    acted: false,
    weakened: false,
    marked: false,
    intent: '',
    alive: true,
  };
}

// Opening deployment: wardens along the bottom edge, marauders at the top.
export function startingSquads() {
  nextId = 1;
  const players = [
    makeUnit('player', 'vanguard', 2, 6),
    makeUnit('player', 'ranger', 4, 7),
    makeUnit('player', 'medic', 5, 7),
    makeUnit('player', 'sapper', 7, 6),
  ];
  const enemies = [
    makeUnit('enemy', 'grunt', 2, 1),
    makeUnit('enemy', 'stalker', 4, 0),
    makeUnit('enemy', 'hexer', 6, 1),
    makeUnit('enemy', 'brute', 8, 1),
  ];
  return { players, enemies };
}

// Initiative: fastest unit first; ties break toward the player side.
export function initiativeOrder(units) {
  return [...units]
    .filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === 'player' ? -1 : 1));
}

export function aliveUnits(units) {
  return units.filter((u) => u.alive);
}
