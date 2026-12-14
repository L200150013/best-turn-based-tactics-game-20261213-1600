// render.js — all canvas drawing: terrain you can read at a glance, unit
// figures with a different silhouette per class, move/attack overlays that
// never hide the board, the turn-order bar, preview card and battle log.

import { COLS, ROWS, tileAt } from './grid.js';

export const TILE = 76;
export const OX = 16;
export const OY = 96;
export const PANEL_X = 868;
export const PANEL_W = 396;

export function tileCenter(x, y) {
  return { cx: OX + x * TILE + TILE / 2, cy: OY + y * TILE + TILE / 2 };
}

export function panelButtons(state) {
  const y = 556;
  return [
    { id: 'ability', x: PANEL_X, y, w: 192, h: 44, label: state.abilityMode ? 'Cancel ability (A)' : 'Ability (A)' },
    { id: 'end', x: PANEL_X + 204, y, w: 192, h: 44, label: 'End turn (Space)' },
    { id: 'mission1', x: PANEL_X, y: y + 54, w: 124, h: 38, label: 'Mission 1' },
    { id: 'mission2', x: PANEL_X + 136, y: y + 54, w: 124, h: 38, label: 'Mission 2' },
    { id: 'restart', x: PANEL_X + 272, y: y + 54, w: 124, h: 38, label: 'Restart (R)' },
  ];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.font = weight + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---------- terrain ----------

function drawPine(ctx, cx, cy, s, tone) {
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(cx - 2 * s, cy + 8 * s, 4 * s, 7 * s);
  ctx.fillStyle = tone;
  for (let i = 0; i < 3; i++) {
    const w = (15 - i * 3.4) * s, top = cy - (16 - i * 8) * s;
    ctx.beginPath();
    ctx.moveTo(cx - w, top + 13 * s);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w, top + 13 * s);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTerrainTile(ctx, code, x, y, theme, tick) {
  const px = OX + x * TILE, py = OY + y * TILE;
  const cx = px + TILE / 2, cy = py + TILE / 2;
  const dusk = theme === 'dusk';
  const checker = (x + y) % 2 === 0;
  // base meadow
  ctx.fillStyle = dusk ? (checker ? '#7d7a52' : '#716e48') : (checker ? '#8fbf6a' : '#84b461');
  ctx.fillRect(px, py, TILE, TILE);
  // grass flecks (deterministic per tile)
  ctx.strokeStyle = dusk ? 'rgba(60,58,32,.5)' : 'rgba(52,96,38,.45)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const gx = px + 10 + ((x * 37 + y * 17 + i * 23) % 56);
    const gy = py + 12 + ((x * 13 + y * 41 + i * 19) % 52);
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 6); ctx.stroke();
  }
  if (code === 'F') {
    ctx.fillStyle = dusk ? '#4c5a38' : '#5d8a48';
    ctx.fillRect(px, py, TILE, TILE);
    drawPine(ctx, cx - 21, cy + 12, 0.85, '#2e5d33');
    drawPine(ctx, cx + 21, cy + 14, 0.8, '#356b3b');
    drawPine(ctx, cx, cy - 2, 1.05, '#2a5530');
  } else if (code === 'H') {
    ctx.fillStyle = dusk ? '#a68a5c' : '#c2a468';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = dusk ? '#b89a6c' : '#d4ba82';
    ctx.beginPath(); ctx.ellipse(cx, cy + 10, 30, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dusk ? '#c9ab7c' : '#e6d09c';
    ctx.beginPath(); ctx.ellipse(cx, cy + 2, 21, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 16); ctx.lineTo(cx, cy + 8); ctx.lineTo(cx + 9, cy + 16);
    ctx.stroke();
  } else if (code === 'W') {
    const grad = ctx.createLinearGradient(px, py, px, py + TILE);
    grad.addColorStop(0, '#3f8fd2'); grad.addColorStop(1, '#2b6ea8');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let r = 0; r < 3; r++) {
      const wy = py + 18 + r * 20 + Math.sin(tick / 500 + x + r) * 1.5;
      ctx.beginPath();
      ctx.moveTo(px + 10, wy);
      ctx.quadraticCurveTo(px + 24, wy - 6, px + 38, wy);
      ctx.quadraticCurveTo(px + 52, wy + 6, px + 66, wy);
      ctx.stroke();
    }
  } else if (code === '#') {
    ctx.fillStyle = '#6e6a63';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#8a857c';
    ctx.fillRect(px + 4, py + 6, TILE - 8, TILE - 12);
    ctx.strokeStyle = '#57534c'; ctx.lineWidth = 2;
    for (let r = 0; r < 4; r++) {
      ctx.beginPath(); ctx.moveTo(px + 4, py + 6 + r * 16); ctx.lineTo(px + TILE - 4, py + 6 + r * 16); ctx.stroke();
      const off = r % 2 ? 18 : 38;
      ctx.beginPath(); ctx.moveTo(px + off, py + 6 + r * 16); ctx.lineTo(px + off, py + 22 + r * 16); ctx.stroke();
    }
    ctx.fillStyle = '#9d978d';
    ctx.fillRect(px + 2, py + 2, TILE - 4, 7);
  } else if (code === 'L') {
    ctx.fillStyle = '#3d2b26';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#572e20';
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 29, 19, 0, 0, Math.PI * 2); ctx.fill();
    const pulse = 0.75 + Math.sin(tick / 260 + x * 2 + y) * 0.25;
    ctx.fillStyle = 'rgba(255,110,30,' + pulse + ')';
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.ellipse(cx - 5, cy + 3, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 11, cy + 10, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (code === 'B') {
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(cx, cy + 14, 27, 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#cfc3a5';
    ctx.fillRect(cx - 13, cy + 8, 26, 10);
    const glow = 0.55 + Math.sin(tick / 400) * 0.2;
    const beam = ctx.createLinearGradient(0, py, 0, cy + 10);
    beam.addColorStop(0, 'rgba(255,226,120,0)');
    beam.addColorStop(1, 'rgba(255,226,120,' + glow + ')');
    ctx.fillStyle = beam;
    ctx.fillRect(cx - 9, py + 2, 18, TILE - 24);
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 26); ctx.lineTo(cx + 11, cy - 4); ctx.lineTo(cx, cy + 10); ctx.lineTo(cx - 11, cy - 4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(30,45,25,.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ---------- unit figures (one silhouette per class) ----------

function shadow(ctx, cx, cy, w) {
  ctx.fillStyle = 'rgba(20,30,15,.32)';
  ctx.beginPath(); ctx.ellipse(cx, cy, w, w * 0.32, 0, 0, Math.PI * 2); ctx.fill();
}

function head(ctx, cx, cy, r, skin = '#f0c297') {
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
}

export function drawFigure(ctx, unit, cx, cy, s = 1) {
  const c = unit.color, d = unit.dark;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  shadow(ctx, 0, 24, 20);
  ctx.lineCap = 'round';
  if (unit.kind === 'vanguard') {
    // broad armoured body, big kite shield, sword, plumed helm
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.moveTo(-13, 22); ctx.lineTo(-11, -4); ctx.lineTo(11, -4); ctx.lineTo(13, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(-11, 22); ctx.lineTo(-9, -3); ctx.lineTo(9, -3); ctx.lineTo(11, 22); ctx.closePath(); ctx.fill();
    head(ctx, 0, -13, 8.5);
    ctx.fillStyle = '#c7d2dd';
    ctx.beginPath(); ctx.arc(0, -15, 9.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e2543e';
    ctx.beginPath(); ctx.moveTo(-2, -24); ctx.quadraticCurveTo(8, -30, 13, -22); ctx.quadraticCurveTo(5, -20, -2, -19); ctx.closePath(); ctx.fill();
    // shield
    ctx.fillStyle = '#d7e3ef';
    ctx.beginPath(); ctx.moveTo(-24, -10); ctx.lineTo(-7, -13); ctx.lineTo(-7, 8); ctx.quadraticCurveTo(-7, 20, -15.5, 25); ctx.quadraticCurveTo(-24, 20, -24, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(-15.5, -7); ctx.lineTo(-11, 4); ctx.lineTo(-15.5, 16); ctx.lineTo(-20, 4); ctx.closePath(); ctx.fill();
    // sword
    ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(13, 6); ctx.lineTo(25, -14); ctx.stroke();
    ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(16, 9); ctx.stroke();
  } else if (unit.kind === 'ranger') {
    // hooded cloak, tall bow, quiver
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.quadraticCurveTo(15, -12, 13, 22); ctx.lineTo(-13, 22); ctx.quadraticCurveTo(-15, -12, 0, -22); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(11, -11, 10, 22); ctx.lineTo(-10, 22); ctx.quadraticCurveTo(-11, -11, 0, -20); ctx.fill();
    head(ctx, 0, -11, 7.5);
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.arc(0, -13, 9.5, Math.PI * 0.95, Math.PI * 2.05); ctx.quadraticCurveTo(0, -24, -9.5, -13); ctx.fill();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(17, 0, 21, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
    ctx.strokeStyle = '#f2ead8'; ctx.lineWidth = 1.4;
    const bx = 17 + Math.cos(Math.PI * 0.42) * 21, by = Math.sin(Math.PI * 0.42) * 21;
    ctx.beginPath(); ctx.moveTo(bx, -by); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(30, 0); ctx.stroke();
    ctx.fillStyle = '#8a5a2b';
    ctx.save(); ctx.translate(-13, -6); ctx.rotate(0.5); ctx.fillRect(-3, 0, 6, 16); ctx.restore();
  } else if (unit.kind === 'medic') {
    // white-gold robe, red cross, staff with glowing orb, satchel
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(14, 23); ctx.lineTo(-14, 23); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = 2.4; ctx.stroke();
    head(ctx, 0, -14, 8);
    ctx.fillStyle = '#6b4a2b';
    ctx.beginPath(); ctx.arc(0, -16, 8.6, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#d63c30';
    ctx.fillRect(-2.6, -2, 5.2, 15); ctx.fillRect(-7.5, 2.6, 15, 5.2);
    ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(16, 22); ctx.lineTo(19, -18); ctx.stroke();
    ctx.fillStyle = '#8fe3a8';
    ctx.beginPath(); ctx.arc(19.5, -22, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3d9e57'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = c;
    roundRect(ctx, -21, 8, 11, 10, 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-16.8, 10, 2.6, 6); ctx.fillRect(-18.6, 11.8, 6, 2.6);
  } else if (unit.kind === 'sapper') {
    // goggles, big backpack, round bomb with sparking fuse
    ctx.fillStyle = d;
    roundRect(ctx, -20, -10, 13, 26, 4); ctx.fill();
    ctx.fillStyle = '#e2543e';
    ctx.beginPath(); ctx.arc(-13.5, -14, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(-9, 22); ctx.lineTo(-8, -4); ctx.lineTo(10, -4); ctx.lineTo(12, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a4632';
    ctx.fillRect(-8, 12, 19, 4.5);
    head(ctx, 1, -13, 8.5);
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.arc(1, -16, 9, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.arc(-2.5, -13, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5.5, -13, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-2.5, -13, 3.6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(5.5, -13, 3.6, 0, Math.PI * 2); ctx.stroke();
    // bomb in hand
    ctx.fillStyle = '#2e3440';
    ctx.beginPath(); ctx.arc(18, 8, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.arc(14.5, 4.5, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(18, -1); ctx.quadraticCurveTo(22, -7, 26, -6); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(27, -6, 3, 0, Math.PI * 2); ctx.fill();
  } else if (unit.kind === 'brute') {
    // huge horned bulk, spiked club, jaw guard
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.moveTo(-19, 24); ctx.quadraticCurveTo(-22, -8, -11, -13); ctx.lineTo(11, -13); ctx.quadraticCurveTo(22, -8, 19, 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(-15, 24); ctx.quadraticCurveTo(-17, -6, -9, -11); ctx.lineTo(9, -11); ctx.quadraticCurveTo(17, -6, 15, 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath(); ctx.moveTo(-10, -20); ctx.quadraticCurveTo(-24, -26, -26, -14); ctx.quadraticCurveTo(-17, -13, -11, -12); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -20); ctx.quadraticCurveTo(24, -26, 26, -14); ctx.quadraticCurveTo(17, -13, 11, -12); ctx.closePath(); ctx.fill();
    head(ctx, 0, -17, 9.5, '#d99a6c');
    ctx.fillStyle = '#333';
    ctx.beginPath(); ctx.arc(-3.4, -18, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3.4, -18, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#57534c';
    ctx.fillRect(-7, -12, 14, 5);
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath(); ctx.moveTo(-4, -7); ctx.lineTo(-2, -12); ctx.lineTo(0, -7); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2, -7); ctx.lineTo(4, -12); ctx.lineTo(6, -7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(16, 10); ctx.lineTo(27, -16); ctx.stroke();
    ctx.fillStyle = '#8a857c';
    for (const [sx, sy] of [[27, -16], [23, -8], [29, -6]]) {
      ctx.beginPath(); ctx.arc(sx, sy, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (unit.kind === 'grunt') {
    // mohawk, fur vest, big axe
    ctx.fillStyle = '#6e4a2f';
    ctx.beginPath(); ctx.moveTo(-11, 22); ctx.lineTo(-9, -4); ctx.lineTo(9, -4); ctx.lineTo(11, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(-9, 22); ctx.lineTo(-7, -2); ctx.lineTo(7, -2); ctx.lineTo(9, 22); ctx.closePath(); ctx.fill();
    head(ctx, 0, -12, 8, '#d99a6c');
    ctx.fillStyle = '#b03a2e';
    ctx.beginPath(); ctx.moveTo(-3, -19); ctx.lineTo(0, -30); ctx.lineTo(4, -19); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(11, 12); ctx.lineTo(21, -16); ctx.stroke();
    ctx.fillStyle = '#c7d2dd';
    ctx.beginPath(); ctx.moveTo(21, -18); ctx.quadraticCurveTo(34, -14, 32, -2); ctx.quadraticCurveTo(25, -6, 20, -6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a97a5'; ctx.lineWidth = 1.6; ctx.stroke();
  } else if (unit.kind === 'stinger') {
    // wasp body: striped abdomen, wings, stinger tail, thin legs
    ctx.strokeStyle = '#4a3a14'; ctx.lineWidth = 2.4;
    for (const [lx, ly] of [[-12, 22], [-4, 24], [6, 24], [13, 21]]) {
      ctx.beginPath(); ctx.moveTo(lx * 0.5, 10); ctx.lineTo(lx, ly); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(220,240,255,.8)';
    ctx.beginPath(); ctx.ellipse(-14, -14, 15, 6, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14, -14, 15, 6, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(0, 4, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#33302a';
    for (const yy of [-4, 4, 12]) {
      ctx.beginPath(); ctx.ellipse(0, yy, 12.4 - Math.abs(yy) * 0.35, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    }
    head(ctx, 0, -17, 7.5, '#e8c25a');
    ctx.fillStyle = '#b03a2e';
    ctx.beginPath(); ctx.arc(-3, -18, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3, -18, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#33302a';
    ctx.beginPath(); ctx.moveTo(-3.5, 19); ctx.lineTo(0, 31); ctx.lineTo(3.5, 19); ctx.closePath(); ctx.fill();
  } else if (unit.kind === 'hexer') {
    // tall pointed hat, flowing robe, curse orb
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(16, 2, 15, 23); ctx.lineTo(-15, 23); ctx.quadraticCurveTo(-16, 2, 0, -10); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(11, 3, 11, 23); ctx.lineTo(-11, 23); ctx.quadraticCurveTo(-11, 3, 0, -8); ctx.fill();
    head(ctx, 0, -13, 7.5, '#cbb7e8');
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.moveTo(-13, -17); ctx.lineTo(13, -17); ctx.lineTo(4, -20); ctx.quadraticCurveTo(10, -34, 2, -38); ctx.quadraticCurveTo(-4, -28, -6, -20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8b93c';
    ctx.beginPath(); ctx.arc(0, -18.5, 2.6, 0, Math.PI * 2); ctx.fill();
    const orb = ctx.createRadialGradient(17, 2, 1, 17, 2, 9);
    orb.addColorStop(0, '#e9d5ff'); orb.addColorStop(1, '#7d3c98');
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(17, 2, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#552a68'; ctx.lineWidth = 1.8; ctx.stroke();
  }
  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.65, unit.flash);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, 0, 22, 27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---------- main draw ----------

export function draw(ctx, state, tick) {
  const { mission, units, active, selected, preview, log } = state;
  ctx.fillStyle = '#16202b';
  ctx.fillRect(0, 0, 1280, 720);

  // top bar: title, objective, turn order
  const bar = ctx.createLinearGradient(0, 0, 0, 88);
  bar.addColorStop(0, '#22364a'); bar.addColorStop(1, '#182838');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, 1280, 88);
  ctx.fillStyle = '#e8b93c';
  ctx.fillRect(0, 86, 1280, 2);
  text(ctx, 'BEACONFALL TACTICS', 16, 24, 21, '#ffd968', 'left', '800');
  text(ctx, mission.title + '  ·  Round ' + state.round, 16, 50, 14.5, '#cfe0ef');
  text(ctx, '★ ' + mission.objective, 16, 72, 14.5, '#8fe3a8', 'left', '700');

  const order = state.order.filter((u) => u.hp > 0);
  const chipW = 74, chipGap = 5;
  const startX = 1280 - 16 - order.length * (chipW + chipGap) + chipGap;
  text(ctx, 'TURN ORDER', startX, 14, 11, '#9fb6c9', 'left', '700');
  order.forEach((u, i) => {
    const x = startX + i * (chipW + chipGap), y = 24;
    const isActive = active && u.id === active.id;
    const done = state.actedIds.has(u.id);
    ctx.fillStyle = isActive ? '#ffd968' : u.side === 'hero' ? '#2c4a68' : '#5c2e2a';
    roundRect(ctx, x, y, chipW, 54, 8); ctx.fill();
    if (isActive) { ctx.strokeStyle = '#fff2c4'; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.save();
    if (done && !isActive) ctx.globalAlpha = 0.45;
    drawFigure(ctx, u, x + 20, y + 30, 0.52);
    ctx.restore();
    text(ctx, ({ Vanguard: 'Vang.', Stinger: 'Sting' })[u.name] || u.name, x + 36, y + 18, 10.5, isActive ? '#4a3600' : '#eef4fa', 'left', '800');
    text(ctx, '♥ ' + u.hp, x + 36, y + 37, 12, isActive ? '#7c271e' : '#ffb3a3', 'left', '800');
  });

  // board frame
  ctx.fillStyle = '#0e161f';
  roundRect(ctx, OX - 6, OY - 6, COLS * TILE + 12, ROWS * TILE + 12, 10); ctx.fill();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, tileAt(mission, x, y), x, y, mission.theme, tick);
  }

  // move overlay (blue, translucent, board stays readable)
  if (state.moveTiles && active && active.side === 'hero' && !active.hasMoved) {
    for (const t of state.moveTiles.values()) {
      const px = OX + t.x * TILE, py = OY + t.y * TILE;
      ctx.fillStyle = 'rgba(64,156,255,.42)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,210,255,.9)'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // attack range: a red perimeter around the whole range diamond, plus
  // corner brackets on every raider who can actually be shot
  if (state.attackTiles && active && active.side === 'hero' && !active.hasActed) {
    const inSet = new Set(state.attackTiles.map((t) => t.x + ',' + t.y));
    ctx.strokeStyle = 'rgba(255,70,50,.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const t of state.attackTiles) {
      const px = OX + t.x * TILE, py = OY + t.y * TILE;
      if (!inSet.has(t.x + ',' + (t.y - 1))) { ctx.moveTo(px, py + 1.5); ctx.lineTo(px + TILE, py + 1.5); }
      if (!inSet.has(t.x + ',' + (t.y + 1))) { ctx.moveTo(px, py + TILE - 1.5); ctx.lineTo(px + TILE, py + TILE - 1.5); }
      if (!inSet.has((t.x - 1) + ',' + t.y)) { ctx.moveTo(px + 1.5, py); ctx.lineTo(px + 1.5, py + TILE); }
      if (!inSet.has((t.x + 1) + ',' + t.y)) { ctx.moveTo(px + TILE - 1.5, py); ctx.lineTo(px + TILE - 1.5, py + TILE); }
    }
    ctx.stroke();
    ctx.strokeStyle = '#ff4632'; ctx.lineWidth = 3.6;
    for (const e of units) {
      if (e.side !== 'raider' || e.hp <= 0 || !inSet.has(e.x + ',' + e.y)) continue;
      const px = OX + e.x * TILE, py = OY + e.y * TILE, L = 16, m = 3;
      ctx.beginPath();
      ctx.moveTo(px + m, py + m + L); ctx.lineTo(px + m, py + m); ctx.lineTo(px + m + L, py + m);
      ctx.moveTo(px + TILE - m - L, py + m); ctx.lineTo(px + TILE - m, py + m); ctx.lineTo(px + TILE - m, py + m + L);
      ctx.moveTo(px + TILE - m, py + TILE - m - L); ctx.lineTo(px + TILE - m, py + TILE - m); ctx.lineTo(px + TILE - m - L, py + TILE - m);
      ctx.moveTo(px + m + L, py + TILE - m); ctx.lineTo(px + m, py + TILE - m); ctx.lineTo(px + m, py + TILE - m - L);
      ctx.stroke();
    }
  }
  // ability telegraph (orange) while aiming an ability
  if (state.abilityTiles) {
    for (const t of state.abilityTiles) {
      const px = OX + t.x * TILE, py = OY + t.y * TILE;
      ctx.fillStyle = 'rgba(255,150,40,.4)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2.4;
      ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
  }
  // hover tile
  if (state.hover && !state.over) {
    const px = OX + state.hover.x * TILE, py = OY + state.hover.y * TILE;
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.4;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }

  // intent markers: red target over the hero each raider hunts
  const hunted = new Map();
  for (const u of units) {
    if (u.side === 'raider' && u.hp > 0 && u.intent) {
      hunted.set(u.intent.targetId, (hunted.get(u.intent.targetId) || 0) + 1);
    }
  }

  // units, back row first
  const sorted = units.filter((u) => u.hp > 0).slice().sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const { cx, cy } = tileCenter(u.x, u.y);
    const bob = active && u.id === active.id ? Math.sin(tick / 240) * 2.2 : 0;
    if (active && u.id === active.id) {
      ctx.strokeStyle = '#ffd968'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 26, 27, 10, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd968';
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 46 + bob); ctx.lineTo(cx + 8, cy - 46 + bob); ctx.lineTo(cx, cy - 36 + bob);
      ctx.closePath(); ctx.fill();
    }
    if (selected && u.id === selected.id && (!active || u.id !== active.id)) {
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 26, 27, 10, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (preview && preview.target.id === u.id) {
      ctx.strokeStyle = '#ff4632'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy - 2, 30, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 40, cy - 2); ctx.lineTo(cx - 24, cy - 2);
      ctx.moveTo(cx + 24, cy - 2); ctx.lineTo(cx + 40, cy - 2);
      ctx.moveTo(cx, cy - 42); ctx.lineTo(cx, cy - 26);
      ctx.moveTo(cx, cy + 22); ctx.lineTo(cx, cy + 38);
      ctx.stroke();
    }
    drawFigure(ctx, u, cx, cy + 2 + bob, u.kind === 'brute' ? 1.18 : 1.02);
    // HP bar
    const bw = 52, bx = cx - bw / 2, by = cy + 30;
    ctx.fillStyle = 'rgba(10,16,12,.72)';
    roundRect(ctx, bx - 1.5, by - 1.5, bw + 3, 10, 4); ctx.fill();
    const frac = u.hp / u.maxHp;
    ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.25 ? '#ffb347' : '#ff5a47';
    if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 7, 3); ctx.fill(); }
    if (u.shield > 0) {
      ctx.fillStyle = '#7ec8ff';
      roundRect(ctx, bx, by, Math.min(bw, bw * u.shield / u.maxHp), 3, 2); ctx.fill();
    }
    text(ctx, u.hp + '/' + u.maxHp, cx, by + 3.6, 9.5, '#fff', 'center', '800');
    // status + intent icons
    let iconX = cx - 24;
    const iconY = cy - 34;
    const badge = (label, bg) => {
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(iconX, iconY, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
      text(ctx, label, iconX, iconY + 0.5, 10.5, '#fff', 'center', '800');
      iconX += 20;
    };
    if (u.poison > 0) badge('☠', '#3d7a2e');
    if (u.cursed > 0) badge('✦', '#7d3c98');
    if (u.stunned) badge('★', '#b8860b');
    if (u.shield > 0) badge('⛨', '#2f6fd0');
    if (hunted.has(u.id)) {
      ctx.fillStyle = '#d63c30';
      ctx.beginPath(); ctx.arc(cx + 26, cy - 34, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 26, cy - 34, 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(cx + 26, cy - 34, 1.8, 0, Math.PI * 2); ctx.fill();
      if (hunted.get(u.id) > 1) text(ctx, '×' + hunted.get(u.id), cx + 40, cy - 34, 12, '#ffb3a3', 'left', '800');
    }
  }

  // planted charges
  for (const charge of state.charges) {
    const { cx, cy } = tileCenter(charge.x, charge.y);
    ctx.strokeStyle = '#ff8c1a'; ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#2e3440';
    ctx.beginPath(); ctx.arc(cx, cy + 8, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(cx + 7, cy - 6, 3.4, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'CHARGE', cx, cy - 24, 10.5, '#ffcf8a', 'center', '800');
  }
  // blast rings and floating numbers
  for (const blast of state.blasts) {
    const { cx, cy } = tileCenter(blast.x, blast.y);
    ctx.strokeStyle = 'rgba(255,150,40,' + Math.max(0, blast.life) + ')';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(cx, cy, 18 + (1 - blast.life) * 52, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,200,80,' + Math.max(0, blast.life * 0.5) + ')';
    ctx.beginPath(); ctx.arc(cx, cy, 14 + (1 - blast.life) * 40, 0, Math.PI * 2); ctx.fill();
  }
  for (const f of state.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,14,10,.85)';
    const { cx, cy } = tileCenter(f.x, f.y);
    ctx.strokeText(f.text, cx, cy - 34 - (1 - f.life) * 34);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, cy - 34 - (1 - f.life) * 34);
    ctx.restore();
  }

  drawPanel(ctx, state);

  if (state.over) {
    ctx.fillStyle = 'rgba(10,18,26,.55)';
    ctx.fillRect(OX - 6, OY - 6, COLS * TILE + 12, ROWS * TILE + 12);
    const won = state.over === 'victory';
    ctx.fillStyle = won ? '#1d4630' : '#4a2320';
    roundRect(ctx, 190, 250, 500, 210, 16); ctx.fill();
    ctx.strokeStyle = won ? '#57d977' : '#ff8a7a'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, won ? '★ VICTORY ★' : 'DEFEAT', 440, 305, 52, won ? '#8fe3a8' : '#ffb3a3', 'center', '800');
    text(ctx, state.overText, 440, 355, 17.5, '#eef4fa', 'center', '600');
    text(ctx, 'Press R to play again · Mission 2 waits in the panel', 440, 398, 14.5, '#cfe0ef', 'center');
  }
}

function drawPanel(ctx, state) {
  const x = PANEL_X, w = PANEL_W;
  const unit = state.selected || state.active;
  // selected unit card
  ctx.fillStyle = '#1d2c3d';
  roundRect(ctx, x, 96, w, 150, 12); ctx.fill();
  ctx.strokeStyle = '#35506e'; ctx.lineWidth = 1.6; ctx.stroke();
  if (unit) {
    ctx.fillStyle = unit.side === 'hero' ? '#274b73' : '#5c2e2a';
    roundRect(ctx, x + 12, 108, 74, 92, 10); ctx.fill();
    drawFigure(ctx, unit, x + 49, 158, 1.15);
    text(ctx, unit.name.toUpperCase(), x + 98, 122, 20, '#ffd968', 'left', '800');
    text(ctx, (unit.side === 'hero' ? 'Hero' : 'Raider') + ' · ♥ ' + unit.hp + '/' + unit.maxHp +
      (unit.shield ? ' · ⛨ ' + unit.shield : ''), x + 98, 146, 14.5, '#eef4fa', 'left', '700');
    text(ctx, 'Move ' + unit.move + '   Range ' + unit.range + '   Damage ' + unit.dmg, x + 98, 168, 14, '#cfe0ef');
    wrapText(ctx, unit.role, x + 98, 190, w - 112, 13.5, '#9fb6c9', 17);
    if (unit.ability) {
      wrapText(ctx, '⚡ ' + unit.ability + ': ' + unit.abilityText, x + 14, 222, w - 28, 13, '#ffcf8a', 16);
    } else if (unit.intent) {
      const prey = state.units.find((u) => u.id === unit.intent.targetId);
      text(ctx, '◎ Intent: hunts the ' + (prey ? prey.name : 'heroes'), x + 14, 226, 13.5, '#ffb3a3', 'left', '700');
    }
  }

  // preview / hint card
  ctx.fillStyle = state.preview ? '#4a2c1c' : '#1d2c3d';
  roundRect(ctx, x, 256, w, 118, 12); ctx.fill();
  ctx.strokeStyle = state.preview ? '#ff8c1a' : '#35506e'; ctx.lineWidth = state.preview ? 2.4 : 1.6; ctx.stroke();
  if (state.preview) {
    const p = state.preview;
    text(ctx, 'ATTACK PREVIEW', x + 14, 276, 13, '#ffb347', 'left', '800');
    text(ctx, p.attacker.name + ' → ' + p.target.name, x + 14, 300, 19, '#fff', 'left', '800');
    text(ctx, p.dmg + ' DMG', x + w - 150, 300, 24, '#ff8a7a', 'left', '800');
    text(ctx, p.hit + '% HIT', x + w - 150, 330, 20, '#8fe3a8', 'left', '800');
    let ly = 324;
    for (const reason of p.reasons.slice(0, 3)) {
      text(ctx, '• ' + reason, x + 14, ly, 13.5, '#ffd9b3');
      ly += 18;
    }
    if (!p.reasons.length) text(ctx, '• Clean shot, no modifiers', x + 14, ly, 13.5, '#ffd9b3');
    text(ctx, '▶ CLICK TO FIRE', x + w - 150, 356, 13.5, '#ffcf8a', 'left', '800');
  } else {
    text(ctx, state.hintTitle || 'YOUR MOVE', x + 14, 276, 13, '#7ec8ff', 'left', '800');
    wrapText(ctx, state.hint || '', x + 14, 302, w - 28, 14.5, '#eef4fa', 20);
  }

  // terrain legend strip
  text(ctx, '🌲 cover −25%  ▲ hill +range  🌊 river  🧱 wall blocks shots  🔥 lava', x + 2, 392, 12, '#9fb6c9');

  // battle log
  ctx.fillStyle = '#141f2b';
  roundRect(ctx, x, 406, w, 140, 12); ctx.fill();
  ctx.strokeStyle = '#2c4258'; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, 'BATTLE LOG', x + 14, 422, 12, '#9fb6c9', 'left', '800');
  let ly = 444;
  for (const entry of state.log.slice(-5)) {
    const color = entry.kind === 'good' ? '#8fe3a8' : entry.kind === 'bad' ? '#ffb3a3' : '#dbe7f2';
    ly = wrapText(ctx, entry.text, x + 14, ly, w - 28, 13.5, color, 17) + 2;
    if (ly > 536) break;
  }

  // buttons
  for (const b of panelButtons(state)) {
    const disabled = (b.id === 'ability' && (!state.active || state.active.side !== 'hero' || state.active.hasActed)) ||
      (b.id === 'end' && (!state.active || state.active.side !== 'hero')) || state.over;
    ctx.fillStyle = disabled ? '#2a3644' : b.id === 'end' ? '#b8860b' : '#2c4a68';
    roundRect(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = disabled ? '#3a4756' : '#7ec8ff'; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 14.5, disabled ? '#7d8ea0' : '#fff', 'center', '700');
  }
  text(ctx, 'Blue = move · red = attack range · A ability · Space end · M sound ' + (state.soundOn ? 'on' : 'off'),
    x + 2, 706, 12, '#7d8ea0');
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = '600 ' + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const words = String(str).split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = word; cy += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy + lineH;
}
