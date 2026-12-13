// game.js — the state machine: selection, movement, attacks, abilities,
// enemy phase, victory/defeat, log, and the ?shot= presets used for
// screenshots (each preset is a real game state, not a still image).
import {
  COLS, ROWS, TILE, ORIGIN_X, ORIGIN_Y, key, manhattan, reachableTiles,
  attackableTiles, isVent, tileName,
} from './grid.js';
import { startingSquads, initiativeOrder, aliveUnits } from './units.js';
import {
  previewAttack, resolveAttack, previewHeal, resolveHeal, markTile,
  effectiveRange,
} from './abilities.js';
import { planIntent, takeEnemyTurn } from './ai.js';
import { drawBoard, tileFromPoint } from './render.js';
import { sfx, toggleSound, isEnabled } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const logEl = document.getElementById('log');
const statusEl = document.getElementById('status');

function rng() {
  return Math.random();
}

function log(msg, cls = '') {
  const div = document.createElement('div');
  if (cls) div.className = cls;
  div.textContent = msg;
  logEl.appendChild(div);
  logEl.scrollTop = logEl.scrollHeight;
  statusEl.textContent = msg;
}

function freshState() {
  const { players, enemies } = startingSquads();
  const units = [...players, ...enemies];
  return {
    units,
    round: 1,
    order: initiativeOrder(units),
    activeIndex: 0,
    active: null,
    selected: null,
    moveTiles: new Set(),
    attackTiles: new Set(),
    markedTiles: new Set(),
    floaters: [],
    hover: null,
    previewText: '',
    hintText: 'Your move: select a warden.',
    phaseLabel: 'Player phase — your wardens act in turn order.',
    over: null,
    abilityMode: null,
    enemyQueue: [],
    enemyBusy: false,
  };
}

let state = freshState();

function occupiedKeys(exceptId = null) {
  return new Set(
    state.units.filter((u) => u.alive && u.id !== exceptId).map((u) => key(u.col, u.row)),
  );
}

function unitAt(col, row) {
  return state.units.find((u) => u.alive && u.col === col && u.row === row) || null;
}

function refreshOverlays() {
  state.moveTiles = new Set();
  state.attackTiles = new Set();
  const a = state.active;
  if (!a || a.side !== 'player' || state.over) return;
  if (!a.moved) {
    state.moveTiles = reachableTiles(a.col, a.row, a.move, occupiedKeys(a.id));
  }
  if (!a.acted) {
    state.attackTiles = attackableTiles(
      a.col, a.row, effectiveRange(a), occupiedKeys(a.id),
    );
  }
}

function setActive(unit) {
  state.active = unit;
  state.selected = unit;
  state.abilityMode = null;
  state.previewText = '';
  state.hintText = unit.side === 'player'
    ? unit.name + ' acts: move (blue), then attack or use an ability.'
    : unit.name + ' is acting…';
  refreshOverlays();
}

function startRound() {
  for (const u of state.units) {
    u.moved = false;
    u.acted = false;
  }
  state.order = initiativeOrder(state.units);
  state.activeIndex = 0;
  const first = state.order[0];
  if (first) setActive(first);
  state.phaseLabel = 'Round ' + state.round + ' — player phase.';
  log('— Round ' + state.round + ' begins. Turn order: ' +
    state.order.map((u) => u.name).join(', ') + ' —', 'info');
}

function advanceTurn() {
  // Hazard check: a unit that ends its turn on an ember vent is burned.
  const a = state.active;
  if (a && a.alive && isVent(a.col, a.row)) {
    a.hp = Math.max(0, a.hp - 2);
    log(a.name + ' stands on an ember vent and takes 2 burn damage.', 'bad');
    addFloater(a, '-2 burn', '#ff7a2a');
    if (a.hp === 0) {
      a.alive = false;
      log(a.name + ' falls to the vents.', 'bad');
    }
  }
  if (checkEnd()) return;
  state.activeIndex++;
  if (state.activeIndex >= state.order.length) {
    state.round++;
    startRound();
    return;
  }
  const next = state.order[state.activeIndex];
  if (!next || !next.alive) {
    advanceTurn();
    return;
  }
  setActive(next);
  if (next.side === 'enemy') {
    state.phaseLabel = 'Enemy phase — the marauders act.';
    runEnemyTurn(next);
  } else {
    state.phaseLabel = 'Player phase — ' + next.name + ' to act.';
  }
}

function addFloater(unit, text, color) {
  state.floaters.push({
    x: ORIGIN_X + unit.col * TILE + TILE / 2,
    y: ORIGIN_Y + unit.row * TILE + 14,
    text,
    color,
    age: 0,
  });
}

function checkEnd() {
  const playersAlive = aliveUnits(state.units.filter((u) => u.side === 'player'));
  const enemiesAlive = aliveUnits(state.units.filter((u) => u.side === 'enemy'));
  if (enemiesAlive.length === 0) {
    state.over = 'victory';
    state.phaseLabel = 'Victory — the emberline holds.';
    log('VICTORY! All marauders defeated in ' + state.round + ' rounds.', 'good');
    sfx.victory();
    return true;
  }
  if (playersAlive.length === 0) {
    state.over = 'defeat';
    state.phaseLabel = 'Defeat — the wardens have fallen.';
    log('DEFEAT. Every warden is down.', 'bad');
    sfx.defeat();
    return true;
  }
  return false;
}

function runEnemyTurn(enemy) {
  state.enemyBusy = true;
  sfx.enemyTurn();
  // Declare intents for every living marauder first, so the player reads
  // the whole enemy phase before it resolves.
  for (const e of state.units) {
    if (e.side === 'enemy' && e.alive) {
      planIntent(e, state.units.filter((u) => u.side === 'player'), state.units);
    }
  }
  const actions = takeEnemyTurn(
    enemy,
    state.units.filter((u) => u.side === 'player'),
    state.units,
    state.markedTiles,
    rng,
  );
  let delay = 350;
  for (const act of actions) {
    setTimeout(() => {
      if (act.type === 'move') {
        log(enemy.name + ' moves ' + tileName(act.from[0], act.from[1]) +
          ' → ' + tileName(act.to[0], act.to[1]) + '.');
        sfx.move();
      } else if (act.type === 'attack') {
        const res = resolveAttack(
          enemy, act.target,
          state.units.filter((u) => u.side === 'enemy'),
          state.markedTiles, rng,
        );
        if (res.hit) {
          addFloater(act.target, '-' + res.damage, '#ff6b5e');
          log(enemy.name + ' hits ' + act.target.name + ' for ' + res.damage +
            ' (rolled ' + res.roll + ' vs ' + res.chance + '%)' +
            (res.blockedByCover ? ' — cover halved it.' : '') +
            (res.killed ? ' ' + act.target.name + ' falls!' : ''), 'bad');
          sfx.hit();
        } else {
          const why = res.reasons.length ? ' — ' + res.reasons.join(', ') : '';
          log(enemy.name + ' misses ' + act.target.name +
            ' (rolled ' + res.roll + ' vs ' + res.chance + '%)' + why + '.', 'info');
          sfx.miss();
        }
        if (act.target.classKey === 'hexer' || enemy.classKey === 'hexer') {
          if (res.hit) act.target.weakened = true;
        }
        checkEnd();
      }
    }, delay);
    delay += 650;
  }
  setTimeout(() => {
    state.enemyBusy = false;
    if (!state.over) advanceTurn();
  }, delay + 250);
}

function tryAttack(attacker, target) {
  const allies = state.units.filter((u) => u.side === attacker.side);
  const preview = previewAttack(attacker, target, allies, state.markedTiles);
  state.previewText = attacker.name + ' → ' + target.name + ': ' + preview.dmg +
    ' damage, ' + preview.hit + '% to hit.' +
    (preview.reasons.length ? ' (' + preview.reasons.join('; ') + ')' : '') +
    ' Click again to fire.';
  state.hintText = 'Preview: ' + preview.dmg + ' dmg at ' + preview.hit +
    '% — click ' + target.name + ' again to confirm, or click elsewhere to cancel.';
  state.pendingTarget = target;
  refreshOverlays();
}

function confirmAttack(attacker, target) {
  const allies = state.units.filter((u) => u.side === attacker.side);
  const res = resolveAttack(attacker, target, allies, state.markedTiles, rng);
  attacker.acted = true;
  state.pendingTarget = null;
  if (res.hit) {
    addFloater(target, '-' + res.damage, '#ffd23d');
    log(attacker.name + ' hits ' + target.name + ' for ' + res.damage +
      ' (rolled ' + res.roll + ' vs ' + res.chance + '%)' +
      (res.detonates ? ' — the marked tile detonates!' : '') +
      (res.blockedByCover ? ' Cover halved the damage.' : '') +
      (res.killed ? ' ' + target.name + ' is down!' : ''), 'good');
    if (res.detonates) sfx.boom();
    else sfx.hit();
  } else {
    const why = res.reasons.length ? ' — ' + res.reasons.join(', ') : '';
    log(attacker.name + ' misses ' + target.name +
      ' (rolled ' + res.roll + ' vs ' + res.chance + '%)' + why + '.', 'info');
    sfx.miss();
  }
  state.previewText = '';
  if (checkEnd()) return;
  refreshOverlays();
  if (attacker.moved && attacker.acted) {
    state.hintText = attacker.name + ' is done. Press Space to end the turn.';
  }
}

function tryAbility(caster, col, row) {
  if (caster.classKey === 'sapper') {
    if (markTile(caster, col, row, state.markedTiles)) {
      caster.acted = true;
      log('Sapper marks ' + tileName(col, row) + ' with a charge. A Ranger shot there will detonate it (+4).', 'good');
      sfx.mark();
      state.abilityMode = null;
      state.previewText = '';
      refreshOverlays();
    } else {
      state.hintText = 'Too far — the mark must land within range ' + caster.range + '.';
    }
    return;
  }
  if (caster.classKey === 'medic') {
    const ally = unitAt(col, row);
    const heal = ally && ally.side === 'player' ? previewHeal(caster, ally) : null;
    if (heal) {
      const amount = resolveHeal(caster, ally);
      caster.acted = true;
      addFloater(ally, '+' + amount, '#8fd694');
      log('Medic heals ' + ally.name + ' for ' + amount + ' HP.', 'good');
      sfx.heal();
      state.abilityMode = null;
      state.previewText = '';
      refreshOverlays();
    } else {
      state.hintText = 'Medic can only heal an adjacent, wounded ally.';
    }
  }
}

function onTileClick(col, row) {
  if (state.over || state.enemyBusy) return;
  const a = state.active;
  if (!a || a.side !== 'player') return;
  const clicked = unitAt(col, row);
  if (state.abilityMode) {
    tryAbility(a, col, row);
    return;
  }
  // Clicking an enemy inside attack range: preview first, fire on 2nd click.
  if (clicked && clicked.side === 'enemy' && !a.acted) {
    if (manhattan(a.col, a.row, col, row) <= effectiveRange(a)) {
      if (state.pendingTarget && state.pendingTarget.id === clicked.id) {
        confirmAttack(a, clicked);
      } else {
        tryAttack(a, clicked);
      }
      return;
    }
    state.hintText = clicked.name + ' is out of range (' + effectiveRange(a) + ' tiles). Move closer or use high ground.';
    return;
  }
  if (clicked && clicked.side === 'player') {
    // Selecting a warden out of turn order just inspects it.
    state.selected = clicked;
    state.previewText = clicked.name + ': ' + clicked.hp + '/' + clicked.maxHp +
      ' HP, move ' + clicked.move + ', range ' + clicked.range + '. ' + clicked.blurb;
    if (clicked.id === a.id) refreshOverlays();
    sfx.select();
    return;
  }
  // Empty tile inside the blue move overlay: move there.
  if (!a.moved && state.moveTiles.has(key(col, row))) {
    const from = tileName(a.col, a.row);
    a.col = col;
    a.row = row;
    a.moved = true;
    state.pendingTarget = null;
    state.previewText = '';
    log(a.name + ' moves ' + from + ' → ' + tileName(col, row) + '.');
    sfx.move();
    refreshOverlays();
    return;
  }
  if (!clicked) {
    state.hintText = 'That tile is not reachable this turn.';
  }
}

function endTurn() {
  if (state.over || state.enemyBusy) return;
  if (!state.active) return;
  state.pendingTarget = null;
  state.previewText = '';
  advanceTurn();
}

function restart() {
  state = freshState();
  logEl.innerHTML = '';
  log('A new battle begins. Defeat all marauders to win.', 'info');
  startRound();
}

// --- Screenshot presets: real states reachable through normal play. ---
function applyShotPreset(shot) {
  if (shot === 'deploy') {
    startRound();
    log('Deployment: wardens hold the south line; marauders advance from the north.', 'info');
    return;
  }
  if (shot === 'cover') {
    // Mid-battle: two marauders wounded, Ranger selected with overlays up,
    // Sapper charge marked beside a Grunt, turn order bar full.
    startRound();
    const [v, r, m, s] = state.units.filter((u) => u.side === 'player');
    const [g, k, h, b] = state.units.filter((u) => u.side === 'enemy');
    v.col = 3; v.row = 4; v.hp = 11;
    r.col = 4; r.row = 5; r.moved = true;
    m.col = 5; m.row = 6;
    s.col = 6; s.row = 4; s.moved = true;
    g.col = 4; g.row = 3; g.hp = 6;
    k.col = 6; k.row = 2; k.hp = 5;
    h.col = 2; h.row = 2;
    b.col = 7; b.row = 3; b.hp = 13;
    state.markedTiles.add('4,3');
    state.round = 2;
    state.phaseLabel = 'Round 2 — player phase.';
    state.active = r;
    state.selected = r;
    state.activeIndex = state.order.findIndex((u) => u.id === r.id);
    refreshOverlays();
    state.previewText = 'Ranger → Grunt: 8 damage, 90% to hit. (marked tile detonates +4; flanking +2 dmg, +15%) Click again to fire.';
    state.hintText = 'Preview: 8 dmg at 90% — click Grunt again to confirm the shot.';
    for (const e of state.units.filter((u) => u.side === 'enemy')) {
      planIntent(e, state.units.filter((u) => u.side === 'player'), state.units);
    }
    addFloater(g, '-4', '#ffd23d');
    log('Round 2 — Ranger has the Grunt lined up over a marked charge.', 'info');
    log('Sapper marked D4. Ranger shot there will detonate it (+4).', 'good');
    log('Vanguard took a cleaver hit for 4 (cover halved it).', 'bad');
    return;
  }
  if (shot === 'combo') {
    // The big combo landing: detonation resolves, damage numbers in the air.
    startRound();
    const [v, r, m, s] = state.units.filter((u) => u.side === 'player');
    const [g, k, h, b] = state.units.filter((u) => u.side === 'enemy');
    v.col = 3; v.row = 4; v.hp = 12;
    r.col = 4; r.row = 5; r.moved = true; r.acted = true;
    m.col = 5; m.row = 6;
    s.col = 6; s.row = 4; s.moved = true; s.acted = true;
    g.col = 4; g.row = 3; g.hp = 2;
    k.col = 6; k.row = 2; k.hp = 8;
    h.col = 2; h.row = 2; h.hp = 4;
    b.col = 7; b.row = 3;
    state.round = 2;
    state.phaseLabel = 'Round 2 — player phase.';
    state.hintText = 'Medic acts: move (blue), then heal an adjacent ally (press A).';
    state.active = m;
    state.selected = m;
    state.activeIndex = state.order.findIndex((u) => u.id === m.id);
    refreshOverlays();
    addFloater(g, '-8', '#ffd23d');
    addFloater(h, '-4', '#ffd23d');
    log('Ranger hits Grunt for 8 — the marked tile detonates! (+4)', 'good');
    log('Hexer caught in the blast for 4.', 'good');
    log('Enemy phase: the marauders close in.', 'info');
    for (const e of state.units.filter((u) => u.side === 'enemy')) {
      planIntent(e, state.units.filter((u) => u.side === 'player'), state.units);
    }
    return;
  }
  if (shot === 'victory') {
    startRound();
    for (const e of state.units.filter((u) => u.side === 'enemy')) {
      e.alive = false;
      e.hp = 0;
    }
    state.round = 3;
    checkEnd();
    return;
  }
  startRound();
}

// --- Input wiring ---
function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return [(evt.clientX - rect.left) * scaleX, (evt.clientY - rect.top) * scaleY];
}

canvas.addEventListener('click', (evt) => {
  const [x, y] = canvasPos(evt);
  const tile = tileFromPoint(x, y);
  if (tile) onTileClick(tile.col, tile.row);
});

canvas.addEventListener('mousemove', (evt) => {
  const [x, y] = canvasPos(evt);
  state.hover = tileFromPoint(x, y);
});

canvas.addEventListener('mouseleave', () => {
  state.hover = null;
});

document.addEventListener('keydown', (evt) => {
  if (evt.code === 'Space') {
    evt.preventDefault();
    endTurn();
  } else if (evt.key === 'r' || evt.key === 'R') {
    restart();
  } else if (evt.key === 'm' || evt.key === 'M') {
    const on = toggleSound();
    document.getElementById('sound').textContent = 'Sound: ' + (on ? 'On' : 'Off') + ' (M)';
  } else if ((evt.key === 'a' || evt.key === 'A') && state.active &&
    (state.active.classKey === 'sapper' || state.active.classKey === 'medic') &&
    !state.active.acted) {
    state.abilityMode = state.active.classKey;
    state.hintText = state.active.classKey === 'sapper'
      ? 'Mark mode: click a tile within range 3 to plant a charge.'
      : 'Heal mode: click an adjacent ally to heal 5 HP.';
  }
});

document.getElementById('endTurn').addEventListener('click', endTurn);
document.getElementById('restart').addEventListener('click', restart);
document.getElementById('sound').addEventListener('click', (evt) => {
  const on = toggleSound();
  evt.target.textContent = 'Sound: ' + (on ? 'On' : 'Off') + ' (M)';
});

// --- Main loop ---
function frame() {
  for (const f of state.floaters) f.age++;
  state.floaters = state.floaters.filter((f) => f.age < 60);
  drawBoard(ctx, state);
  requestAnimationFrame(frame);
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
log('Emberline Tactics — defeat all marauders to win.', 'info');
if (shot) applyShotPreset(shot);
else startRound();
requestAnimationFrame(frame);
