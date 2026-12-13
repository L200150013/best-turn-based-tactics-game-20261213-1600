// render.js — all canvas drawing: board, terrain, overlays, units with
// distinct silhouettes, floating damage numbers, turn order bar and the
// victory / defeat screens. Nothing here touches game rules.
import {
  COLS, ROWS, TILE, ORIGIN_X, ORIGIN_Y, tileAt, tileName, colLabel,
} from './grid.js';

function tileXY(col, row) {
  return [ORIGIN_X + col * TILE, ORIGIN_Y + row * TILE];
}

function drawTerrain(ctx, col, row) {
  const [x, y] = tileXY(col, row);
  const t = tileAt(col, row);
  ctx.fillStyle = t === '^' ? '#3d3220' : t === '~' ? '#4a2418' : '#2e2620';
  ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
  ctx.strokeStyle = '#171008';
  ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
  if (t === '#') {
    ctx.fillStyle = '#8a6a35';
    ctx.fillRect(x + 8, y + 8, TILE - 16, TILE - 16);
    ctx.strokeStyle = '#5e4519';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 8, y + 8, TILE - 16, TILE - 16);
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 8);
    ctx.lineTo(x + TILE - 8, y + TILE - 8);
    ctx.moveTo(x + TILE - 8, y + 8);
    ctx.lineTo(x + 8, y + TILE - 8);
    ctx.stroke();
    ctx.lineWidth = 1;
  } else if (t === '^') {
    ctx.fillStyle = '#c9a35a';
    ctx.beginPath();
    ctx.moveTo(x + 10, y + TILE - 12);
    ctx.lineTo(x + TILE / 2, y + 12);
    ctx.lineTo(x + TILE - 10, y + TILE - 12);
    ctx.closePath();
    ctx.fill();
  } else if (t === '~') {
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath();
    ctx.arc(x + TILE / 2, y + TILE / 2, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.arc(x + TILE / 2, y + TILE / 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Coordinate labels on the outer rim, so the grid reads at a glance.
  ctx.fillStyle = '#8d7c5c';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'center';
  if (row === 0) ctx.fillText(colLabel(col), x + TILE / 2, y - 4);
  if (col === 0) ctx.fillText(String(row + 1), x - 6, y + TILE / 2 + 3);
}

function drawUnit(ctx, unit, selected, isActive) {
  const [x, y] = tileXY(unit.col, unit.row);
  const cx = x + TILE / 2;
  const cy = y + TILE / 2;
  // Side ring + class silhouette: circle for wardens, diamond for marauders,
  // with a bold glyph so each class reads even when shrunk.
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fillStyle = unit.dark;
  ctx.fill();
  ctx.lineWidth = isActive ? 4 : 2;
  ctx.strokeStyle = isActive ? '#ffe9a8' : unit.color;
  ctx.stroke();
  ctx.fillStyle = unit.color;
  if (unit.side === 'player') {
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 18);
    ctx.lineTo(cx + 18, cy);
    ctx.lineTo(cx, cy + 18);
    ctx.lineTo(cx - 18, cy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#14100c';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit.glyph, cx, cy + 1);
  ctx.textBaseline = 'alphabetic';
  // HP bar under the token.
  const w = 40;
  ctx.fillStyle = '#1a120a';
  ctx.fillRect(cx - w / 2, y + TILE - 12, w, 6);
  ctx.fillStyle = unit.hp / unit.maxHp > 0.5 ? '#7ee081' : unit.hp / unit.maxHp > 0.25 ? '#ffd479' : '#ff6b5e';
  ctx.fillRect(cx - w / 2, y + TILE - 12, (w * unit.hp) / unit.maxHp, 6);
  // Status ticks: weakened (W) and marked target ring.
  if (unit.weakened) {
    ctx.fillStyle = '#e07be0';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('W', x + TILE - 8, y + 12);
  }
  if (selected && selected.id === unit.id) {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.lineWidth = 1;
  }
}

export function drawBoard(ctx, state) {
  ctx.clearRect(0, 0, 960, 640);
  // Turn order bar across the top.
  ctx.fillStyle = '#241c14';
  ctx.fillRect(0, 0, 960, 52);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TURN ORDER  ·  Round ' + state.round, 16, 20);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#d8c9a8';
  ctx.fillText(state.phaseLabel, 16, 38);
  let chipX = 300;
  for (const unit of state.order) {
    const active = state.active && state.active.id === unit.id;
    ctx.fillStyle = active ? unit.color : unit.dark;
    ctx.beginPath();
    ctx.roundRect(chipX, 10, 62, 32, 6);
    ctx.fill();
    ctx.fillStyle = active ? '#14100c' : '#f2e8d5';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(unit.glyph + ' ' + unit.hp, chipX + 31, 30);
    ctx.textAlign = 'left';
    chipX += 68;
  }
  // Board tiles.
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) drawTerrain(ctx, c, r);
  }
  // Marked tiles (Sapper charges) pulse orange.
  for (const k of state.markedTiles) {
    const [c, r] = k.split(',').map(Number);
    const [x, y] = tileXY(c, r);
    ctx.fillStyle = 'rgba(255,122,42,0.55)';
    ctx.beginPath();
    ctx.arc(x + TILE / 2, y + TILE / 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', x + TILE / 2, y + TILE / 2 + 4);
    ctx.textAlign = 'left';
  }
  // Move overlay (blue) and attack-range overlay (red) for the active unit.
  if (state.active && state.active.side === 'player' && !state.over) {
    ctx.fillStyle = 'rgba(77,163,255,0.35)';
    for (const k of state.moveTiles) {
      const [c, r] = k.split(',').map(Number);
      const [x, y] = tileXY(c, r);
      ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
    }
    ctx.fillStyle = 'rgba(255,80,60,0.28)';
    for (const k of state.attackTiles) {
      const [c, r] = k.split(',').map(Number);
      const [x, y] = tileXY(c, r);
      ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
    }
  }
  // Hover preview: the tile under the cursor.
  if (state.hover) {
    const [x, y] = tileXY(state.hover.col, state.hover.row);
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.lineWidth = 1;
  }
  for (const unit of state.units) {
    if (unit.alive) drawUnit(ctx, unit, state.selected, state.active && state.active.id === unit.id);
  }
  // Enemy intent labels above marauders.
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  for (const unit of state.units) {
    if (!unit.alive || unit.side !== 'enemy' || !unit.intent) continue;
    const [x, y] = tileXY(unit.col, unit.row);
    ctx.fillStyle = 'rgba(20,12,6,0.85)';
    const w = ctx.measureText(unit.intent).width + 10;
    ctx.fillRect(x + TILE / 2 - w / 2, y - 18, w, 15);
    ctx.fillStyle = '#ffb0a5';
    ctx.fillText(unit.intent, x + TILE / 2, y - 6);
  }
  ctx.textAlign = 'left';
  // Floating damage numbers.
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  for (const n of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - n.age / 60);
    ctx.fillStyle = n.color;
    ctx.fillText(n.text, n.x, n.y - n.age * 0.6);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  // Right-hand panel: objective, selected unit, preview line.
  const px = 640;
  ctx.fillStyle = '#241c14';
  ctx.fillRect(px, 60, 304, 480);
  ctx.strokeStyle = '#6b4f2a';
  ctx.strokeRect(px + 0.5, 60.5, 304, 480);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('OBJECTIVE', px + 14, 86);
  ctx.fillStyle = '#f2e8d5';
  ctx.font = '13px sans-serif';
  ctx.fillText('Defeat all marauders.', px + 14, 106);
  ctx.fillText('Enemies left: ' + state.units.filter((u) => u.side === 'enemy' && u.alive).length, px + 14, 126);
  ctx.fillText('Wardens left: ' + state.units.filter((u) => u.side === 'player' && u.alive).length, px + 14, 146);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('SELECTED', px + 14, 180);
  const sel = state.selected;
  if (sel) {
    ctx.fillStyle = sel.color;
    ctx.beginPath();
    ctx.arc(px + 30, 210, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14100c';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sel.glyph, px + 30, 215);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f2e8d5';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(sel.name + '  ' + sel.hp + '/' + sel.maxHp + ' HP', px + 54, 206);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#d8c9a8';
    ctx.fillText('Move ' + sel.move + '  ·  Range ' + sel.range + '  ·  Dmg ' + sel.damage, px + 54, 224);
    wrapText(ctx, sel.blurb, px + 14, 248, 276, 16);
    if (sel.classKey === 'sapper') {
      ctx.fillStyle = '#ffd479';
      ctx.fillText('Ability: press A, then click a tile in', px + 14, 300);
      ctx.fillText('range to mark it with a charge.', px + 14, 318);
    }
    if (sel.classKey === 'medic') {
      ctx.fillStyle = '#ffd479';
      ctx.fillText('Ability: press A, then click an adjacent', px + 14, 300);
      ctx.fillText('ally to heal 5 HP.', px + 14, 318);
    }
  } else {
    ctx.fillStyle = '#d8c9a8';
    ctx.font = '13px sans-serif';
    ctx.fillText('Click one of your wardens.', px + 14, 206);
  }
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('PREVIEW', px + 14, 352);
  ctx.fillStyle = '#f2e8d5';
  ctx.font = '13px sans-serif';
  wrapText(ctx, state.previewText || 'Hover an enemy in range to see damage and hit chance before you commit.', px + 14, 372, 276, 16);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('LEGEND', px + 14, 452);
  ctx.fillStyle = '#d8c9a8';
  ctx.font = '12px sans-serif';
  ctx.fillText('# crate = cover (halves dmg, -25% hit)', px + 14, 472);
  ctx.fillText('^ ridge = high ground (+1 range, +10%)', px + 14, 490);
  ctx.fillText('~ vent = hazard (2 dmg at turn end)', px + 14, 508);
  ctx.fillText('Blue = can move   Red = can shoot', px + 14, 526);
  // Bottom hint strip.
  ctx.fillStyle = '#241c14';
  ctx.fillRect(0, 556, 960, 84);
  ctx.fillStyle = '#d8c9a8';
  ctx.font = '13px sans-serif';
  ctx.fillText(state.hintText, 16, 584);
  ctx.fillStyle = '#8d7c5c';
  ctx.font = '12px sans-serif';
  ctx.fillText('Click warden → click blue tile to move → click red enemy to preview → click again to fire. Space ends the turn.', 16, 608);
  // Victory / defeat overlay.
  if (state.over) {
    ctx.fillStyle = 'rgba(10,6,3,0.82)';
    ctx.fillRect(0, 0, 960, 640);
    ctx.textAlign = 'center';
    ctx.fillStyle = state.over === 'victory' ? '#8fd694' : '#ff8a7a';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(state.over === 'victory' ? 'VICTORY!' : 'DEFEAT', 480, 280);
    ctx.fillStyle = '#f2e8d5';
    ctx.font = '18px sans-serif';
    ctx.fillText(
      state.over === 'victory'
        ? 'Every marauder is down. The emberline holds — ' + state.round + ' rounds.'
        : 'The wardens have fallen. Press R to try again.',
      480, 322,
    );
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#ffd479';
    ctx.fillText('Press R to restart the battle.', 480, 352);
    ctx.textAlign = 'left';
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

export function tileFromPoint(px, py) {
  const col = Math.floor((px - ORIGIN_X) / TILE);
  const row = Math.floor((py - ORIGIN_Y) / TILE);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  return { col, row };
}

export { tileName };
