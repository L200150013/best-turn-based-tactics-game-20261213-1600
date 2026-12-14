// units.js — who fights: four hero classes with distinct silhouettes and
// abilities, five raider types, squad creation and the initiative order.

export const HERO_CLASSES = [
  {
    kind: 'vanguard', name: 'Vanguard', hp: 18, move: 4, range: 1, dmg: 6,
    speed: 5, color: '#2f6fd0', dark: '#1d4a8f',
    role: 'Shield wall. Holds the line and shoves raiders around.',
    ability: 'Shield Bash', abilityText: 'Push an adjacent raider 1 tile and stun it.',
  },
  {
    kind: 'ranger', name: 'Ranger', hp: 11, move: 4, range: 4, dmg: 5,
    speed: 8, color: '#3d9e57', dark: '#27693a',
    role: 'Longbow. Detonates Sapper charges from across the field.',
    ability: 'Piercing Arrow', abilityText: 'Shoot through the target: the raider behind it takes 3 too.',
  },
  {
    kind: 'medic', name: 'Medic', hp: 11, move: 4, range: 2, dmg: 3,
    speed: 6, color: '#e8b93c', dark: '#a97f1d',
    role: 'Field surgeon. Keeps the squad standing.',
    ability: 'Field Dressing', abilityText: 'Heal an ally for 6 HP and grant a 4 HP shield.',
  },
  {
    kind: 'sapper', name: 'Sapper', hp: 12, move: 4, range: 3, dmg: 4,
    speed: 9, color: '#8b5fd6', dark: '#5f3d99',
    role: 'Charge-layer. Marks ground that explodes when shot.',
    ability: 'Plant Charge', abilityText: 'Mark a tile: any shot landing there detonates 5 AoE damage.',
  },
];

export const RAIDER_CLASSES = [
  {
    kind: 'brute', name: 'Brute', hp: 20, move: 3, range: 1, dmg: 7,
    speed: 3, color: '#b03a2e', dark: '#7c271e',
    role: 'Horned mountain of muscle. Slow, hits like a cart.',
  },
  {
    kind: 'grunt', name: 'Grunt', hp: 12, move: 4, range: 1, dmg: 5,
    speed: 5, color: '#c96a2c', dark: '#8f4a1c',
    role: 'Axe raider. Charges the nearest hero.',
  },
  {
    kind: 'stinger', name: 'Stinger', hp: 9, move: 5, range: 2, dmg: 4,
    speed: 10, color: '#c9a227', dark: '#8f7214',
    role: 'Wasp-kin. Fast, and its sting poisons for 2 a round.',
  },
  {
    kind: 'hexer', name: 'Hexer', hp: 10, move: 3, range: 3, dmg: 4,
    speed: 7, color: '#7d3c98', dark: '#552a68',
    role: 'Curse-slinger. Cursed heroes hit 20% less often.',
  },
  {
    kind: 'grunt', name: 'Grunt', hp: 12, move: 4, range: 1, dmg: 5,
    speed: 4, color: '#c96a2c', dark: '#8f4a1c',
    role: 'Axe raider. Charges the nearest hero.',
  },
];

let nextId = 1;

function makeUnit(cls, side, x, y) {
  return {
    id: nextId++, kind: cls.kind, name: cls.name, side, x, y,
    hp: cls.hp, maxHp: cls.hp, move: cls.move, range: cls.range,
    dmg: cls.dmg, speed: cls.speed, color: cls.color, dark: cls.dark,
    role: cls.role, ability: cls.ability || null,
    abilityText: cls.abilityText || null,
    shield: 0, poison: 0, cursed: 0, stunned: false,
    hasMoved: false, hasActed: false, intent: null, flash: 0,
  };
}

export function createSquads(mission) {
  nextId = 1;
  const heroes = HERO_CLASSES.map((cls, i) =>
    makeUnit(cls, 'hero', mission.heroes[i][0], mission.heroes[i][1]));
  const raiders = RAIDER_CLASSES.map((cls, i) =>
    makeUnit(cls, 'raider', mission.raiders[i][0], mission.raiders[i][1]));
  return [...heroes, ...raiders];
}

// Fastest first; heroes win ties so the player usually opens the round.
export function initiativeOrder(units) {
  return units
    .filter((u) => u.hp > 0)
    .slice()
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
}
