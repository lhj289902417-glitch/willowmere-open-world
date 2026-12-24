// Willowmere — all painting. Canvas 2D, painter's algorithm: ground,
// roads, water sparkle, then everything standing sorted by y so the
// player walks behind tree canopies and in front of trunks correctly.

import { WORLD, TILE, PLACES, BEACONS, HOUSES, ENEMIES } from './config.js';
import { biomeAt, BIOME_COLORS, ROADS, hash2, dist } from './world.js';

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function shadow(ctx, x, y, r) {
  ellipse(ctx, x, y + r * 0.72, r * 0.95, r * 0.34, 'rgba(20,30,20,0.28)');
}

function drawGround(ctx, s) {
  const x0 = Math.max(0, Math.floor(s.cam.x / TILE) * TILE);
  const y0 = Math.max(0, Math.floor(s.cam.y / TILE) * TILE);
  const x1 = Math.min(WORLD.w, s.cam.x + s.view.w + TILE);
  const y1 = Math.min(WORLD.h, s.cam.y + s.view.h + TILE);
  for (let y = y0; y < y1; y += TILE) {
    for (let x = x0; x < x1; x += TILE) {
      const biome = biomeAt(x + TILE / 2, y + TILE / 2);
      const colors = BIOME_COLORS[biome];
      const pick = Math.floor(hash2(x / TILE, y / TILE) * colors.length);
      ctx.fillStyle = colors[pick];
      ctx.fillRect(x - s.cam.x, y - s.cam.y, TILE + 1, TILE + 1);
      // Sparse detail: grass tufts, pebbles, snow sparkle, dune ripples.
      const h = hash2(x / TILE + 91, y / TILE + 57);
      const sx = x - s.cam.x + 12 + h * 36;
      const sy = y - s.cam.y + 14 + hash2(x / TILE + 7, y / TILE + 33) * 34;
      if (biome === 'grass' || biome === 'meadow' || biome === 'village') {
        ctx.strokeStyle = 'rgba(46,90,40,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy); ctx.lineTo(sx - 3, sy - 8);
        ctx.moveTo(sx + 4, sy); ctx.lineTo(sx + 5, sy - 9);
        ctx.stroke();
        if (h > 0.82) circle(ctx, sx + 14, sy - 4, 2.6, biome === 'meadow' ? '#f6d8e8' : '#fdf3b8');
      } else if (biome === 'water') {
        const shimmer = Math.sin(s.time * 1.6 + x * 0.05 + y * 0.03);
        if (shimmer > 0.35) {
          ctx.strokeStyle = 'rgba(220,242,255,0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx - 10, sy);
          ctx.quadraticCurveTo(sx, sy - 4, sx + 12, sy);
          ctx.stroke();
        }
      } else if (biome === 'desert') {
        ctx.strokeStyle = 'rgba(180,140,80,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - 14, sy);
        ctx.quadraticCurveTo(sx, sy - 6, sx + 16, sy);
        ctx.stroke();
      } else if (biome === 'frost' && h > 0.7) {
        circle(ctx, sx, sy, 2, 'rgba(255,255,255,0.9)');
      } else if (biome === 'marsh' && h > 0.55) {
        ellipse(ctx, sx, sy, 13, 5, 'rgba(70,110,105,0.5)');
      } else if (biome === 'ruins' && h > 0.6) {
        ctx.fillStyle = 'rgba(90,95,88,0.55)';
        ctx.fillRect(sx - 7, sy - 4, 14, 8);
      }
    }
  }
  // Roads as soft dirt ribbons.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const road of ROADS) {
    for (const [width, color] of [[34, 'rgba(196,164,116,0.55)'], [22, 'rgba(214,182,130,0.75)']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      road.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x - s.cam.x, y - s.cam.y);
        else ctx.lineTo(x - s.cam.x, y - s.cam.y);
      });
      ctx.stroke();
    }
  }
  // Village plaza and well.
  ellipse(ctx, 1800 - s.cam.x, 1650 - s.cam.y, 150, 105, 'rgba(222,196,148,0.8)');
  ellipse(ctx, 1800 - s.cam.x, 1650 - s.cam.y, 118, 80, 'rgba(232,208,164,0.85)');
}

function drawHouse(ctx, s, h) {
  const x = h.x - s.cam.x;
  const y = h.y - s.cam.y;
  ellipse(ctx, x + h.w / 2, y + h.h + 8, h.w * 0.58, 16, 'rgba(20,30,20,0.25)');
  ctx.fillStyle = h.wall;
  ctx.fillRect(x, y + 34, h.w, h.h - 34);
  ctx.fillStyle = 'rgba(120,90,60,0.35)';
  ctx.fillRect(x, y + h.h - 12, h.w, 12);
  // Roof: a trapezoid with a ridge and shingle lines.
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 42);
  ctx.lineTo(x + h.w * 0.22, y - 6);
  ctx.lineTo(x + h.w * 0.78, y - 6);
  ctx.lineTo(x + h.w + 14, y + 42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 14 + i * 10, y + 42 - i * 12);
    ctx.lineTo(x + h.w + 14 - i * 10, y + 42 - i * 12);
    ctx.stroke();
  }
  // Door, windows (lit at night), chimney smoke.
  ctx.fillStyle = '#6d4c2f';
  ctx.fillRect(x + h.w / 2 - 13, y + h.h - 46, 26, 46);
  circle(ctx, x + h.w / 2 + 7, y + h.h - 24, 2.5, '#e9c46a');
  const lit = s.night > 0.35;
  for (const wx of [x + 20, x + h.w - 42]) {
    ctx.fillStyle = lit ? '#ffd98a' : '#9fc6d8';
    ctx.fillRect(wx, y + 56, 22, 22);
    ctx.strokeStyle = '#6d4c2f';
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, y + 56, 22, 22);
    ctx.beginPath();
    ctx.moveTo(wx + 11, y + 56); ctx.lineTo(wx + 11, y + 78);
    ctx.stroke();
  }
  const smokeT = (s.time * 0.35 + h.x * 0.01) % 1;
  circle(ctx, x + h.w - 30 + smokeT * 16, y - 16 - smokeT * 34, 6 + smokeT * 9, `rgba(240,240,240,${0.35 * (1 - smokeT)})`);
  ctx.fillStyle = '#8a8d8f';
  ctx.fillRect(x + h.w - 38, y - 18, 16, 26);
}

function drawNode(ctx, s, n) {
  const x = n.x - s.cam.x;
  const y = n.y - s.cam.y;
  if (x < -90 || y < -110 || x > s.view.w + 90 || y > s.view.h + 90) return;
  const sway = Math.sin(s.time * 1.3 + n.sway) * 2;
  if (n.hp <= 0) {
    // Stump / rubble while regrowing.
    if (n.kind === 'tree' || n.kind === 'pine') ellipse(ctx, x, y, 12, 6, '#8a6a45');
    else if (n.kind === 'rock' || n.kind === 'crystal') ellipse(ctx, x, y, 13, 6, 'rgba(110,115,110,0.8)');
    return;
  }
  if (n.kind === 'tree') {
    shadow(ctx, x, y, 26 * n.scale);
    ctx.fillStyle = '#6d4c2f';
    ctx.fillRect(x - 5, y - 26 * n.scale, 10, 30 * n.scale);
    const greens = ['#3e6b34', '#4c7d3f', '#5c8f4a'];
    greens.forEach((g, i) => {
      circle(ctx, x + sway * (i + 1) * 0.5 + (i - 1) * 14, y - (44 + i * 13) * n.scale, (27 - i * 5) * n.scale, g);
    });
    circle(ctx, x - 12 + sway, y - 58 * n.scale, 3, '#e76f51');
    circle(ctx, x + 13 + sway, y - 48 * n.scale, 3, '#e76f51');
  } else if (n.kind === 'pine') {
    shadow(ctx, x, y, 22 * n.scale);
    ctx.fillStyle = '#5a4230';
    ctx.fillRect(x - 4, y - 20, 8, 24);
    for (let i = 0; i < 3; i++) {
      const w = (30 - i * 7) * n.scale;
      const top = y - (78 - i * 22) * n.scale;
      ctx.fillStyle = ['#2f5d50', '#37705f', '#41826e'][i];
      ctx.beginPath();
      ctx.moveTo(x + sway * 0.4, top);
      ctx.lineTo(x - w, top + 34 * n.scale);
      ctx.lineTo(x + w, top + 34 * n.scale);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(x + sway * 0.4, top);
      ctx.lineTo(x - w * 0.35, top + 13 * n.scale);
      ctx.lineTo(x + w * 0.35, top + 13 * n.scale);
      ctx.closePath();
      ctx.fill();
    }
  } else if (n.kind === 'rock') {
    shadow(ctx, x, y, 22);
    ctx.fillStyle = '#8a8d8f';
    ctx.beginPath();
    ctx.moveTo(x - 24, y + 6); ctx.lineTo(x - 14, y - 18); ctx.lineTo(x + 6, y - 26);
    ctx.lineTo(x + 24, y - 8); ctx.lineTo(x + 20, y + 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a7abae';
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 18); ctx.lineTo(x + 6, y - 26); ctx.lineTo(x + 12, y - 6); ctx.lineTo(x - 4, y - 2);
    ctx.closePath(); ctx.fill();
  } else if (n.kind === 'crystal') {
    const pulse = 0.75 + Math.sin(s.time * 2.4 + n.sway) * 0.25;
    shadow(ctx, x, y, 18);
    circle(ctx, x, y - 16, 30 * pulse, 'rgba(255,150,60,0.16)');
    for (const [dx, hgt, col] of [[-11, 30, '#e76f51'], [0, 46, '#f4a261'], [12, 34, '#e76f51']]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x + dx - 8, y + 4);
      ctx.lineTo(x + dx, y - hgt);
      ctx.lineTo(x + dx + 8, y + 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,230,190,0.8)';
      ctx.beginPath();
      ctx.moveTo(x + dx, y - hgt);
      ctx.lineTo(x + dx + 4, y - hgt * 0.45);
      ctx.lineTo(x + dx - 2, y - hgt * 0.45);
      ctx.closePath(); ctx.fill();
    }
  } else if (n.kind === 'herb') {
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = '#5c8f4a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + i * 5, y + 4);
      ctx.quadraticCurveTo(x + i * 7 + sway, y - 8, x + i * 8 + sway, y - 15);
      ctx.stroke();
      circle(ctx, x + i * 8 + sway, y - 16, 3.4, '#d9c7f2');
    }
  } else if (n.kind === 'berry') {
    shadow(ctx, x, y, 20);
    circle(ctx, x - 12, y - 12, 16, '#4c7d3f');
    circle(ctx, x + 12, y - 12, 16, '#57854d');
    circle(ctx, x, y - 22, 18, '#5c8f4a');
    for (const [dx, dy] of [[-14, -16], [2, -28], [14, -14], [-4, -10], [9, -24]]) {
      circle(ctx, x + dx, y + dy, 3.6, '#e63946');
      circle(ctx, x + dx - 1, y + dy - 1, 1.2, '#ffd6da');
    }
  } else if (n.kind === 'cactus') {
    shadow(ctx, x, y, 16);
    ctx.fillStyle = '#4e7a45';
    ctx.beginPath();
    ctx.roundRect(x - 8, y - 52, 16, 56, 8);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x - 24, y - 38, 11, 24, 6);
    ctx.roundRect(x + 13, y - 44, 11, 28, 6);
    ctx.fill();
    circle(ctx, x, y - 56, 5, '#e76f8a');
    circle(ctx, x - 4, y - 30, 3, '#d64560');
    circle(ctx, x + 5, y - 20, 3, '#d64560');
  }
}

function drawBeacon(ctx, s, b) {
  const x = b.x - s.cam.x;
  const y = b.y - s.cam.y;
  const lit = s.beaconsLit[b.id];
  shadow(ctx, x, y, 40);
  ellipse(ctx, x, y + 6, 58, 20, 'rgba(120,115,105,0.55)');
  // Stone tower with a brazier bowl.
  ctx.fillStyle = '#7d7f82';
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 8); ctx.lineTo(x - 17, y - 92); ctx.lineTo(x + 17, y - 92); ctx.lineTo(x + 26, y + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#96999c';
  ctx.beginPath();
  ctx.moveTo(x - 17, y - 92); ctx.lineTo(x + 2, y - 92); ctx.lineTo(x + 6, y + 8); ctx.lineTo(x - 12, y + 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,62,66,0.5)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 24 + i * 2, y + 8 - i * 26);
    ctx.lineTo(x + 24 - i * 2, y + 8 - i * 26);
    ctx.stroke();
  }
  ctx.fillStyle = '#4a4d52';
  ctx.beginPath();
  ctx.ellipse(x, y - 96, 30, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  if (lit) {
    const flick = Math.sin(s.time * 9 + b.x) * 4;
    circle(ctx, x, y - 112, 64, 'rgba(255,170,60,0.18)');
    const grad = ctx.createRadialGradient(x, y - 108, 4, x, y - 108, 44);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.45, b.hue);
    grad.addColorStop(1, 'rgba(231,111,81,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 96);
    ctx.quadraticCurveTo(x - 8, y - 140 - flick, x + flick * 0.6, y - 158 - flick);
    ctx.quadraticCurveTo(x + 12, y - 132, x + 20, y - 96);
    ctx.closePath(); ctx.fill();
    // Light pillar so a lit beacon reads across the vale.
    const pillar = ctx.createLinearGradient(0, y - 420, 0, y - 110);
    pillar.addColorStop(0, 'rgba(255,200,110,0)');
    pillar.addColorStop(1, 'rgba(255,200,110,0.28)');
    ctx.fillStyle = pillar;
    ctx.fillRect(x - 9, y - 420, 18, 310);
    for (let i = 0; i < 7; i++) {
      const rise = (s.time * 0.24 + hash2(i, b.x)) % 1;
      circle(ctx, x + Math.sin(rise * 9 + i * 2.4) * 14, y - 120 - rise * 130,
        2.4 * (1 - rise) + 0.8, `rgba(255,214,140,${(0.75 * (1 - rise)).toFixed(3)})`);
    }
  } else {
    ctx.fillStyle = '#3a3d42';
    ellipse(ctx, x, y - 98, 20, 6, '#3a3d42');
    const bob = Math.sin(s.time * 2 + b.x) * 3;
    ctx.fillStyle = 'rgba(255,220,150,0.95)';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', x, y - 128 + bob);
  }
  ctx.fillStyle = 'rgba(255,248,230,0.92)';
  ctx.font = '600 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(b.name + (lit ? ' — lit' : ''), x, y + 34);
}

function drawShrine(ctx, s, shrine) {
  const x = shrine.x - s.cam.x;
  const y = shrine.y - s.cam.y;
  shadow(ctx, x, y, 20);
  ctx.fillStyle = '#8d9299';
  ctx.fillRect(x - 14, y - 8, 28, 14);
  ctx.fillRect(x - 5, y - 52, 10, 46);
  const glow = shrine.lit ? 0.75 + Math.sin(s.time * 2.6) * 0.25 : 0.25;
  circle(ctx, x, y - 62, 22 * glow, 'rgba(127,212,255,0.2)');
  ctx.save();
  ctx.translate(x, y - 62);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = shrine.lit ? '#7fd4ff' : '#5a6a72';
  ctx.fillRect(-8, -8, 16, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-8, -8, 8, 8);
  ctx.restore();
}

function drawPerson(ctx, s, p) {
  const x = p.x - s.cam.x;
  const y = p.y - s.cam.y;
  const bob = p.moving ? Math.abs(Math.sin(s.time * 9 + p.x)) * 3 : Math.sin(s.time * 2 + p.x) * 1;
  shadow(ctx, x, y, 16);
  // Cloak body, head, hood trim.
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 8);
  ctx.quadraticCurveTo(x - 15, y - 20 - bob, x, y - 26 - bob);
  ctx.quadraticCurveTo(x + 15, y - 20 - bob, x + 13, y + 8);
  ctx.closePath(); ctx.fill();
  circle(ctx, x, y - 34 - bob, 11, '#f2c9a0');
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(x, y - 36 - bob, 12, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  circle(ctx, x + p.facing * 4, y - 33 - bob, 1.7, '#2b2b2b');
  // Quest marker.
  const questState = s.questStateFor(p);
  if (questState) {
    const bobY = Math.sin(s.time * 3.2) * 3;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = questState === 'ready' ? '#ffd166' : '#fff8e6';
    ctx.strokeStyle = 'rgba(60,40,10,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeText(questState === 'ready' ? '?' : '!', x, y - 56 - bob + bobY);
    ctx.fillText(questState === 'ready' ? '?' : '!', x, y - 56 - bob + bobY);
  }
  ctx.font = '600 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,250,238,0.95)';
  ctx.strokeStyle = 'rgba(30,40,30,0.65)';
  ctx.lineWidth = 3;
  ctx.strokeText(p.name, x, y + 24);
  ctx.fillText(p.name, x, y + 24);
}

function drawEnemy(ctx, s, e) {
  if (e.dead) return;
  const x = e.x - s.cam.x;
  const y = e.y - s.cam.y;
  if (x < -80 || y < -80 || x > s.view.w + 80 || y > s.view.h + 80) return;
  const base = ENEMIES[e.kind];
  const flash = e.hitFlash > 0;
  shadow(ctx, x, y, base.r);
  if (e.kind === 'slime') {
    const squash = 1 + Math.sin(s.time * 7 + e.x) * 0.14;
    ctx.fillStyle = flash ? '#ffffff' : base.color;
    ctx.beginPath();
    ctx.ellipse(x, y - 8, 22 * squash, 17 / squash, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(x + 22 * squash, y + 8);
    ctx.quadraticCurveTo(x, y + 14, x - 22 * squash, y + 8);
    ctx.closePath(); ctx.fill();
    circle(ctx, x - 7, y - 10, 3, '#173d12');
    circle(ctx, x + 7, y - 10, 3, '#173d12');
    circle(ctx, x - 10, y - 18, 4, 'rgba(255,255,255,0.55)');
  } else if (e.kind === 'wolf') {
    const dir = e.vx < -4 ? -1 : 1;
    const trot = Math.sin(s.time * 12 + e.x) * 3;
    ctx.fillStyle = flash ? '#ffffff' : base.color;
    ellipse(ctx, x, y - 14, 26, 14, flash ? '#ffffff' : base.color);
    circle(ctx, x + dir * 26, y - 22, 12, flash ? '#ffffff' : base.color);
    ctx.beginPath();
    ctx.moveTo(x + dir * 32, y - 18);
    ctx.lineTo(x + dir * 46, y - 12);
    ctx.lineTo(x + dir * 31, y - 9);
    ctx.closePath(); ctx.fill();
    for (const ex of [18, 28]) {
      ctx.beginPath();
      ctx.moveTo(x + dir * ex, y - 30);
      ctx.lineTo(x + dir * (ex + 3), y - 42);
      ctx.lineTo(x + dir * (ex + 7), y - 29);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = flash ? '#ffffff' : base.color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - dir * 24, y - 18);
    ctx.quadraticCurveTo(x - dir * 40, y - 28 + trot, x - dir * 44, y - 14 + trot);
    ctx.stroke();
    ctx.lineWidth = 5;
    for (const lx of [-16, -6, 10, 19]) {
      ctx.beginPath();
      ctx.moveTo(x + lx, y - 4);
      ctx.lineTo(x + lx + (lx % 2 ? trot : -trot), y + 10);
      ctx.stroke();
    }
    circle(ctx, x + dir * 29, y - 24, 2.4, '#ffb703');
  } else if (e.kind === 'skeleton') {
    const bob = Math.abs(Math.sin(s.time * 8 + e.x)) * 2;
    ctx.strokeStyle = flash ? '#ffffff' : base.color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y - 34 - bob); ctx.lineTo(x, y - 8); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 28 + i * 7 - bob);
      ctx.lineTo(x + 10, y - 28 + i * 7 - bob);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x, y - 8); ctx.lineTo(x - 9, y + 10);
    ctx.moveTo(x, y - 8); ctx.lineTo(x + 9, y + 10);
    ctx.moveTo(x, y - 30 - bob); ctx.lineTo(x - 16, y - 14 - bob);
    ctx.moveTo(x, y - 30 - bob); ctx.lineTo(x + 17, y - 20 - bob);
    ctx.stroke();
    circle(ctx, x, y - 44 - bob, 11, flash ? '#ffffff' : base.color);
    circle(ctx, x - 4, y - 45 - bob, 2.6, '#22252a');
    circle(ctx, x + 4, y - 45 - bob, 2.6, '#22252a');
    ctx.strokeStyle = '#b8b2a2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 17, y - 20 - bob);
    ctx.lineTo(x + 30, y - 36 - bob);
    ctx.stroke();
  } else if (e.kind === 'scorpion') {
    ctx.fillStyle = flash ? '#ffffff' : base.color;
    ellipse(ctx, x, y - 8, 24, 13, flash ? '#ffffff' : base.color);
    circle(ctx, x - 26, y - 16, 9, flash ? '#ffffff' : '#c98f2e');
    circle(ctx, x + 26, y - 16, 9, flash ? '#ffffff' : '#c98f2e');
    ctx.strokeStyle = flash ? '#ffffff' : '#b97f24';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y - 16);
    ctx.quadraticCurveTo(x + 6, y - 48, x - 8, y - 56 + Math.sin(s.time * 5 + e.x) * 4);
    ctx.stroke();
    circle(ctx, x - 8, y - 57 + Math.sin(s.time * 5 + e.x) * 4, 5, '#8a5a14');
    ctx.lineWidth = 4;
    for (const lx of [-16, -6, 6, 16]) {
      ctx.beginPath();
      ctx.moveTo(x + lx, y - 2);
      ctx.lineTo(x + lx * 1.5, y + 10);
      ctx.stroke();
    }
    circle(ctx, x - 5, y - 12, 2.4, '#3a2a08');
    circle(ctx, x + 5, y - 12, 2.4, '#3a2a08');
  } else if (e.kind === 'guardian') {
    const hover = Math.sin(s.time * 1.8) * 5;
    const awake = s.guardianAwake;
    circle(ctx, x, y - 40 + hover, 74, awake ? 'rgba(127,212,255,0.16)' : 'rgba(180,200,210,0.1)');
    ctx.fillStyle = flash ? '#ffffff' : '#7fa8b8';
    ctx.beginPath();
    ctx.moveTo(x - 34, y + 16 + hover);
    ctx.lineTo(x - 24, y - 62 + hover);
    ctx.lineTo(x + 24, y - 62 + hover);
    ctx.lineTo(x + 34, y + 16 + hover);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : '#a8dadc';
    ctx.beginPath();
    ctx.moveTo(x - 24, y - 62 + hover);
    ctx.lineTo(x + 4, y - 62 + hover);
    ctx.lineTo(x + 10, y + 16 + hover);
    ctx.lineTo(x - 16, y + 16 + hover);
    ctx.closePath(); ctx.fill();
    // Ice crown and glowing core.
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = '#dff4f7';
      ctx.beginPath();
      ctx.moveTo(x + i * 13 - 6, y - 62 + hover);
      ctx.lineTo(x + i * 13, y - 92 - (2 - Math.abs(i)) * 10 + hover);
      ctx.lineTo(x + i * 13 + 6, y - 62 + hover);
      ctx.closePath(); ctx.fill();
    }
    const corePulse = 0.8 + Math.sin(s.time * 3.4) * 0.2;
    circle(ctx, x, y - 34 + hover, 13 * corePulse, awake ? '#7fd4ff' : '#9db8c2');
    circle(ctx, x, y - 34 + hover, 6 * corePulse, '#ffffff');
    circle(ctx, x - 11, y - 54 + hover, 3.4, awake ? '#e63946' : '#5a6a72');
    circle(ctx, x + 11, y - 54 + hover, 3.4, awake ? '#e63946' : '#5a6a72');
    // Great arms.
    ctx.strokeStyle = flash ? '#ffffff' : '#7fa8b8';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    const swingArm = awake ? Math.sin(s.time * 2.2) * 12 : 0;
    ctx.beginPath();
    ctx.moveTo(x - 26, y - 48 + hover);
    ctx.lineTo(x - 58, y - 8 + hover + swingArm);
    ctx.moveTo(x + 26, y - 48 + hover);
    ctx.lineTo(x + 58, y - 8 + hover - swingArm);
    ctx.stroke();
  }
  if (e.state === 'chase' && e.kind !== 'guardian') {
    const bobY = Math.sin(s.time * 5 + e.x) * 2;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(60,20,10,0.75)';
    ctx.lineWidth = 3;
    ctx.strokeText('!', x, y - 52 + bobY);
    ctx.fillStyle = '#ff8a5c';
    ctx.fillText('!', x, y - 52 + bobY);
  }
  // Health bar when hurt.
  if (e.hp < e.maxHp) {
    const w = e.kind === 'guardian' ? 110 : 46;
    const by = y - (e.kind === 'guardian' ? 118 : 58);
    ctx.fillStyle = 'rgba(20,24,28,0.65)';
    ctx.fillRect(x - w / 2, by, w, 6);
    ctx.fillStyle = e.kind === 'guardian' ? '#7fd4ff' : '#e76f51';
    ctx.fillRect(x - w / 2 + 1, by + 1, (w - 2) * Math.max(0, e.hp / e.maxHp), 4);
    if (e.kind === 'guardian') {
      ctx.font = '600 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eaf6fa';
      ctx.fillText(base.name, x, by - 8);
    }
  }
}

function drawPlayer(ctx, s) {
  const p = s.player;
  const x = p.x - s.cam.x;
  const y = p.y - s.cam.y;
  const bob = p.moving ? Math.abs(Math.sin(s.time * 11)) * 3.4 : Math.sin(s.time * 2.2) * 1;
  if (p.hurtT > 0 && Math.floor(s.time * 16) % 2 === 0) ctx.globalAlpha = 0.45;
  shadow(ctx, x, y, 17);
  // Cloak in deep teal with a gold clasp; scarf trails behind movement.
  ctx.fillStyle = '#1d6f77';
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 10);
  ctx.quadraticCurveTo(x - 17, y - 22 - bob, x, y - 28 - bob);
  ctx.quadraticCurveTo(x + 17, y - 22 - bob, x + 14, y + 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#15565e';
  ctx.beginPath();
  ctx.moveTo(x, y - 28 - bob);
  ctx.quadraticCurveTo(x + 17, y - 22 - bob, x + 14, y + 10);
  ctx.lineTo(x + 2, y + 10);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e9c46a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - p.facing * 6, y - 26 - bob);
  ctx.quadraticCurveTo(
    x - p.facing * 22, y - 20 - bob + Math.sin(s.time * 6) * 3,
    x - p.facing * 30, y - 10 - bob + Math.sin(s.time * 6 + 1) * 4,
  );
  ctx.stroke();
  circle(ctx, x, y - 37 - bob, 11.5, '#f2c9a0');
  ctx.fillStyle = '#4a3226';
  ctx.beginPath();
  ctx.arc(x, y - 39 - bob, 12, Math.PI * 0.92, Math.PI * 2.08);
  ctx.fill();
  circle(ctx, x + p.facing * 4.5, y - 36 - bob, 1.8, '#2b2b2b');
  circle(ctx, x, y - 24 - bob, 3.4, '#e9c46a');
  // Sword: idle at the side, sweeping arc while attacking.
  const swing = p.swingT > 0 ? 1 - p.swingT / 0.22 : 0;
  const baseAngle = p.facing > 0 ? -0.5 : Math.PI + 0.5;
  const angle = p.swingT > 0
    ? p.swingAngle - 1.5 + swing * 3.0
    : baseAngle + Math.sin(s.time * 2.2) * 0.08;
  const handX = x + Math.cos(angle) * 15;
  const handY = y - 18 - bob + Math.sin(angle) * 10;
  if (p.swingT > 0) {
    ctx.strokeStyle = 'rgba(220,240,255,0.5)';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(x, y - 18 - bob, 46, p.swingAngle - 1.5, p.swingAngle - 1.5 + swing * 3.0);
    ctx.stroke();
  }
  ctx.strokeStyle = '#dfe7ec';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(handX + Math.cos(angle) * 34, handY + Math.sin(angle) * 34);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a45';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(handX - Math.cos(angle) * 7, handY - Math.sin(angle) * 7);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function renderWorld(ctx, s) {
  drawGround(ctx, s);
  // Well at the plaza heart.
  const wx = 1800 - s.cam.x;
  const wy = 1650 - s.cam.y;
  ellipse(ctx, wx, wy + 8, 34, 13, 'rgba(20,30,20,0.25)');
  ctx.fillStyle = '#8d9299';
  ctx.beginPath(); ctx.ellipse(wx, wy, 30, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3d7ea6';
  ctx.beginPath(); ctx.ellipse(wx, wy - 2, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6d4c2f';
  ctx.fillRect(wx - 30, wy - 46, 6, 44);
  ctx.fillRect(wx + 24, wy - 46, 6, 44);
  ctx.fillStyle = '#a85751';
  ctx.beginPath();
  ctx.moveTo(wx - 40, wy - 44); ctx.lineTo(wx, wy - 68); ctx.lineTo(wx + 40, wy - 44);
  ctx.closePath(); ctx.fill();

  // Everything standing, sorted by base y.
  const drawables = [];
  for (const h of HOUSES) drawables.push({ y: h.y + h.h, draw: () => drawHouse(ctx, s, h) });
  for (const n of s.world.nodes) {
    if (dist(n.x, n.y, s.player.x, s.player.y) < 1100) drawables.push({ y: n.y, draw: () => drawNode(ctx, s, n) });
  }
  for (const b of BEACONS) drawables.push({ y: b.y, draw: () => drawBeacon(ctx, s, b) });
  for (const sh of s.world.shrines) drawables.push({ y: sh.y, draw: () => drawShrine(ctx, s, sh) });
  for (const f of s.campfires) {
    drawables.push({
      y: f.y,
      draw: () => {
        const x = f.x - s.cam.x; const y = f.y - s.cam.y;
        circle(ctx, x, y - 8, 56, 'rgba(255,160,60,0.15)');
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          circle(ctx, x + Math.cos(a) * 20, y + Math.sin(a) * 9, 6, '#8a8d8f');
        }
        ctx.strokeStyle = '#6d4c2f';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - 14, y + 4); ctx.lineTo(x + 14, y - 4);
        ctx.moveTo(x - 12, y - 5); ctx.lineTo(x + 13, y + 5);
        ctx.stroke();
        const flick = Math.sin(s.time * 11 + f.x) * 3;
        const grad = ctx.createRadialGradient(x, y - 12, 2, x, y - 12, 30);
        grad.addColorStop(0, '#fff3c4');
        grad.addColorStop(0.5, '#f4a261');
        grad.addColorStop(1, 'rgba(231,111,81,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x - 13, y);
        ctx.quadraticCurveTo(x - 4, y - 30 - flick, x + flick * 0.5, y - 40 - flick);
        ctx.quadraticCurveTo(x + 9, y - 26, x + 13, y);
        ctx.closePath(); ctx.fill();
        for (let i = 0; i < 2; i++) {
          const rise = (s.time * 0.3 + i * 0.5 + f.x * 0.01) % 1;
          circle(ctx, x + rise * 18, y - 44 - rise * 40, 5 + rise * 8,
            `rgba(235,235,235,${(0.28 * (1 - rise)).toFixed(3)})`);
        }
      },
    });
  }
  for (const shard of s.world.shards) {
    if (shard.taken) continue;
    drawables.push({
      y: shard.y,
      draw: () => {
        const x = shard.x - s.cam.x;
        const y = shard.y - s.cam.y + Math.sin(s.time * 2.6 + shard.id) * 4;
        circle(ctx, x, y, 26, 'rgba(255,225,140,0.2)');
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(s.time * 1.4 + shard.id);
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 === 0 ? 13 : 5;
          const a = (i / 8) * Math.PI * 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      },
    });
  }
  for (const p of s.world.people) drawables.push({ y: p.y, draw: () => drawPerson(ctx, s, p) });
  for (const e of s.world.enemies) {
    if (!e.dead && dist(e.x, e.y, s.player.x, s.player.y) < 1100) drawables.push({ y: e.y, draw: () => drawEnemy(ctx, s, e) });
  }
  drawables.push({ y: s.player.y, draw: () => drawPlayer(ctx, s) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Projectiles (guardian ice shards).
  for (const pr of s.projectiles) {
    const x = pr.x - s.cam.x;
    const y = pr.y - s.cam.y;
    circle(ctx, x, y, 16, 'rgba(127,212,255,0.25)');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(pr.vy, pr.vx));
    ctx.fillStyle = '#dff4f7';
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(-8, -6); ctx.lineTo(-4, 0); ctx.lineTo(-8, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Particles.
  for (const pt of s.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    circle(ctx, pt.x - s.cam.x, pt.y - s.cam.y, pt.r, pt.color);
  }
  ctx.globalAlpha = 1;
  // Floating combat text.
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of s.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.strokeStyle = 'rgba(20,26,20,0.75)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x - s.cam.x, f.y - s.cam.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - s.cam.x, f.y - s.cam.y);
  }
  ctx.globalAlpha = 1;

  drawAtmosphere(ctx, s);
}

// Day/night tint, weather, fireflies and the player's warm light.
function drawAtmosphere(ctx, s) {
  const { w, h } = s.view;
  if (s.night > 0.02) {
    ctx.fillStyle = `rgba(16,24,54,${(s.night * 0.52).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    // Warm pool of light around the player and lit beacons.
    const px = s.player.x - s.cam.x;
    const py = s.player.y - s.cam.y;
    const grad = ctx.createRadialGradient(px, py, 30, px, py, 240);
    grad.addColorStop(0, `rgba(255,190,110,${0.22 * s.night})`);
    grad.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - 240, py - 240, 480, 480);
    // Fireflies in the dark.
    for (let i = 0; i < 26; i++) {
      const fx = ((hash2(i, 7) * WORLD.w + Math.sin(s.time * 0.4 + i) * 60) % WORLD.w) - s.cam.x;
      const fy = ((hash2(i, 13) * WORLD.h + Math.cos(s.time * 0.33 + i * 2) * 50) % WORLD.h) - s.cam.y;
      if (fx < 0 || fy < 0 || fx > w || fy > h) continue;
      const tw = 0.4 + Math.abs(Math.sin(s.time * 2 + i * 1.7)) * 0.6;
      circle(ctx, fx, fy, 2.2, `rgba(255,240,160,${(tw * s.night).toFixed(3)})`);
    }
  }
  if (s.dusk > 0.02) {
    ctx.fillStyle = `rgba(244,140,80,${(s.dusk * 0.16).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (s.weather === 'rain') {
    ctx.strokeStyle = 'rgba(190,220,245,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = (hash2(i, 31) * (w + 120) + s.time * 260) % (w + 120) - 60;
      const ry = (hash2(i, 47) * h + s.time * 640) % h;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 15);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(70,90,120,0.14)';
    ctx.fillRect(0, 0, w, h);
  } else if (s.weather === 'snow') {
    for (let i = 0; i < 110; i++) {
      const sx = (hash2(i, 61) * w + Math.sin(s.time + i) * 24 + s.time * 26) % w;
      const sy = (hash2(i, 71) * h + s.time * 70) % h;
      circle(ctx, sx, sy, 2 + hash2(i, 83) * 2, 'rgba(255,255,255,0.85)');
    }
  }
  // Cloud shadows drift over the ground; birds cross by day.
  for (let i = 0; i < 5; i++) {
    const cx = ((hash2(i, 101) * (WORLD.w + 900) + s.time * 22) % (WORLD.w + 900)) - 450 - s.cam.x;
    const cy = (hash2(i, 103) * WORLD.h) - s.cam.y;
    if (cx < -340 || cy < -200 || cx > w + 340 || cy > h + 200) continue;
    ellipse(ctx, cx, cy, 240 + hash2(i, 107) * 130, 74 + hash2(i, 109) * 40,
      `rgba(24,40,44,${(0.09 * (1 - s.night)).toFixed(3)})`);
  }
  if (s.night < 0.45) {
    ctx.strokeStyle = 'rgba(40,52,60,0.65)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const bx = ((hash2(i, 113) * (w + 320) + s.time * (34 + i * 5)) % (w + 320)) - 160;
      const by = 60 + hash2(i, 127) * (h * 0.3) + Math.sin(s.time * 1.4 + i * 2.1) * 12;
      const flap = Math.sin(s.time * 7 + i * 1.9) * 4;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by + flap);
      ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 4, bx + 9, by + flap);
      ctx.stroke();
    }
  }
  // Soft vignette.
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  vig.addColorStop(0, 'rgba(10,16,20,0)');
  vig.addColorStop(1, 'rgba(10,16,20,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

export { PLACES };
