// Willowmere — interface painting: title, HUD, minimap, full map,
// dialogue, crafting, help and end screens. Input lives in main.js;
// this file only reads state and draws.

import { WORLD, PLACES, BEACONS, RECIPES, ITEM_NAMES } from './config.js';
import { biomeAt } from './world.js';

const SERIF = 'Georgia, "Times New Roman", serif';

function panel(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius || 14);
  ctx.fillStyle = 'rgba(18,28,32,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(233,196,106,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = `${weight || 600} ${size}px ${SERIF}`;
  ctx.textAlign = align || 'left';
  ctx.fillStyle = color || '#fdf6e3';
  ctx.fillText(str, x, y);
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(10,16,18,0.72)';
  ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * Math.min(1, frac)), h, 5); ctx.fill();
  }
  if (label) text(ctx, label, x + w / 2, y + h - 3, 11, '#ffffff', 'center', 700);
}

export function drawHud(ctx, s) {
  const p = s.player;
  // Vitals, top-left.
  panel(ctx, 16, 16, 264, 96, 14);
  text(ctx, `Lv ${p.level}  Wanderer of Willowmere`, 32, 40, 15, '#ffe9b8');
  bar(ctx, 32, 50, 232, 15, p.hp / p.maxHp, '#e63946', `${Math.ceil(p.hp)} / ${p.maxHp}`);
  bar(ctx, 32, 72, 160, 10, p.stamina / 100, p.exhausted ? '#e76f51' : '#7fb069');
  bar(ctx, 32, 88, 160, 8, p.xp / p.xpNext, '#7fd4ff');
  text(ctx, `Gold ${p.inv.gold}   Shards ${p.inv.shard}/12`, 202, 82, 13, '#ffd166', 'left');

  // Clock, weather and biome, top-center.
  const hours = Math.floor(s.dayT * 24);
  const mins = Math.floor((s.dayT * 24 - hours) * 60);
  const clock = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const biomeName = {
    grass: 'Willowmere Vale', meadow: 'Larkspur Meadow', forest: 'Emberwood Forest',
    frost: 'Frostpeak', desert: 'Sunspire Dunes', marsh: 'Mistmarsh',
    water: 'Mirror Lake', shore: 'Mirror Lake Shore', village: 'Willowmere Village',
    ruins: 'The Sunken Ruins',
  }[biomeAt(p.x, p.y)] || 'Willowmere Vale';
  if (s.view.w >= 1040) {
    panel(ctx, s.view.w / 2 - 150, 16, 300, 52, 14);
    text(ctx, biomeName, s.view.w / 2, 38, 16, '#ffe9b8', 'center');
    const weatherLabel = s.weather === 'rain' ? 'Rain' : s.weather === 'snow' ? 'Snowfall' : 'Clear skies';
    text(ctx, `${clock}  ·  ${weatherLabel}${s.night > 0.5 ? '  ·  Night' : ''}`, s.view.w / 2, 58, 13, '#cfe3ea', 'center');
  }

  // Quest tracker, right under the minimap.
  drawMinimap(ctx, s);
  const lines = s.trackerLines();
  if (lines.length) {
    const w = Math.min(292, s.view.w - 32);
    const x = s.view.w - w - 16;
    const y = 196;
    panel(ctx, x, y, w, 30 + lines.length * 21, 14);
    text(ctx, 'Quests', x + 16, y + 24, 14, '#ffd166');
    lines.forEach((line, i) => {
      text(ctx, line, x + 16, y + 48 + i * 21, 13.5, line.startsWith('✓') ? '#a7d7a0' : '#fdf6e3');
    });
  }

  // Inventory strip, bottom-left.
  const items = ['wood', 'stone', 'herb', 'berry', 'crystal', 'potion'];
  panel(ctx, 16, s.view.h - 64, items.length * 74 + 16, 48, 12);
  items.forEach((item, i) => {
    const x = 30 + i * 74;
    text(ctx, ITEM_NAMES[item].split(' ').pop(), x, s.view.h - 40, 11.5, '#cfe3ea');
    text(ctx, String(p.inv[item] || 0), x, s.view.h - 22, 16, '#ffffff', 'left', 700);
  });

  // Controls hint, bottom-right (fades after the first minutes).
  if (s.playTime < 150) {
    ctx.globalAlpha = Math.max(0.35, 1 - s.playTime / 150);
    text(ctx, 'WASD move · E interact · F/click attack · Shift sprint · M map · C craft · H help',
      s.view.w - 16, s.view.h - 18, 13, '#fdf6e3', 'right');
    ctx.globalAlpha = 1;
  }

  // Interact prompt.
  if (s.prompt) {
    const label = `[E] ${s.prompt}`;
    ctx.font = `700 16px ${SERIF}`;
    const w = ctx.measureText(label).width + 36;
    panel(ctx, s.view.w / 2 - w / 2, s.view.h - 118, w, 38, 19);
    text(ctx, label, s.view.w / 2, s.view.h - 94, 16, '#ffe9b8', 'center', 700);
  }

  // Toast messages.
  if (s.toast && s.toastT > 0) {
    ctx.globalAlpha = Math.min(1, s.toastT);
    ctx.font = `600 17px ${SERIF}`;
    const w = ctx.measureText(s.toast).width + 44;
    panel(ctx, s.view.w / 2 - w / 2, 84, w, 42, 21);
    text(ctx, s.toast, s.view.w / 2, 111, 17, '#fdf6e3', 'center');
    ctx.globalAlpha = 1;
  }

  // Boss bar.
  const guardian = s.world.enemies.find((e) => e.kind === 'guardian');
  const guardianNear = guardian
    && Math.hypot(guardian.x - s.player.x, guardian.y - s.player.y) < 720;
  if (s.guardianAwake && guardian && !guardian.dead && guardianNear) {
    const w = Math.min(560, s.view.w - 120);
    text(ctx, 'Guardian of Frostpeak', s.view.w / 2, s.view.h - 86, 16, '#dff4f7', 'center', 700);
    bar(ctx, s.view.w / 2 - w / 2, s.view.h - 76, w, 14, guardian.hp / guardian.maxHp, '#7fd4ff');
  }

  drawObjectiveMarker(ctx, s);
  if (p.hp > 0 && p.hp < p.maxHp * 0.3) {
    const pulse = 0.16 + Math.abs(Math.sin(s.time * 3.4)) * 0.14;
    const grad = ctx.createRadialGradient(
      s.view.w / 2, s.view.h / 2, Math.min(s.view.w, s.view.h) * 0.34,
      s.view.w / 2, s.view.h / 2, Math.max(s.view.w, s.view.h) * 0.72,
    );
    grad.addColorStop(0, 'rgba(190,30,40,0)');
    grad.addColorStop(1, `rgba(190,30,40,${pulse.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s.view.w, s.view.h);
  }
  if (s.touch.active) drawTouch(ctx, s);
}

// A gold diamond pinned to the screen edge, pointing at the next thing
// that matters: a quest ready to turn in, else the nearest dark beacon,
// else the Guardian. Hidden while the target is on screen.
function drawObjectiveMarker(ctx, s) {
  if (s.mode !== 'play') return;
  let target = null;
  const ready = s.world.people.find((person) => s.questStateFor(person) === 'ready');
  if (ready) target = { x: ready.x, y: ready.y, label: ready.name.split(' ')[0], color: '#a7d7a0' };
  else if (s.guardianAwake && !s.guardianDead) {
    const g = s.world.enemies.find((e) => e.kind === 'guardian');
    if (g) target = { x: g.x, y: g.y, label: 'Guardian', color: '#7fd4ff' };
  } else {
    const dark = BEACONS.filter((b) => !s.beaconsLit[b.id])
      .sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y)
        - Math.hypot(b.x - s.player.x, b.y - s.player.y))[0];
    if (dark) target = { x: dark.x, y: dark.y, label: dark.name, color: '#ffd166' };
  }
  if (!target) return;
  const sx = target.x - s.cam.x;
  const sy = target.y - s.cam.y;
  const margin = 54;
  if (sx > margin && sx < s.view.w - margin && sy > margin && sy < s.view.h - margin) return;
  const cx = s.view.w / 2;
  const cy = s.view.h / 2;
  const angle = Math.atan2(sy - cy, sx - cx);
  const mx = Math.max(margin, Math.min(s.view.w - margin, cx + Math.cos(angle) * (s.view.w / 2 - margin)));
  const my = Math.max(120, Math.min(s.view.h - 96, cy + Math.sin(angle) * (s.view.h / 2 - 96)));
  const distM = Math.round(Math.hypot(target.x - s.player.x, target.y - s.player.y) / 12);
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(angle);
  ctx.fillStyle = target.color;
  ctx.beginPath();
  ctx.moveTo(15, 0); ctx.lineTo(0, -9); ctx.lineTo(-7, 0); ctx.lineTo(0, 9);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  const label = `${target.label} · ${distM}m`;
  ctx.font = `700 12.5px ${SERIF}`;
  const w = ctx.measureText(label).width + 20;
  const lx = Math.max(8, Math.min(s.view.w - w - 8, mx - w / 2));
  panel(ctx, lx, my + 14, w, 24, 12);
  text(ctx, label, lx + w / 2, my + 30, 12.5, '#fdf6e3', 'center', 700);
}

function drawMinimap(ctx, s) {
  const size = 164;
  const x = s.view.w - size - 16;
  const y = 16;
  panel(ctx, x - 6, y - 6, size + 12, size + 12, 14);
  // Terrain blobs per place, cheap and readable.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 10);
  ctx.clip();
  ctx.fillStyle = '#6f9e52';
  ctx.fillRect(x, y, size, size);
  const blob = (wx, wy, r, color) => {
    ctx.beginPath();
    ctx.arc(x + (wx / WORLD.w) * size, y + (wy / WORLD.h) * size, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  blob(1800, 300, 34, '#e8f0f2');
  blob(620, 1050, 30, '#466f3e');
  blob(2780, 1180, 20, '#3d7ea6');
  blob(2980, 2150, 28, '#e3c07f');
  blob(560, 2180, 26, '#547254');
  blob(2450, 620, 19, '#8d9486');
  blob(1800, 1650, 18, '#a8bf74');
  for (const b of BEACONS) {
    blob(b.x, b.y, 5, s.beaconsLit[b.id] ? '#ffd166' : '#5a5a5a');
  }
  for (const sh of s.world.shrines) {
    if (sh.lit) blob(sh.x, sh.y, 3.4, '#7fd4ff');
  }
  for (const person of s.world.people) {
    const qs = s.questStateFor(person);
    if (qs) blob(person.x, person.y, 4, qs === 'ready' ? '#a7d7a0' : '#ffd166');
  }
  if (s.guardianAwake && !s.guardianDead) blob(1800, 300, 6, '#e63946');
  // Player arrow.
  const px = x + (s.player.x / WORLD.w) * size;
  const py = y + (s.player.y / WORLD.h) * size;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(s.player.faceY, s.player.faceX));
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1d6f77';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(8, 0); ctx.lineTo(-5, -5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 5);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N', x + size / 2, y + 14, 12, '#ffffff', 'center', 700);
}

export function drawMap(ctx, s) {
  const { w, h } = s.view;
  ctx.fillStyle = 'rgba(10,18,22,0.82)';
  ctx.fillRect(0, 0, w, h);
  const mw = Math.min(w - 80, (h - 150) * (WORLD.w / WORLD.h));
  const mh = mw * (WORLD.h / WORLD.w);
  const x = (w - mw) / 2;
  const y = (h - mh) / 2 + 18;
  text(ctx, 'The Vale of Willowmere', w / 2, y - 26, 26, '#ffe9b8', 'center', 700);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, mw, mh, 16);
  ctx.clip();
  ctx.fillStyle = '#6f9e52';
  ctx.fillRect(x, y, mw, mh);
  const blob = (wx, wy, r, color) => {
    ctx.beginPath();
    ctx.arc(x + (wx / WORLD.w) * mw, y + (wy / WORLD.h) * mh, r * (mw / 900), 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  blob(1800, 300, 250, '#e8f0f2');
  blob(620, 1050, 230, '#466f3e');
  blob(2780, 1180, 170, '#3d7ea6');
  blob(2980, 2150, 230, '#e3c07f');
  blob(560, 2180, 210, '#547254');
  blob(2450, 620, 170, '#8d9486');
  blob(1250, 700, 190, '#93bd63');
  blob(1800, 1650, 180, '#a8bf74');
  ctx.restore();
  ctx.strokeStyle = 'rgba(233,196,106,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, mw, mh, 16); ctx.stroke();
  for (const place of PLACES) {
    const px = x + (place.x / WORLD.w) * mw;
    const py = y + (place.y / WORLD.h) * mh;
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fdf6e3'; ctx.fill();
    ctx.strokeStyle = '#5a4632'; ctx.stroke();
    text(ctx, place.name, px, py - 12, 14, '#ffffff', 'center', 700);
  }
  for (const b of BEACONS) {
    const px = x + (b.x / WORLD.w) * mw;
    const py = y + (b.y / WORLD.h) * mh;
    ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fillStyle = s.beaconsLit[b.id] ? '#ffd166' : '#44484d'; ctx.fill();
    ctx.strokeStyle = '#ffe9b8'; ctx.stroke();
    text(ctx, b.name + (s.beaconsLit[b.id] ? ' ✓' : ''), px, py + 24, 13, '#ffe9b8', 'center');
  }
  for (const sh of s.world.shrines) {
    if (!sh.lit) continue;
    const px = x + (sh.x / WORLD.w) * mw;
    const py = y + (sh.y / WORLD.h) * mh;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#7fd4ff';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
  for (const person of s.world.people) {
    const qs = s.questStateFor(person);
    if (!qs) continue;
    const qx = x + (person.x / WORLD.w) * mw;
    const qy = y + (person.y / WORLD.h) * mh;
    text(ctx, qs === 'ready' ? '?' : '!', qx, qy + 6, 20, qs === 'ready' ? '#a7d7a0' : '#ffd166', 'center', 700);
  }
  const px = x + (s.player.x / WORLD.w) * mw;
  const py = y + (s.player.y / WORLD.h) * mh;
  ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#e63946'; ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'You', px, py - 16, 14, '#ffffff', 'center', 700);
  text(ctx, 'M or Esc to close · lit shrines (blue diamonds) are fast-travel points — press T near one',
    w / 2, y + mh + 34, 14, '#cfe3ea', 'center');
}

export function drawDialogue(ctx, s) {
  if (!s.dialogue) return;
  const w = Math.min(680, s.view.w - 40);
  const x = (s.view.w - w) / 2;
  const y = s.view.h - 196;
  panel(ctx, x, y, w, 128, 16);
  text(ctx, s.dialogue.name, x + 24, y + 36, 18, '#ffd166', 'left', 700);
  wrapText(ctx, s.dialogue.text, x + 24, y + 66, w - 48, 24, 16.5, '#fdf6e3');
  text(ctx, s.dialogue.hint || 'E / Space to continue', x + w - 24, y + 112, 13, '#cfe3ea', 'right');
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, color) {
  ctx.font = `600 ${size}px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

export function drawCraft(ctx, s) {
  const { w, h } = s.view;
  ctx.fillStyle = 'rgba(10,18,22,0.72)';
  ctx.fillRect(0, 0, w, h);
  const pw = Math.min(620, w - 40);
  const ph = 120 + RECIPES.length * 74;
  const x = (w - pw) / 2;
  const y = (h - ph) / 2;
  panel(ctx, x, y, pw, ph, 18);
  text(ctx, 'Crafting', x + 28, y + 44, 26, '#ffe9b8', 'left', 700);
  text(ctx, 'Number keys or click to craft · C / Esc to close', x + pw - 28, y + 44, 13, '#cfe3ea', 'right');
  RECIPES.forEach((recipe, i) => {
    const ry = y + 70 + i * 74;
    const affordable = s.canAfford(recipe);
    ctx.beginPath();
    ctx.roundRect(x + 20, ry, pw - 40, 62, 12);
    ctx.fillStyle = affordable ? 'rgba(127,176,105,0.2)' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = affordable ? 'rgba(167,215,160,0.7)' : 'rgba(255,255,255,0.18)';
    ctx.stroke();
    text(ctx, `${i + 1}. ${recipe.name}`, x + 38, ry + 26, 17, affordable ? '#ffffff' : '#9db3ba', 'left', 700);
    const cost = Object.entries(recipe.cost)
      .map(([item, n]) => `${ITEM_NAMES[item]} ${s.player.inv[item] || 0}/${n}`)
      .join('   ');
    text(ctx, cost, x + pw - 38, ry + 26, 14, affordable ? '#ffd166' : '#c98a8a', 'right');
    text(ctx, recipe.desc, x + 38, ry + 48, 13.5, '#cfe3ea');
  });
  s.craftRects = RECIPES.map((recipe, i) => ({
    recipe, x: x + 20, y: y + 70 + i * 74, w: pw - 40, h: 62,
  }));
}

export function drawHelp(ctx, s) {
  const { w, h } = s.view;
  ctx.fillStyle = 'rgba(10,18,22,0.78)';
  ctx.fillRect(0, 0, w, h);
  const pw = Math.min(660, w - 40);
  const ph = Math.min(560, h - 60);
  const x = (w - pw) / 2;
  const y = (h - ph) / 2;
  panel(ctx, x, y, pw, ph, 18);
  text(ctx, 'How to wander', x + 30, y + 48, 27, '#ffe9b8', 'left', 700);
  const rows = [
    ['Move', 'WASD / arrow keys / left touch stick'],
    ['Sprint', 'Hold Shift (drains stamina)'],
    ['Interact / gather / talk', 'E'],
    ['Attack', 'F, Space, or click toward a foe'],
    ['Eat a Sunberry', 'Q  (+18 health)'],
    ['Drink a Berry Tonic', 'R  (+45 health)'],
    ['Map', 'M'],
    ['Craft', 'C, then 1–4'],
    ['Fast travel', 'T (or E) while standing at a lit shrine'],
    ['Buy a Berry Tonic', 'B near Mira or Bram — 25 gold'],
    ['Pause / mute', 'P or Esc / N'],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, x + 30, y + 92 + i * 30, 15.5, '#ffd166', 'left', 700);
    text(ctx, v, x + 250, y + 92 + i * 30, 15.5, '#fdf6e3');
  });
  wrapText(ctx,
    'The vale is yours: light the three beacons (each wants an Ember Crystal), '
    + 'then face the Guardian at Frostpeak Shrine. Help the villagers, gather, craft, '
    + 'hunt the twelve Star Shards, and mind the wolves after dark. '
    + 'The gold marker at the screen edge points to your next beacon; '
    + 'the village itself is sanctuary — foes will not follow you in. '
    + 'Your journey saves itself as you play.',
    x + 30, y + 92 + rows.length * 30 + 16, pw - 60, 23, 15, '#cfe3ea');
  text(ctx, 'H / Esc to close', x + pw - 30, y + ph - 22, 13, '#cfe3ea', 'right');
}

export function drawTitle(ctx, s) {
  const { w, h } = s.view;
  // Dawn gradient over the live vale behind.
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(24,36,64,0.55)');
  grad.addColorStop(0.55, 'rgba(24,36,64,0.18)');
  grad.addColorStop(1, 'rgba(12,20,24,0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h * 0.34;
  text(ctx, 'W I L L O W M E R E', cx, cy, Math.min(64, w / 11), '#fff6dd', 'center', 700);
  text(ctx, 'an open-world vale of beacons, beasts and berry bushes', cx, cy + 38, 17, '#ffe9b8', 'center');
  const options = s.titleOptions();
  options.forEach((opt, i) => {
    const oy = cy + 96 + i * 56;
    const selected = s.titleIndex === i;
    if (selected) {
      ctx.beginPath();
      ctx.roundRect(cx - 170, oy - 32, 340, 46, 23);
      ctx.fillStyle = 'rgba(233,196,106,0.92)';
      ctx.fill();
    }
    text(ctx, opt, cx, oy, 21, selected ? '#243018' : '#fdf6e3', 'center', 700);
  });
  text(ctx, 'WASD / arrows + Enter, or click · sound starts on first key or click',
    cx, h - 42, 14, 'rgba(253,246,227,0.85)', 'center');
  text(ctx, 'Six biomes · a living village · quests, crafting and combat · day, night and weather',
    cx, h - 68, 14, 'rgba(253,246,227,0.7)', 'center');
}

export function drawEnd(ctx, s) {
  const { w, h } = s.view;
  ctx.fillStyle = s.mode === 'win' ? 'rgba(20,34,40,0.66)' : 'rgba(40,14,18,0.72)';
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h * 0.36;
  if (s.mode === 'win') {
    text(ctx, 'The Vale Breathes Again', cx, cy, Math.min(48, w / 13), '#fff6dd', 'center', 700);
    wrapText(ctx,
      'Three beacons burn, the Guardian sleeps in ice, and Willowmere '
      + 'wakes to a morning that belongs to everyone. The vale is still '
      + 'yours to wander — shards, quests and quiet corners remain.',
      cx - 300, cy + 44, 600, 25, 16.5, '#fdf6e3');
  } else {
    text(ctx, 'The Vale Carries You Home', cx, cy, Math.min(46, w / 13), '#ffe3e3', 'center', 700);
    wrapText(ctx,
      'You wake in Willowmere Village with your pack intact and your '
      + 'pride only slightly bruised. The beacons still wait.',
      cx - 300, cy + 44, 600, 25, 16.5, '#fdf6e3');
  }
  const mins = Math.floor(s.playTime / 60);
  const secs = Math.floor(s.playTime % 60);
  const stats = [
    `Time wandered ${mins}m ${String(secs).padStart(2, '0')}s`,
    `Level ${s.player.level}`,
    `Beacons lit ${Object.values(s.beaconsLit).filter(Boolean).length}/3`,
    `Star Shards ${s.player.inv.shard}/12`,
    `Foes defeated ${s.stats.kills}`,
    `Quests done ${s.stats.questsDone}/3`,
  ];
  stats.forEach((line, i) => {
    text(ctx, line, cx - 260 + (i % 3) * 200, cy + 150 + Math.floor(i / 3) * 32, 15.5, '#ffe9b8', 'left');
  });
  text(ctx, s.mode === 'win' ? 'Enter — keep wandering' : 'Enter — wake in the village',
    cx, cy + 240, 19, '#ffffff', 'center', 700);
}

function drawTouch(ctx, s) {
  const t = s.touch;
  // Left stick.
  ctx.beginPath();
  ctx.arc(t.stickX, t.stickY, 52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,28,32,0.4)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(253,246,227,0.5)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(t.stickX + t.dx * 30, t.stickY + t.dy * 30, 24, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(253,246,227,0.75)';
  ctx.fill();
  // Action buttons.
  for (const [label, bx, by] of [
    ['ATK', s.view.w - 74, s.view.h - 150],
    ['E', s.view.w - 150, s.view.h - 96],
    ['MAP', s.view.w - 74, s.view.h - 226],
    ['CRAFT', s.view.w - 150, s.view.h - 172],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, 34, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(18,28,32,0.5)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(253,246,227,0.55)';
    ctx.stroke();
    text(ctx, label, bx, by + 6, 15, '#fdf6e3', 'center', 700);
  }
}
