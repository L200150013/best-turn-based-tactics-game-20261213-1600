// game.js — the state machine: initiative turns, selection, movement,
// attack previews, abilities, the raider phase, victory/defeat, and the
// ?shot= presets (each one a real, playable game state) for screenshots.

import { MISSIONS, COLS, ROWS, terrainAt, manhattan, reachableTiles } from './grid.js';
import { createSquads, initiativeOrder } from './units.js';
import { previewAttack, dealDamage, missReason, inRange, effectiveRange } from './abilities.js';
import { planRaiderTurn, refreshIntents } from './ai.js';
import { draw, TILE, OX, OY, panelButtons } from './render.js';
import { sfx, toggleSound, isEnabled } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = {
  missionIdx: 0, mission: MISSIONS[0], units: [], order: [], turnIdx: 0,
  round: 1, active: null, selected: null, preview: null,
  moveTiles: null, attackTiles: [], abilityMode: false, abilityTiles: null,
  charges: [], log: [], floaters: [], blasts: [], hover: null,
  over: null, overText: '', actedIds: new Set(), hint: '', hintTitle: '',
  soundOn: true, beaconHold: 0, busy: false,
};

function log(text, kind = 'info') {
  state.log.push({ text, kind });
  if (state.log.length > 40) state.log.shift();
  statusEl.textContent = text;
}

function floater(unit, text, color) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, life: 1 });
}

function unitAt(x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

function heroes() { return state.units.filter((u) => u.side === 'hero' && u.hp > 0); }
function raiders() { return state.units.filter((u) => u.side === 'raider' && u.hp > 0); }

function refreshOverlays() {
  const u = state.active;
  state.moveTiles = null;
  state.attackTiles = [];
  state.abilityTiles = null;
  if (!u || u.side !== 'hero' || state.over) return;
  if (!u.hasMoved) state.moveTiles = reachableTiles(state.mission, u, state.units);
  if (!u.hasActed) {
    const range = effectiveRange(state.mission, u);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const d = manhattan(u.x, u.y, x, y);
        if (d >= 1 && d <= range) state.attackTiles.push({ x, y });
      }
    }
  }
  if (state.abilityMode) state.abilityTiles = abilityTargetTiles(u);
}

function abilityTargetTiles(u) {
  const tiles = [];
  if (u.kind === 'vanguard') {
    for (const e of raiders()) if (manhattan(u.x, u.y, e.x, e.y) === 1) tiles.push({ x: e.x, y: e.y });
  } else if (u.kind === 'ranger') {
    for (const e of raiders()) if (inRange(state.mission, u, e)) tiles.push({ x: e.x, y: e.y });
  } else if (u.kind === 'medic') {
    for (const h of heroes()) if (manhattan(u.x, u.y, h.x, h.y) <= 3) tiles.push({ x: h.x, y: h.y });
  } else if (u.kind === 'sapper') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const t = terrainAt(state.mission, x, y);
      if (t && t.passable && manhattan(u.x, u.y, x, y) <= 3 && !unitAt(x, y)) tiles.push({ x, y });
    }
  }
  return tiles;
}

function setHint() {
  const u = state.active;
  if (state.over) { state.hintTitle = 'BATTLE OVER'; state.hint = state.overText; return; }
  if (!u) return;
  if (u.side === 'raider') {
    state.hintTitle = 'RAIDER TURN';
    state.hint = 'The ' + u.name + ' is moving. Red target markers show who each raider hunts.';
    return;
  }
  state.hintTitle = u.name.toUpperCase() + ' TO ACT';
  if (state.abilityMode) {
    state.hint = u.ability + ': ' + u.abilityText + ' Click an orange tile.';
  } else if (!u.hasMoved && !u.hasActed) {
    state.hint = 'Blue tiles: move. Red brackets: attack range (' + effectiveRange(state.mission, u) +
      '). Click a raider in range to preview damage and hit chance before you commit.';
  } else if (!u.hasActed) {
    state.hint = 'Moved. Now click a raider in the red brackets to preview, or press A for ' + u.ability + '.';
  } else {
    state.hint = 'Action spent. Press Space to end the ' + u.name + ' turn.';
  }
}

function startMission(idx) {
  state.missionIdx = idx;
  state.mission = MISSIONS[idx];
  state.units = createSquads(state.mission);
  state.round = 1;
  state.turnIdx = 0;
  state.charges = [];
  state.log = [];
  state.floaters = [];
  state.blasts = [];
  state.over = null;
  state.overText = '';
  state.preview = null;
  state.abilityMode = false;
  state.beaconHold = 0;
  state.busy = false;
  state.order = initiativeOrder(state.units);
  state.actedIds = new Set();
  refreshIntents(state.units);
  log(state.mission.title + ' — ' + state.mission.objective + '.', 'info');
  log('Turn order is by speed. Red ◎ markers show who each raider hunts.', 'info');
  beginTurn();
}

function checkEnd() {
  if (state.over) return true;
  if (!raiders().length) {
    state.over = 'victory';
    state.overText = 'Every raider is down in ' + state.round + ' rounds. The beacon still burns.';
    log('VICTORY! All raiders defeated in ' + state.round + ' rounds.', 'good');
    sfx.win();
    return true;
  }
  if (!heroes().length) {
    state.over = 'defeat';
    state.overText = 'The squad has fallen and the beacon goes dark.';
    log('DEFEAT. The squad has fallen.', 'bad');
    sfx.lose();
    return true;
  }
  if (state.missionIdx === 1 && state.beaconHold >= 4) {
    state.over = 'victory';
    state.overText = 'The beacon held for 4 rounds. Dawn breaks over the river.';
    log('VICTORY! The beacon held for 4 rounds.', 'good');
    sfx.win();
    return true;
  }
  return false;
}

function beginTurn() {
  if (checkEnd()) { refreshOverlays(); setHint(); return; }
  // advance to the next living unit, wrapping into a new round
  while (true) {
    if (state.turnIdx >= state.order.length) {
      state.round++;
      state.turnIdx = 0;
      state.order = initiativeOrder(state.units);
      state.actedIds = new Set();
      if (state.missionIdx === 1) {
        const onBeacon = heroes().some((h) => {
          const t = terrainAt(state.mission, h.x, h.y);
          return t && t.beacon;
        });
        state.beaconHold = onBeacon ? state.beaconHold + 1 : 0;
        log('Round ' + state.round + ' — beacon held ' + state.beaconHold + '/4 rounds.', 'info');
        if (checkEnd()) { refreshOverlays(); setHint(); return; }
      } else {
        log('— Round ' + state.round + ' —', 'info');
      }
    }
    const u = state.order[state.turnIdx];
    if (u && u.hp > 0) break;
    state.turnIdx++;
  }
  const u = state.order[state.turnIdx];
  state.active = u;
  state.selected = u;
  state.preview = null;
  state.abilityMode = false;
  u.hasMoved = false;
  u.hasActed = false;

  // start-of-turn effects
  const terrain = terrainAt(state.mission, u.x, u.y);
  if (terrain && terrain.beacon && u.hp < u.maxHp) {
    u.hp = Math.min(u.maxHp, u.hp + 2);
    floater(u, '+2 beacon', '#ffe27a');
    log(u.name + ' draws strength from the beacon (+2 HP).', 'good');
  }
  if (u.poison > 0) {
    u.poison--;
    dealDamage(u, 2);
    floater(u, '-2 poison', '#9be15d');
    log(u.name + ' suffers 2 poison damage.', 'bad');
    if (checkEnd()) { refreshOverlays(); setHint(); return; }
    if (u.hp <= 0) { endTurn(); return; }
  }
  if (u.cursed > 0) u.cursed--;
  refreshIntents(state.units);

  if (u.stunned) {
    u.stunned = false;
    log(u.name + ' is stunned and loses the turn!', 'bad');
    floater(u, 'STUNNED', '#ffd23c');
    refreshOverlays(); setHint();
    setTimeout(endTurn, 800);
    return;
  }
  refreshOverlays();
  setHint();
  if (u.side === 'raider') {
    state.busy = true;
    setTimeout(raiderAct, 700);
  }
}

function endTurn() {
  const u = state.active;
  if (u && u.hp > 0) {
    const terrain = terrainAt(state.mission, u.x, u.y);
    if (terrain && terrain.hazard) {
      dealDamage(u, terrain.hazard);
      floater(u, '-' + terrain.hazard + ' burn', '#ff8c1a');
      log(u.name + ' ends the turn on a lava vent and burns for ' + terrain.hazard + '.', 'bad');
    }
    state.actedIds.add(u.id);
  }
  state.preview = null;
  state.abilityMode = false;
  state.busy = false;
  state.turnIdx++;
  refreshIntents(state.units);
  beginTurn();
}

function resolveAttack(attacker, target, preview) {
  const roll = 1 + Math.floor(Math.random() * 100);
  if (roll > preview.hit) {
    floater(target, 'MISS', '#dbe7f2');
    log(attacker.name + ' attacks ' + target.name + ' — rolled ' + roll + ' vs ' + preview.hit +
      '%: MISS, ' + missReason(state.mission, target, preview) + '.',
      attacker.side === 'hero' ? 'bad' : 'good');
    sfx.miss();
    return;
  }
  const dealt = dealDamage(target, preview.dmg);
  floater(target, '-' + dealt, target.side === 'hero' ? '#ff8a7a' : '#ffd968');
  log(attacker.name + ' hits ' + target.name + ' for ' + dealt + ' (rolled ' + roll + ' vs ' + preview.hit + '%).',
    attacker.side === 'hero' ? 'good' : 'bad');
  sfx.hit();
  if (attacker.kind === 'stinger' && target.hp > 0) {
    target.poison = 2;
    log(target.name + ' is poisoned (2 damage a round).', 'bad');
  }
  if (attacker.kind === 'hexer' && target.hp > 0) {
    target.cursed = 2;
    log(target.name + ' is cursed (−20% hit).', 'bad');
  }
  if (target.hp <= 0) {
    log(target.name + ' is defeated!', target.side === 'raider' ? 'good' : 'bad');
    floater(target, 'DOWN', '#fff');
  }
  // planted charge detonation: blast hits every raider on/adjacent to it
  const chargeIdx = state.charges.findIndex((c) => c.x === target.x && c.y === target.y);
  if (chargeIdx >= 0 && attacker.side === 'hero') {
    const charge = state.charges.splice(chargeIdx, 1)[0];
    state.blasts.push({ x: charge.x, y: charge.y, life: 1 });
    sfx.boom();
    for (const e of raiders()) {
      if (manhattan(e.x, e.y, charge.x, charge.y) <= 1) {
        const blast = dealDamage(e, 5);
        floater(e, '-' + blast + ' BOOM', '#ffb347');
        log('The planted charge detonates on ' + e.name + ' for ' + blast + '!', 'good');
        if (e.hp <= 0) log(e.name + ' is blown apart!', 'good');
      }
    }
  }
  refreshIntents(state.units);
}

function raiderAct() {
  const u = state.active;
  if (!u || u.side !== 'raider' || state.over) { state.busy = false; return; }
  const plan = planRaiderTurn(state.mission, u, state.units);
  if (plan.moveTo) {
    u.x = plan.moveTo.x;
    u.y = plan.moveTo.y;
    u.hasMoved = true;
    sfx.move();
    const terrain = terrainAt(state.mission, u.x, u.y);
    log(u.name + ' advances' + (terrain && terrain.cover ? ' into forest cover' : '') +
      (plan.target ? ' and lines up the ' + plan.target.name + '.' : '.'), 'info');
  }
  refreshOverlays();
  setTimeout(() => {
    if (plan.target && plan.target.hp > 0 && inRange(state.mission, u, plan.target)) {
      const preview = previewAttack(state.mission, u, plan.target, state.units, state.charges);
      sfx.shoot();
      resolveAttack(u, plan.target, preview);
    }
    u.hasActed = true;
    if (!checkEnd()) setTimeout(endTurn, 650);
    else { state.busy = false; refreshOverlays(); setHint(); }
  }, plan.moveTo ? 550 : 250);
}

function heroAttack(target) {
  const u = state.active;
  const preview = previewAttack(state.mission, u, target, state.units, state.charges);
  state.preview = null;
  u.hasActed = true;
  sfx.shoot();
  resolveAttack(u, target, preview);
  refreshOverlays();
  setHint();
  if (checkEnd()) { refreshOverlays(); setHint(); }
}

function useAbility(tile) {
  const u = state.active;
  const target = unitAt(tile.x, tile.y);
  if (u.kind === 'vanguard' && target && target.side === 'raider' && manhattan(u.x, u.y, tile.x, tile.y) === 1) {
    const dx = Math.sign(tile.x - u.x), dy = Math.sign(tile.y - u.y);
    const nx = tile.x + dx, ny = tile.y + dy;
    const dest = terrainAt(state.mission, nx, ny);
    const dealt = dealDamage(target, 3);
    floater(target, '-' + dealt + ' BASH', '#ffd968');
    if (dest && dest.passable && !unitAt(nx, ny)) { target.x = nx; target.y = ny; }
    target.stunned = true;
    log('Vanguard shield-bashes ' + target.name + ' for ' + dealt + ', shoving it back — stunned!', 'good');
    sfx.hit();
  } else if (u.kind === 'ranger' && target && target.side === 'raider' && inRange(state.mission, u, target)) {
    const preview = previewAttack(state.mission, u, target, state.units, state.charges);
    sfx.shoot();
    resolveAttack(u, target, preview);
    const dx = Math.sign(target.x - u.x), dy = Math.sign(target.y - u.y);
    const behind = unitAt(target.x + dx, target.y + dy);
    if (behind && behind.side === 'raider') {
      const dealt = dealDamage(behind, 3);
      floater(behind, '-' + dealt + ' pierced', '#8fe3a8');
      log('The arrow pierces through into ' + behind.name + ' for ' + dealt + '!', 'good');
      if (behind.hp <= 0) log(behind.name + ' is defeated!', 'good');
    }
  } else if (u.kind === 'medic' && target && target.side === 'hero' && manhattan(u.x, u.y, tile.x, tile.y) <= 3) {
    const healed = Math.min(6, target.maxHp - target.hp);
    target.hp += healed;
    target.shield = Math.max(target.shield, 4);
    target.poison = 0;
    target.cursed = 0;
    floater(target, '+' + healed + ' ♥ ⛨', '#8fe3a8');
    log('Medic dresses ' + target.name + ': +' + healed + ' HP, 4 HP shield, ailments cleansed.', 'good');
    sfx.heal();
  } else if (u.kind === 'sapper' && !target && manhattan(u.x, u.y, tile.x, tile.y) <= 3) {
    const terrain = terrainAt(state.mission, tile.x, tile.y);
    if (!terrain || !terrain.passable) return false;
    state.charges.push({ x: tile.x, y: tile.y });
    log('Sapper plants a charge. Any shot landing on that tile detonates 5 AoE damage!', 'good');
    sfx.select();
  } else {
    return false;
  }
  u.hasActed = true;
  state.abilityMode = false;
  state.preview = null;
  refreshIntents(state.units);
  refreshOverlays();
  setHint();
  if (checkEnd()) { refreshOverlays(); setHint(); }
  return true;
}

function clickTile(x, y) {
  if (state.over || state.busy) return;
  const u = state.active;
  const clicked = unitAt(x, y);
  if (clicked) state.selected = clicked;
  if (!u || u.side !== 'hero') return;

  if (state.abilityMode) {
    if (useAbility({ x, y })) return;
    state.abilityMode = false;
    refreshOverlays(); setHint();
    return;
  }
  // confirm a previewed attack by clicking the target again
  if (state.preview && clicked && clicked.id === state.preview.target.id) {
    heroAttack(clicked);
    return;
  }
  // click a raider in range: show the preview first, never fire blind
  if (clicked && clicked.side === 'raider' && !u.hasActed && inRange(state.mission, u, clicked)) {
    const p = previewAttack(state.mission, u, clicked, state.units, state.charges);
    state.preview = { attacker: u, target: clicked, ...p };
    state.selected = u;
    sfx.select();
    return;
  }
  // move along the blue overlay
  if (!u.hasMoved && state.moveTiles && state.moveTiles.has(x + ',' + y)) {
    u.x = x; u.y = y;
    u.hasMoved = true;
    state.preview = null;
    state.selected = u;
    const terrain = terrainAt(state.mission, x, y);
    log(u.name + ' moves to ' + (terrain ? terrain.name.toLowerCase() : 'open ground') + '.', 'info');
    sfx.move();
    refreshIntents(state.units);
    refreshOverlays();
    setHint();
    return;
  }
  state.preview = null;
}

function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (1280 / rect.width),
    y: (evt.clientY - rect.top) * (720 / rect.height),
  };
}

canvas.addEventListener('click', (evt) => {
  canvas.focus();
  const p = canvasPos(evt);
  for (const b of panelButtons(state)) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      if (b.id === 'ability' && state.active && state.active.side === 'hero' && !state.active.hasActed && !state.over) {
        state.abilityMode = !state.abilityMode;
        state.preview = null;
        refreshOverlays(); setHint();
      } else if (b.id === 'end' && state.active && state.active.side === 'hero' && !state.over && !state.busy) {
        endTurn();
      } else if (b.id === 'mission1') startMission(0);
      else if (b.id === 'mission2') startMission(1);
      else if (b.id === 'restart') startMission(state.missionIdx);
      return;
    }
  }
  const tx = Math.floor((p.x - OX) / TILE);
  const ty = Math.floor((p.y - OY) / TILE);
  if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS) clickTile(tx, ty);
});

canvas.addEventListener('mousemove', (evt) => {
  const p = canvasPos(evt);
  const tx = Math.floor((p.x - OX) / TILE);
  const ty = Math.floor((p.y - OY) / TILE);
  state.hover = tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS ? { x: tx, y: ty } : null;
  // live preview while hovering a raider in range
  const u = state.active;
  if (u && u.side === 'hero' && !u.hasActed && !state.abilityMode && state.hover) {
    const target = unitAt(tx, ty);
    if (target && target.side === 'raider' && inRange(state.mission, u, target)) {
      const p2 = previewAttack(state.mission, u, target, state.units, state.charges);
      state.preview = { attacker: u, target, ...p2 };
    }
  }
});

window.addEventListener('keydown', (evt) => {
  const key = evt.key.toLowerCase();
  if (key === ' ') {
    evt.preventDefault();
    if (state.active && state.active.side === 'hero' && !state.over && !state.busy) endTurn();
  } else if (key === 'a') {
    if (state.active && state.active.side === 'hero' && !state.active.hasActed && !state.over) {
      state.abilityMode = !state.abilityMode;
      state.preview = null;
      refreshOverlays(); setHint();
    }
  } else if (key === 'r') startMission(state.missionIdx);
  else if (key === 'm') { state.soundOn = toggleSound(); }
  else if (key === '1') startMission(0);
  else if (key === '2') startMission(1);
  else if (key.startsWith('arrow')) {
    evt.preventDefault();
    const h = state.hover || { x: state.active ? state.active.x : 0, y: state.active ? state.active.y : 0 };
    if (key === 'arrowleft') h.x = Math.max(0, h.x - 1);
    if (key === 'arrowright') h.x = Math.min(COLS - 1, h.x + 1);
    if (key === 'arrowup') h.y = Math.max(0, h.y - 1);
    if (key === 'arrowdown') h.y = Math.min(ROWS - 1, h.y + 1);
    state.hover = h;
  } else if (key === 'enter' && state.hover) {
    clickTile(state.hover.x, state.hover.y);
  }
});

// ---------- screenshot presets: real states, still fully playable ----------

function place(kind, side, x, y, hp) {
  const u = state.units.find((unit) => unit.kind === kind && unit.side === side && unit.hp > 0) ||
    state.units.find((unit) => unit.kind === kind && unit.side === side);
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

function activate(unit, round) {
  state.round = round;
  state.order = initiativeOrder(state.units);
  state.turnIdx = state.order.indexOf(unit);
  state.active = unit;
  state.selected = unit;
  state.actedIds = new Set(state.order.slice(0, state.turnIdx).map((u) => u.id));
  unit.hasMoved = false;
  unit.hasActed = false;
  refreshIntents(state.units);
  refreshOverlays();
  setHint();
}

function applyShot(name) {
  if (name === 'cover') {
    startMission(0);
    const ranger = place('ranger', 'hero', 4, 2, 9);
    place('vanguard', 'hero', 6, 4, 14);
    place('medic', 'hero', 5, 6, 11);
    place('sapper', 'hero', 8, 6, 12);
    const brute = place('brute', 'raider', 5, 3, 13);
    place('grunt', 'raider', 2, 1, 12);
    place('stinger', 'raider', 9, 2, 9);
    place('hexer', 'raider', 9, 1, 10);
    const grunt2 = state.units.filter((u) => u.kind === 'grunt')[1];
    grunt2.x = 10; grunt2.y = 4; grunt2.hp = 12;
    state.charges = [{ x: 5, y: 3 }];
    state.log = [];
    log('Round 2 — Sapper planted a charge under the Brute.', 'info');
    log('Ranger holds the hill: +1 range, +15% hit. Vanguard flanks from the far side.', 'good');
    log('Grunt hunts the Ranger — forest cover would cut its hit chance by 25%.', 'bad');
    activate(ranger, 2);
    const p = previewAttack(state.mission, ranger, brute, state.units, state.charges);
    state.preview = { attacker: ranger, target: brute, ...p };
    state.hover = { x: 5, y: 3 };
  } else if (name === 'deploy') {
    startMission(1);
    const sapper = state.units.find((u) => u.kind === 'sapper');
    state.log = [];
    log('Mission 2 — Hold the Beacon for 4 rounds.', 'info');
    log('The river splits the field; the beacon heals whoever stands on it.', 'info');
    log('Sapper acts first: plant a charge on the crossing.', 'good');
    activate(sapper, 1);
    state.abilityMode = true;
    refreshOverlays();
    setHint();
  } else if (name === 'combo') {
    startMission(0);
    place('vanguard', 'hero', 6, 4, 9);
    place('ranger', 'hero', 4, 2, 9);
    const medic = place('medic', 'hero', 5, 5, 11);
    place('sapper', 'hero', 8, 6, 12);
    const brute = place('brute', 'raider', 5, 3, 5);
    const grunt = place('grunt', 'raider', 5, 4, 7);
    place('stinger', 'raider', 9, 2, 9);
    place('hexer', 'raider', 9, 1, 6);
    const grunt2 = state.units.filter((u) => u.kind === 'grunt')[1];
    grunt2.x = 2; grunt2.y = 1; grunt2.hp = 12;
    brute.poison = 0;
    grunt.poison = 2;
    state.blasts = [{ x: 5, y: 3, life: 0.85 }];
    state.floaters = [
      { x: 5, y: 3, text: '-8', color: '#ffd968', life: 0.95 },
      { x: 5, y: 4, text: '-5 BOOM', color: '#ffb347', life: 0.9 },
    ];
    state.log = [];
    log('Ranger hits Brute for 8 from the hill (flanking +2).', 'good');
    log('The planted charge detonates on Grunt for 5!', 'good');
    log('Medic to act: Vanguard is at 9 HP — Field Dressing heals 6 + shield.', 'info');
    activate(medic, 3);
    state.abilityMode = true;
    refreshOverlays();
    setHint();
  } else if (name === 'victory') {
    startMission(0);
    place('vanguard', 'hero', 1, 6, 12);
    place('ranger', 'hero', 9, 5, 9);
    place('medic', 'hero', 4, 7, 11);
    place('sapper', 'hero', 9, 7, 10);
    for (const r of raiders()) r.hp = 0;
    state.round = 4;
    state.log = [];
    log('Ranger hits Hexer for 7 — the last raider falls!', 'good');
    log('VICTORY! All raiders defeated in 4 rounds.', 'good');
    state.over = 'victory';
    state.overText = 'Every raider is down in 4 rounds. The beacon still burns.';
    state.active = state.units.find((u) => u.kind === 'ranger');
    state.selected = state.active;
    state.order = initiativeOrder(state.units);
    refreshIntents(state.units);
    refreshOverlays();
    setHint();
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(shot);
else startMission(0);
state.soundOn = isEnabled();
window.__beaconfall = state;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const f of state.floaters) f.life -= dt * 0.55;
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const b of state.blasts) b.life -= dt * 0.8;
  state.blasts = state.blasts.filter((b) => b.life > 0);
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.2);
  draw(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
