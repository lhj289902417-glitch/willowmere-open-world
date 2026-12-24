// Willowmere — the land itself: seeded generation, biomes, collision.
// The vale is the same every visit (fixed seed), so the map, the shard
// spots and the screenshots are stable; only weather and time move.

import { WORLD, PLACES, BEACONS, PEOPLE, ENEMIES, NODES, SHARDS, HOUSES } from './config.js';

// Small deterministic PRNG (mulberry32) plus a position hash for tile
// variation that does not depend on generation order.
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Biome by geography: frost in the north, dunes south-east, marsh
// south-west, forest west, lake east, meadow and village in the middle.
// A wobble from the hash keeps borders from looking ruled.
export function biomeAt(x, y) {
  const wob = (hash2(Math.floor(x / 180), Math.floor(y / 180)) - 0.5) * 260;
  if (dist(x, y, 2780, 1180) < 330 + wob * 0.4) return 'water';
  if (dist(x, y, 2780, 1180) < 420 + wob * 0.4) return 'shore';
  if (y < 520 + wob) return 'frost';
  if (x > 2620 + wob && y > 1780 - wob) return 'desert';
  if (x < 980 - wob && y > 1820 + wob * 0.5) return 'marsh';
  if (x < 1080 - wob && y > 520 && y < 1850) return 'forest';
  if (dist(x, y, 2450, 620) < 330) return 'ruins';
  if (dist(x, y, 1800, 1650) < 430) return 'village';
  if (y < 980) return 'meadow';
  return 'grass';
}

export const BIOME_COLORS = {
  grass: ['#7fae56', '#76a34f', '#88b85e'],
  meadow: ['#93bd63', '#8ab45a', '#9fc670'],
  forest: ['#4e7a45', '#466f3e', '#57854d'],
  frost: ['#e8f0f2', '#dfe9ec', '#f2f6f7'],
  desert: ['#e3c07f', '#dcb672', '#eac98d'],
  marsh: ['#5d7d5a', '#547254', '#678a63'],
  water: ['#3d7ea6', '#357394', '#478cb5'],
  shore: ['#dcc493', '#d3b982', '#e5cf9f'],
  village: ['#8fae5f', '#85a457', '#99b868'],
  ruins: ['#8d9486', '#828a7b', '#98a091'],
};

// Roads: a few gentle polylines the renderer paints as dirt paths.
export const ROADS = [
  [[1800, 1650], [1500, 1300], [1250, 700], [1500, 420], [1800, 330]],
  [[1800, 1650], [2200, 1450], [2620, 1400], [2780, 1180]],
  [[1800, 1650], [1200, 1750], [700, 2050], [560, 2180]],
  [[1800, 1650], [2350, 1950], [2980, 2150]],
  [[1800, 1650], [1100, 1350], [620, 1050], [430, 560]],
  [[1800, 1650], [2450, 1100], [3220, 760]],
  [[1800, 1650], [1950, 2050], [2050, 2380]],
];

function nearRoadOrPlace(x, y, pad) {
  for (const p of PLACES) if (dist(x, y, p.x, p.y) < pad) return true;
  for (const h of HOUSES) {
    if (x > h.x - 70 && x < h.x + h.w + 70 && y > h.y - 70 && y < h.y + h.h + 70) return true;
  }
  return false;
}

// Build every dynamic thing in the vale once at load.
export function buildWorld() {
  const rand = rng(20261224);
  const nodes = [];
  const addNode = (kind, x, y) => {
    nodes.push({ kind, x, y, hp: NODES[kind].hp, maxHp: NODES[kind].hp, respawn: 0, sway: rand() * 6.28, scale: 0.85 + rand() * 0.4 });
  };
  // Scatter by biome so each region reads at a glance.
  for (let i = 0; i < 2600; i++) {
    const x = 60 + rand() * (WORLD.w - 120);
    const y = 60 + rand() * (WORLD.h - 120);
    const b = biomeAt(x, y);
    const roll = rand();
    if (b === 'forest' && roll < 0.62) addNode('tree', x, y);
    else if (b === 'forest' && roll < 0.7) addNode('berry', x, y);
    else if (b === 'frost' && roll < 0.34) addNode('pine', x, y);
    else if (b === 'frost' && roll < 0.44) addNode('rock', x, y);
    else if (b === 'desert' && roll < 0.16) addNode('cactus', x, y);
    else if (b === 'desert' && roll < 0.26) addNode('rock', x, y);
    else if (b === 'marsh' && roll < 0.3) addNode('herb', x, y);
    else if (b === 'meadow' && roll < 0.22) addNode('herb', x, y);
    else if (b === 'meadow' && roll < 0.3) addNode('berry', x, y);
    else if ((b === 'grass' || b === 'village') && roll < 0.07 && !nearRoadOrPlace(x, y, 150)) addNode('tree', x, y);
    else if ((b === 'grass' || b === 'ruins') && roll < 0.12) addNode('rock', x, y);
    else if (b === 'ruins' && roll < 0.2) addNode('crystal', x, y);
    else if (b === 'shore' && roll < 0.1) addNode('herb', x, y);
  }
  // Guaranteed ember crystals near each beacon, plus a spare in the ruins.
  for (const b of BEACONS) {
    addNode('crystal', b.x + 170, b.y + 120);
    addNode('crystal', b.x - 190, b.y + 60);
  }
  addNode('crystal', 2380, 700);
  // Village dressing: a ring of trees and berry bushes that never blocks doors.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    addNode(i % 3 === 0 ? 'berry' : 'tree', 1800 + Math.cos(a) * 470, 1650 + Math.sin(a) * 380);
  }

  const enemies = [];
  const spawn = (kind, x, y) => {
    const base = ENEMIES[kind];
    enemies.push({
      kind, x, y, homeX: x, homeY: y, hp: base.hp, maxHp: base.hp,
      vx: 0, vy: 0, state: 'idle', t: rand() * 4, hitFlash: 0, attackCd: 0,
      wanderA: rand() * 6.28, dead: false, respawn: 0, phase: 1, shootCd: 2,
    });
  };
  // Dens per region; beacons and the shrine get proper guards.
  const dens = [
    ['slime', 560, 2180, 6], ['slime', 800, 2000, 3],
    ['wolf', 620, 1050, 6], ['wolf', 900, 800, 3],
    ['skeleton', 2450, 620, 6], ['skeleton', 2050, 2380, 2],
    ['scorpion', 2980, 2150, 6],
    ['wolf', 430, 560, 3], ['skeleton', 3220, 760, 3], ['slime', 2050, 2380, 3],
    ['wolf', 1500, 600, 3], ['skeleton', 1800, 520, 2],
  ];
  for (const [kind, cx, cy, n] of dens) {
    for (let i = 0; i < n; i++) spawn(kind, cx + (rand() - 0.5) * 520, cy + (rand() - 0.5) * 420);
  }
  spawn('guardian', 1800, 300);

  const people = PEOPLE.map((p) => ({
    ...p, tx: p.x, ty: p.y, t: rand() * 5, line: 0, facing: 1, moving: false,
  }));

  const shards = SHARDS.map(([x, y], i) => ({ x, y, id: i, taken: false }));
  const shrines = PLACES.filter((p) => ['village', 'lake', 'forest', 'frost', 'desert', 'marsh'].includes(p.kind))
    .map((p) => (p.id === 'lake'
      // The generic offset lands in Mirror Lake; the shrine stands on its shore.
      ? { id: p.id, name: p.name, x: 2460, y: 1420, lit: false }
      : { id: p.id, name: p.name, x: p.x + 90, y: p.y + 70, lit: p.id === 'village' }));

  // Cleanup: nothing solid may bury a shard, block a doorstep, sit in a
  // house, plug the plaza, or grow through a road. Crystals are exempt
  // from the road rule — the vale plants them where it likes.
  const segDist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax; const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return dist(px, py, ax + t * dx, ay + t * dy);
  };
  const kept = nodes.filter((n) => {
    const solid = ['tree', 'pine', 'rock', 'crystal'].includes(n.kind);
    if (shards.some((sh) => dist(n.x, n.y, sh.x, sh.y) < 52)) return false;
    if (!solid) return true;
    if (people.some((p) => dist(n.x, n.y, p.home[0], p.home[1]) < 62)) return false;
    if (shrines.some((sh) => dist(n.x, n.y, sh.x, sh.y) < 56)) return false;
    if (dist(n.x, n.y, 1800, 1650) < 170) return false;
    if (HOUSES.some((h) => n.x > h.x - 34 && n.x < h.x + h.w + 34 && n.y > h.y - 34 && n.y < h.y + h.h + 34)) return false;
    if (n.kind !== 'crystal') {
      for (const road of ROADS) {
        for (let i = 0; i < road.length - 1; i++) {
          if (segDist(n.x, n.y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]) < 30) return false;
        }
      }
    }
    return true;
  });

  return { nodes: kept, enemies, people, shards, shrines };
}

// Solid things: houses, big trees, rocks, crystals, beacons, the world edge.
// Water slows rather than blocks (you wade), which keeps the lake friendly.
export function isSolid(x, y, world) {
  if (x < 36 || y < 36 || x > WORLD.w - 36 || y > WORLD.h - 36) return true;
  for (const h of HOUSES) {
    if (x > h.x - 8 && x < h.x + h.w + 8 && y > h.y + 26 && y < h.y + h.h + 8) return true;
  }
  for (const b of BEACONS) if (dist(x, y, b.x, b.y) < 44) return true;
  if (dist(x, y, 1800, 1650) < 36) return true; // the plaza well
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    if ((n.kind === 'tree' || n.kind === 'pine' || n.kind === 'rock' || n.kind === 'crystal')
      && Math.abs(n.x - x) < 26 && Math.abs(n.y - y) < 26 && dist(x, y, n.x, n.y) < 24) return true;
  }
  return false;
}

// Move an actor with axis-separated collision so walls slide nicely.
export function moveActor(actor, dx, dy, world) {
  const r = actor.r || 18;
  if (!isSolid(actor.x + dx + Math.sign(dx) * r * 0.55, actor.y, world)) actor.x += dx;
  if (!isSolid(actor.x, actor.y + dy + Math.sign(dy) * r * 0.55, world)) actor.y += dy;
  actor.x = clamp(actor.x, 40, WORLD.w - 40);
  actor.y = clamp(actor.y, 40, WORLD.h - 40);
}

export function nearestOf(list, x, y, maxDist, filter) {
  let best = null;
  let bestD = maxDist;
  for (const item of list) {
    if (filter && !filter(item)) continue;
    const d = dist(x, y, item.x, item.y);
    if (d < bestD) { bestD = d; best = item; }
  }
  return best;
}
