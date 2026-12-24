// Willowmere — game state, input, simulation and the main loop.
// Rendering lives in render.js / hud.js; this file owns the rules:
// movement, combat, gathering, quests, beacons, the Guardian, saving.

import { WORLD, PLACES, BEACONS, ENEMIES, NODES, QUESTS, RECIPES, ITEM_NAMES } from './config.js';
import { buildWorld, biomeAt, moveActor, nearestOf, dist } from './world.js';
import { renderWorld } from './render.js';
import { drawHud, drawMap, drawDialogue, drawCraft, drawHelp, drawTitle, drawEnd } from './hud.js';
import { initAudio, sfx, setMuted, isMuted, setPadMood } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const SAVE_KEY = 'willowmere-save-v1';
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const FREEZE = params.has('freeze');

function freshPlayer() {
  return {
    x: 1800, y: 1720, r: 18, facing: 1, faceX: 0, faceY: 1, moving: false,
    hp: 100, maxHp: 100, stamina: 100, level: 1, xp: 0, xpNext: 60,
    damage: 16, speedBonus: 1, swingT: 0, swingAngle: 0, hurtT: 0, attackCd: 0,
    inv: { wood: 0, stone: 0, herb: 0, berry: 2, crystal: 0, potion: 1, gold: 20, shard: 0 },
  };
}

const s = {
  mode: 'title', // title | play | map | craft | help | pause | dead | win
  prevMode: 'play',
  view: { w: 1280, h: 720 },
  cam: { x: 0, y: 0 },
  time: 0,
  playTime: 0,
  dayT: 0.34, // 0 = midnight, 0.34 ≈ 08:10
  night: 0,
  dusk: 0,
  weather: 'clear',
  weatherT: 50,
  world: buildWorld(),
  player: freshPlayer(),
  beaconsLit: { west: false, east: false, south: false },
  guardianAwake: false,
  guardianDead: false,
  quests: { herbs: 'available', smith: 'available', slimes: 'available' },
  questProgress: { slimes: 0 },
  campfires: [],
  particles: [],
  floaters: [],
  projectiles: [],
  dialogue: null,
  prompt: null,
  toast: '',
  toastT: 0,
  titleIndex: 0,
  stats: { kills: 0, questsDone: 0, gathered: 0 },
  keys: new Set(),
  mouse: { x: 0, y: 0, down: false },
  touch: { active: false, stickX: 110, stickY: 0, dx: 0, dy: 0, id: null },
  craftRects: [],
  saveT: 0,
  announcedNight: false,
  shake: 0,
  lastBiome: 'village',
};

s.questStateFor = (person) => {
  if (!person.quest) return null;
  const state = s.quests[person.quest];
  if (state === 'available') return 'available';
  if (state === 'active' && questReady(person.quest)) return 'ready';
  return null;
};

s.trackerLines = () => {
  const lines = [];
  const lit = Object.values(s.beaconsLit).filter(Boolean).length;
  if (!s.guardianDead) {
    lines.push(lit < 3 ? `Light the beacons ${lit}/3 (need Ember Crystals)` : 'Face the Guardian at Frostpeak');
  } else {
    lines.push('✓ The Guardian sleeps. The vale is free.');
  }
  for (const [id, quest] of Object.entries(QUESTS)) {
    const state = s.quests[id];
    if (state === 'active') lines.push(`${quest.title}: ${questProgressText(id)}`);
    else if (state === 'done') lines.push(`✓ ${quest.title}`);
  }
  if (s.player.inv.shard > 0 && s.player.inv.shard < 12) {
    lines.push(`Star Shards ${s.player.inv.shard}/12`);
  }
  return lines.slice(0, 5);
};

s.canAfford = (recipe) => Object.entries(recipe.cost)
  .every(([item, n]) => (s.player.inv[item] || 0) >= n)
  && !(recipe.id === 'charm' && s.player.charmed);

s.titleOptions = () => (hasSave() ? ['Continue wandering', 'New journey', 'How to play'] : ['Begin the journey', 'How to play']);

function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch (err) { return false; }
}

function save() {
  if (SHOT) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      player: { ...s.player, hp: Math.max(1, s.player.hp) },
      beaconsLit: s.beaconsLit,
      guardianDead: s.guardianDead,
      quests: s.quests,
      questProgress: s.questProgress,
      shardsTaken: s.world.shards.map((sh) => sh.taken),
      shrinesLit: s.world.shrines.map((sh) => sh.lit),
      campfires: s.campfires,
      stats: s.stats,
      playTime: s.playTime,
      dayT: s.dayT,
    }));
  } catch (err) { /* private mode: play on without saving */ }
}

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    s.player = { ...freshPlayer(), ...data.player, inv: { ...freshPlayer().inv, ...(data.player && data.player.inv) } };
    if (!(s.player.hp > 0)) {
      // A save written the moment you fell: wake in the village instead.
      s.player.x = 1800; s.player.y = 1720;
      s.player.hp = Math.floor(s.player.maxHp * 0.7);
    }
    s.beaconsLit = { west: false, east: false, south: false, ...(data.beaconsLit || {}) };
    s.guardianDead = !!data.guardianDead;
    s.guardianAwake = Object.values(s.beaconsLit).every(Boolean) && !s.guardianDead;
    s.quests = { herbs: 'available', smith: 'available', slimes: 'available', ...(data.quests || {}) };
    s.questProgress = data.questProgress || { slimes: 0 };
    if (Array.isArray(data.shardsTaken)) {
      data.shardsTaken.forEach((taken, i) => { if (s.world.shards[i]) s.world.shards[i].taken = taken; });
    }
    if (Array.isArray(data.shrinesLit)) {
      data.shrinesLit.forEach((lit, i) => { if (s.world.shrines[i]) s.world.shrines[i].lit = lit; });
    }
    s.campfires = data.campfires || [];
    s.stats = data.stats || s.stats;
    s.playTime = data.playTime || 0;
    s.dayT = data.dayT ?? 0.34;
    if (s.guardianDead) {
      const g = s.world.enemies.find((e) => e.kind === 'guardian');
      if (g) { g.dead = true; g.hp = 0; }
    }
    return true;
  } catch (err) {
    return false;
  }
}

function newJourney() {
  try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* ignore */ }
  s.world = buildWorld();
  s.player = freshPlayer();
  s.beaconsLit = { west: false, east: false, south: false };
  s.guardianAwake = false;
  s.guardianDead = false;
  s.quests = { herbs: 'available', smith: 'available', slimes: 'available' };
  s.questProgress = { slimes: 0 };
  s.campfires = [];
  s.stats = { kills: 0, questsDone: 0, gathered: 0 };
  s.playTime = 0;
  s.dayT = 0.34;
  s.mode = 'play';
  toast('Light the three beacons. Mira, Bram and Sella could use a hand, too.');
  announce('Journey begun in Willowmere Village.');
}

function toast(message) {
  s.toast = message;
  s.toastT = 4.2;
}

function announce(message) {
  if (statusEl) statusEl.textContent = message;
}

function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (speed || 90) * (0.35 + Math.random() * 0.85);
    s.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 36,
      r: 2 + Math.random() * 3.4, color, life: 0.55 + Math.random() * 0.5, maxLife: 1,
    });
  }
}

function floater(x, y, textValue, color) {
  s.floaters.push({ x, y, text: textValue, color: color || '#ffffff', life: 1.15, maxLife: 1.15 });
}

function gainXp(amount) {
  const p = s.player;
  p.xp += amount;
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.level += 1;
    p.xpNext = Math.floor(p.xpNext * 1.45);
    p.maxHp += 12;
    p.hp = p.maxHp;
    p.damage += 2;
    sfx.levelup();
    burst(p.x, p.y - 30, '#ffd166', 30, 130);
    toast(`Level ${p.level}! Health restored, blade keener.`);
    announce(`Level ${p.level}.`);
  }
}

function questReady(id) {
  const quest = QUESTS[id];
  if (quest.kind === 'gather') return (s.player.inv[quest.item] || 0) >= quest.need;
  if (quest.kind === 'gather2') {
    return (s.player.inv[quest.item] || 0) >= quest.need
      && (s.player.inv[quest.item2] || 0) >= quest.need2;
  }
  if (quest.kind === 'slay') return (s.questProgress[id] || 0) >= quest.need;
  return false;
}

function questProgressText(id) {
  const quest = QUESTS[id];
  if (quest.kind === 'gather') return `${Math.min(quest.need, s.player.inv[quest.item] || 0)}/${quest.need} ${ITEM_NAMES[quest.item]}`;
  if (quest.kind === 'gather2') {
    return `${Math.min(quest.need, s.player.inv[quest.item] || 0)}/${quest.need} ${ITEM_NAMES[quest.item]}, `
      + `${Math.min(quest.need2, s.player.inv[quest.item2] || 0)}/${quest.need2} ${ITEM_NAMES[quest.item2]}`;
  }
  return `${Math.min(quest.need, s.questProgress[id] || 0)}/${quest.need} defeated`;
}

function talkTo(person) {
  sfx.talk();
  const questId = person.quest;
  if (questId && s.quests[questId] === 'available') {
    s.quests[questId] = 'active';
    s.dialogue = {
      name: person.name,
      text: `${QUESTS[questId].text} ${person.lines[0]}`,
      hint: 'E / Space — quest accepted',
    };
    sfx.quest();
    announce(`Quest accepted: ${QUESTS[questId].title}`);
    save();
    return;
  }
  if (questId && s.quests[questId] === 'active' && questReady(questId)) {
    completeQuest(questId, person);
    return;
  }
  if (questId && s.quests[questId] === 'active') {
    s.dialogue = {
      name: person.name,
      text: `${QUESTS[questId].text} So far: ${questProgressText(questId)}.`,
    };
    return;
  }
  const line = person.lines[person.line % person.lines.length];
  person.line += 1;
  s.dialogue = { name: person.name, text: line };
}

function completeQuest(id, person) {
  const quest = QUESTS[id];
  if (quest.kind === 'gather') s.player.inv[quest.item] -= quest.need;
  if (quest.kind === 'gather2') {
    s.player.inv[quest.item] -= quest.need;
    s.player.inv[quest.item2] -= quest.need2;
  }
  s.quests[id] = 'done';
  s.stats.questsDone += 1;
  if (id === 'herbs') { s.player.inv.potion += 1; s.player.inv.gold += 30; }
  if (id === 'smith') { s.player.damage += 6; }
  if (id === 'slimes') { s.player.speedBonus = 1.12; }
  gainXp(40);
  sfx.quest();
  burst(s.player.x, s.player.y - 34, '#ffd166', 24, 110);
  s.dialogue = { name: person.name, text: quest.rewardText, hint: 'E / Space — quest complete' };
  announce(`Quest complete: ${quest.title}`);
  save();
}

function interact() {
  const p = s.player;
  if (s.dialogue) { s.dialogue = null; return; }
  const person = nearestOf(s.world.people, p.x, p.y, 86);
  if (person) { talkTo(person); return; }
  const beacon = nearestOf(BEACONS, p.x, p.y, 104, (b) => !s.beaconsLit[b.id]);
  if (beacon) { lightBeacon(beacon); return; }
  const litShrine = nearestOf(s.world.shrines, p.x, p.y, 84, (sh) => sh.lit);
  const shrine = nearestOf(s.world.shrines, p.x, p.y, 84, (sh) => !sh.lit);
  if (!shrine && litShrine) { fastTravel(); return; }
  if (shrine) {
    shrine.lit = true;
    sfx.beacon();
    burst(shrine.x, shrine.y - 60, '#7fd4ff', 26, 120);
    toast(`${shrine.name} shrine lit — press T here to fast-travel.`);
    gainXp(15);
    save();
    return;
  }
  const node = nearestOf(s.world.nodes, p.x, p.y, 78, (n) => n.hp > 0);
  if (node) gather(node);
}

function lightBeacon(beacon) {
  if ((s.player.inv.crystal || 0) < 1) {
    s.dialogue = {
      name: beacon.name,
      text: 'The brazier is cold and dark. It wants an Ember Crystal — '
        + 'they glow orange in the wilds nearby. Gather one with E, then return.',
    };
    return;
  }
  s.player.inv.crystal -= 1;
  s.beaconsLit[beacon.id] = true;
  s.shake = Math.max(s.shake, 4);
  sfx.beacon();
  burst(beacon.x, beacon.y - 110, beacon.hue, 46, 170);
  gainXp(60);
  const lit = Object.values(s.beaconsLit).filter(Boolean).length;
  if (lit >= 3 && !s.guardianDead) {
    s.guardianAwake = true;
    sfx.boss();
    toast('The third beacon roars alight — something vast wakes at Frostpeak Shrine.');
    announce('All beacons lit. The Guardian wakes at Frostpeak.');
  } else {
    toast(`${beacon.name} lit! ${lit}/3 beacons burn.`);
    announce(`${beacon.name} lit, ${lit} of 3.`);
  }
  save();
}

function gather(node) {
  const def = NODES[node.kind];
  node.hp -= 1;
  sfx[node.kind === 'tree' || node.kind === 'pine' || node.kind === 'rock' ? 'chop' : 'gather']();
  burst(node.x, node.y - 24, node.kind === 'crystal' ? '#f4a261' : '#a7d7a0', 10, 80);
  if (node.hp <= 0) {
    node.respawn = node.kind === 'crystal' ? 90 : 42;
    const amount = node.kind === 'tree' || node.kind === 'pine' ? 2 : 1;
    s.player.inv[def.yield] = (s.player.inv[def.yield] || 0) + amount;
    s.stats.gathered += amount;
    floater(node.x, node.y - 56, `+${amount} ${ITEM_NAMES[def.yield]}`, '#ffe9b8');
    sfx.pickup();
    gainXp(3);
  } else {
    floater(node.x, node.y - 56, def.label, '#fdf6e3');
  }
}

function attack(angle) {
  const p = s.player;
  if (p.attackCd > 0 || s.mode !== 'play' || s.dialogue) return;
  p.attackCd = 0.34;
  p.swingT = 0.22;
  p.swingAngle = angle;
  p.facing = Math.cos(angle) >= 0 ? 1 : -1;
  p.faceX = Math.cos(angle);
  p.faceY = Math.sin(angle);
  sfx.swing();
  const reach = 86;
  for (const e of s.world.enemies) {
    if (e.dead) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d > reach + ENEMIES[e.kind].r) continue;
    let diff = Math.atan2(e.y - p.y, e.x - p.x) - angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.25 && d > 44) continue;
    damageEnemy(e, p.damage + Math.floor(Math.random() * 7), angle);
  }
  // Chopping with the sword works too, at close range.
  const node = nearestOf(s.world.nodes, p.x + Math.cos(angle) * 44, p.y + Math.sin(angle) * 44, 52, (n) => n.hp > 0);
  if (node && (node.kind === 'tree' || node.kind === 'pine' || node.kind === 'rock' || node.kind === 'crystal')) {
    gather(node);
  }
}

function damageEnemy(e, amount, angle) {
  if (e.kind === 'guardian' && !s.guardianAwake) {
    floater(e.x, e.y - 110, 'It sleeps in ice… light the beacons first.', '#cfe3ea');
    return;
  }
  e.hp -= amount;
  e.hitFlash = 0.14;
  e.state = 'chase';
  const knock = e.kind === 'guardian' ? 36 : e.kind === 'skeleton' ? 120 : 190;
  e.vx += Math.cos(angle) * knock;
  e.vy += Math.sin(angle) * knock;
  sfx.hit();
  floater(e.x, e.y - 52, String(amount), '#ffffff');
  burst(e.x, e.y - 20, ENEMIES[e.kind].color, 8, 90);
  if (e.hp <= 0) killEnemy(e);
}

function killEnemy(e) {
  e.dead = true;
  e.respawn = e.kind === 'guardian' ? Infinity : 55;
  s.stats.kills += 1;
  const base = ENEMIES[e.kind];
  burst(e.x, e.y - 22, base.color, 30, 150);
  gainXp(base.xp);
  const gold = 4 + Math.floor(Math.random() * 10) + (e.kind === 'guardian' ? 200 : 0);
  s.player.inv.gold += gold;
  floater(e.x, e.y - 70, `+${gold} gold`, '#ffd166');
  sfx.coin();
  if (Math.random() < 0.34) {
    s.player.hp = Math.min(s.player.maxHp, s.player.hp + 14);
    floater(s.player.x, s.player.y - 64, '+14 health', '#a7d7a0');
  }
  if (e.kind === 'slime' && s.quests.slimes === 'active') {
    s.questProgress.slimes = (s.questProgress.slimes || 0) + 1;
    if (questReady('slimes')) toast('Sella will be pleased — return to Mirror Lake.');
  }
  if (e.kind === 'guardian') {
    s.guardianDead = true;
    s.guardianAwake = false;
    s.shake = 10;
    s.mode = 'win';
    sfx.win();
    burst(e.x, e.y - 60, '#7fd4ff', 80, 220);
    announce('The Guardian is defeated. You win.');
  }
  save();
}

function hurtPlayer(amount, fromX, fromY) {
  const p = s.player;
  if (p.hurtT > 0 || s.mode !== 'play') return;
  p.hp -= amount;
  p.hurtT = 0.65;
  s.shake = Math.max(s.shake, 6);
  sfx.hurt();
  floater(p.x, p.y - 64, `-${amount}`, '#ff9a9a');
  burst(p.x, p.y - 26, '#e63946', 10, 100);
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  moveActor(p, Math.cos(a) * 26, Math.sin(a) * 26, s.world);
  if (p.hp <= 0) {
    p.hp = 0;
    s.mode = 'dead';
    sfx.death();
    announce('You have fallen. Press Enter to wake in the village.');
  }
}

function craft(recipe) {
  if (!s.canAfford(recipe)) {
    toast(recipe.id === 'charm' && s.player.charmed ? 'The Stone Charm already guards you.' : 'Not enough materials.');
    return;
  }
  for (const [item, n] of Object.entries(recipe.cost)) s.player.inv[item] -= n;
  if (recipe.id === 'potion') s.player.inv.potion += 1;
  if (recipe.id === 'campfire') {
    s.campfires.push({ x: s.player.x + s.player.facing * 46, y: s.player.y + 16 });
    toast('Campfire lit. Rest near it to heal.');
  }
  if (recipe.id === 'charm') {
    s.player.charmed = true;
    s.player.maxHp += 20;
    s.player.hp += 20;
    toast('Stone Charm bound: +20 max health.');
  }
  if (recipe.id === 'feast') {
    s.player.hp = s.player.maxHp;
    s.player.stamina = 100;
    toast('A proper feast. Fully restored.');
  }
  sfx.craft();
  burst(s.player.x, s.player.y - 34, '#ffd166', 18, 100);
  save();
}

function buyTonic() {
  const p = s.player;
  const seller = nearestOf(s.world.people, p.x, p.y, 120,
    (person) => person.id === 'mira' || person.id === 'bram');
  if (!seller) {
    toast('Mira and Bram sell Berry Tonics for 25 gold — find them in the village.');
    return;
  }
  if ((p.inv.gold || 0) < 25) {
    toast(`A Berry Tonic is 25 gold; you have ${p.inv.gold || 0}. Slimes carry coins, oddly.`);
    return;
  }
  p.inv.gold -= 25;
  p.inv.potion += 1;
  sfx.coin();
  floater(p.x, p.y - 64, '+1 Berry Tonic', '#a7d7a0');
  toast(`${seller.name.split(' ')[0]} hands you a Berry Tonic. Press R to drink.`);
  save();
}

function fastTravel() {
  const p = s.player;
  const here = nearestOf(s.world.shrines, p.x, p.y, 96, (sh) => sh.lit);
  if (!here) {
    toast('Stand at a lit shrine to fast-travel.');
    return;
  }
  const lit = s.world.shrines.filter((sh) => sh.lit && sh.id !== here.id);
  if (!lit.length) {
    toast('Light another shrine first — they remember each other.');
    return;
  }
  // Cycle to the next lit shrine each press; simple and predictable.
  const idx = (s.travelIndex || 0) % lit.length;
  s.travelIndex = idx + 1;
  const target = lit[idx];
  burst(p.x, p.y - 30, '#7fd4ff', 26, 130);
  p.x = target.x + 44;
  p.y = target.y + 30;
  burst(p.x, p.y - 30, '#7fd4ff', 26, 130);
  sfx.beacon();
  toast(`The shrines carry you to ${target.name}. Press T again for the next.`);
  announce(`Fast travelled to ${target.name}.`);
}

function updatePrompt() {
  const p = s.player;
  s.prompt = null;
  if (s.mode !== 'play' || s.dialogue) return;
  const person = nearestOf(s.world.people, p.x, p.y, 86);
  if (person) {
    s.prompt = (person.id === 'mira' || person.id === 'bram')
      ? `Talk to ${person.name} · B: Berry Tonic 25g`
      : `Talk to ${person.name}`;
    return;
  }
  const beacon = nearestOf(BEACONS, p.x, p.y, 104, (b) => !s.beaconsLit[b.id]);
  if (beacon) { s.prompt = `Light ${beacon.name} (1 Ember Crystal)`; return; }
  const shrine = nearestOf(s.world.shrines, p.x, p.y, 84);
  if (shrine) {
    s.prompt = shrine.lit ? `${shrine.name} shrine — T to fast-travel` : `Light the ${shrine.name} shrine`;
    return;
  }
  const node = nearestOf(s.world.nodes, p.x, p.y, 78, (n) => n.hp > 0);
  if (node) s.prompt = `Gather ${NODES[node.kind].label}`;
}

function update(dt) {
  s.time += dt;
  if (s.toastT > 0) s.toastT -= dt;
  s.shake = Math.max(0, s.shake - dt * 26);
  for (const pt of s.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 190 * dt; pt.life -= dt;
  }
  s.particles = s.particles.filter((pt) => pt.life > 0);
  for (const f of s.floaters) { f.y -= 34 * dt; f.life -= dt; }
  s.floaters = s.floaters.filter((f) => f.life > 0);

  // Day cycle: a full day is five minutes.
  s.dayT = (s.dayT + dt / 300) % 1;
  const sun = Math.sin((s.dayT - 0.25) * Math.PI * 2);
  s.night = Math.max(0, Math.min(1, (-sun - 0.08) * 2.4));
  s.dusk = Math.max(0, 1 - Math.abs(sun) * 4) * (s.dayT > 0.5 ? 1 : 0.6);
  if (s.night > 0.6 && !s.announcedNight) {
    s.announcedNight = true;
    toast('Night falls on Willowmere. Wolves grow bold — campfires help.');
    setPadMood(true);
  }
  if (s.night < 0.2 && s.announcedNight) {
    s.announcedNight = false;
    setPadMood(false);
  }

  // Weather follows the biome and the clock; crossing into Frostpeak
  // or the dunes re-rolls it within seconds, not a minute later.
  const hereBiome = biomeAt(s.player.x, s.player.y);
  if (hereBiome !== s.lastBiome) {
    s.lastBiome = hereBiome;
    s.weatherT = Math.min(s.weatherT, 3.5);
  }
  s.weatherT -= dt;
  if (s.weatherT <= 0) {
    s.weatherT = 34 + Math.random() * 46;
    const biome = biomeAt(s.player.x, s.player.y);
    if (biome === 'frost') s.weather = Math.random() < 0.65 ? 'snow' : 'clear';
    else if (biome === 'desert') s.weather = 'clear';
    else s.weather = Math.random() < 0.3 ? 'rain' : 'clear';
  }

  if (s.mode !== 'play') return;
  s.playTime += dt;
  const p = s.player;
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);

  // Movement from keys or the touch stick.
  let mx = 0;
  let my = 0;
  if (!s.dialogue) {
    if (s.keys.has('a') || s.keys.has('arrowleft')) mx -= 1;
    if (s.keys.has('d') || s.keys.has('arrowright')) mx += 1;
    if (s.keys.has('w') || s.keys.has('arrowup')) my -= 1;
    if (s.keys.has('s') || s.keys.has('arrowdown')) my += 1;
    if (s.touch.active && (Math.abs(s.touch.dx) > 0.18 || Math.abs(s.touch.dy) > 0.18)) {
      mx = s.touch.dx;
      my = s.touch.dy;
    }
  }
  const len = Math.hypot(mx, my);
  p.moving = len > 0.05;
  let sprinting = false;
  if (p.moving) {
    mx /= Math.max(1, len);
    my /= Math.max(1, len);
    if (p.stamina <= 0) p.exhausted = true;
    if (p.exhausted && p.stamina >= 30) p.exhausted = false;
    sprinting = (s.keys.has('shift')) && !p.exhausted && p.stamina > 0;
    if (sprinting) {
      p.stamina = Math.max(0, p.stamina - 26 * dt);
      if (Math.random() < dt * 9) burst(p.x, p.y + 10, 'rgba(214,196,160,0.8)', 1, 30);
    }
    const biome = biomeAt(p.x, p.y);
    const terrain = biome === 'water' ? 0.55 : biome === 'marsh' ? 0.78 : biome === 'desert' ? 0.9 : 1;
    const speed = 238 * p.speedBonus * terrain * (sprinting ? 1.45 : 1);
    moveActor(p, mx * speed * dt, my * speed * dt, s.world);
    p.faceX = mx;
    p.faceY = my;
    if (Math.abs(mx) > 0.1) p.facing = mx > 0 ? 1 : -1;
    if (biome === 'water' && Math.random() < dt * 3) {
      sfx.splash();
      burst(p.x, p.y + 8, '#bfe3f2', 4, 46);
    }
  }
  if (!sprinting) p.stamina = Math.min(100, p.stamina + 17 * dt);

  // Campfire rest and slow village recovery.
  if (p.hp < p.maxHp && s.campfires.some((fire) => dist(p.x, p.y, fire.x, fire.y) < 96)) {
    p.hp = Math.min(p.maxHp, p.hp + 5.5 * dt);
    if (Math.random() < dt * 2) burst(p.x, p.y - 40, '#a7d7a0', 2, 36);
  }
  if (biomeAt(p.x, p.y) === 'village' && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + 1.6 * dt);
  }

  // Star shards.
  for (const shard of s.world.shards) {
    if (!shard.taken && dist(p.x, p.y, shard.x, shard.y) < 44) {
      shard.taken = true;
      p.inv.shard += 1;
      sfx.pickup();
      burst(shard.x, shard.y, '#ffd166', 26, 130);
      toast(p.inv.shard >= 12
        ? 'All twelve Star Shards! The old songs were right. (+150 gold)'
        : `Star Shard ${p.inv.shard}/12`);
      if (p.inv.shard >= 12) p.inv.gold += 150;
      gainXp(25);
      save();
    }
  }

  // Node regrowth.
  for (const node of s.world.nodes) {
    if (node.hp <= 0 && node.respawn > 0) {
      node.respawn -= dt;
      if (node.respawn <= 0) node.hp = node.maxHp;
    }
  }

  updatePeople(dt);
  if (!s.dialogue) {
    updateEnemies(dt);
    updateProjectiles(dt);
  }
  updatePrompt();

  s.saveT += dt;
  if (s.saveT > 6) { s.saveT = 0; save(); }
}

function updatePeople(dt) {
  for (const person of s.world.people) {
    person.t -= dt;
    const nearPlayer = dist(person.x, person.y, s.player.x, s.player.y) < 130;
    if (nearPlayer) {
      person.moving = false;
      person.facing = s.player.x >= person.x ? 1 : -1;
      continue;
    }
    if (person.t <= 0) {
      person.t = 3 + Math.random() * 5;
      person.tx = person.home[0] + (Math.random() - 0.5) * 260;
      person.ty = person.home[1] + (Math.random() - 0.5) * 200;
    }
    const d = dist(person.x, person.y, person.tx, person.ty);
    person.moving = d > 12;
    if (person.moving) {
      const a = Math.atan2(person.ty - person.y, person.tx - person.x);
      moveActor(person, Math.cos(a) * 52 * dt, Math.sin(a) * 52 * dt, s.world);
      person.facing = Math.cos(a) >= 0 ? 1 : -1;
    }
  }
}

function updateEnemies(dt) {
  const p = s.player;
  for (const e of s.world.enemies) {
    if (e.dead) {
      if (e.respawn !== Infinity) {
        e.respawn -= dt;
        if (e.respawn <= 0 && dist(e.homeX, e.homeY, p.x, p.y) > 620) {
          e.dead = false;
          e.hp = e.maxHp;
          e.x = e.homeX;
          e.y = e.homeY;
        }
      }
      continue;
    }
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    e.attackCd = Math.max(0, e.attackCd - dt);
    const base = ENEMIES[e.kind];
    const dPlayer = dist(e.x, e.y, p.x, p.y);
    if (dPlayer > 1150 && e.kind !== 'guardian') continue;
    const isGuardian = e.kind === 'guardian';
    if (isGuardian && !s.guardianAwake) continue;

    // Knockback decay.
    if (Math.abs(e.vx) > 4 || Math.abs(e.vy) > 4) {
      moveActor(e, e.vx * dt, e.vy * dt, s.world);
      e.vx *= Math.pow(0.0018, dt);
      e.vy *= Math.pow(0.0018, dt);
    }

    const aggroRange = base.aggro * (s.night > 0.5 && e.kind === 'wolf' ? 1.45 : 1);
    const inVillage = dist(p.x, p.y, 1800, 1650) < 410;
    if (isGuardian && dPlayer > 950) e.state = 'return';
    else if (!isGuardian && inVillage) e.state = 'return';
    else if (dPlayer < aggroRange || e.state === 'chase') e.state = 'chase';
    if (e.state === 'chase' && dPlayer > aggroRange * 2.1 && !isGuardian) e.state = 'return';

    let tx = null;
    let ty = null;
    let speed = base.speed;
    if (e.state === 'chase') {
      tx = p.x; ty = p.y;
      if (isGuardian && e.hp < e.maxHp * 0.45) speed *= 1.35;
    } else if (e.state === 'return') {
      tx = e.homeX; ty = e.homeY;
      if (dist(e.x, e.y, tx, ty) < 30) {
        e.state = 'idle';
        // A leashed Guardian re-freezes whole; lesser foes mend a little.
        e.hp = isGuardian ? e.maxHp : Math.min(e.maxHp, e.hp + 30);
      }
    } else {
      e.t -= dt;
      if (e.t <= 0) { e.t = 2 + Math.random() * 3; e.wanderA = Math.random() * Math.PI * 2; }
      tx = e.x + Math.cos(e.wanderA) * 60;
      ty = e.y + Math.sin(e.wanderA) * 60;
      speed *= 0.32;
      if (dist(e.x, e.y, e.homeX, e.homeY) > 340) { tx = e.homeX; ty = e.homeY; }
    }

    const stopAt = base.r + 26;
    if (tx !== null && dist(e.x, e.y, tx, ty) > (e.state === 'chase' ? stopAt : 8)) {
      const a = Math.atan2(ty - e.y, tx - e.x);
      const hop = e.kind === 'slime' ? 0.55 + Math.abs(Math.sin(s.time * 6 + e.x)) * 0.8 : 1;
      moveActor(e, Math.cos(a) * speed * hop * dt, Math.sin(a) * speed * hop * dt, s.world);
    }

    // Contact attack.
    if (e.state === 'chase' && dPlayer < base.r + 34 && e.attackCd <= 0) {
      e.attackCd = isGuardian ? 1.1 : 0.95;
      hurtPlayer(base.dmg, e.x, e.y);
    }

    // Guardian ranged phase: ice shards, faster when wounded.
    if (isGuardian && e.state === 'chase') {
      e.shootCd -= dt;
      if (e.shootCd <= 0 && dPlayer > 150 && dPlayer < 640) {
        e.shootCd = e.hp < e.maxHp * 0.45 ? 1.5 : 2.3;
        const shots = e.hp < e.maxHp * 0.45 ? 3 : 1;
        const baseA = Math.atan2(p.y - e.y, p.x - e.x);
        for (let i = 0; i < shots; i++) {
          const a = baseA + (i - (shots - 1) / 2) * 0.24;
          s.projectiles.push({
            x: e.x, y: e.y - 40,
            vx: Math.cos(a) * 330, vy: Math.sin(a) * 330,
            life: 2.4, dmg: 14,
          });
        }
        sfx.swing();
      }
    }
  }
}

function updateProjectiles(dt) {
  const p = s.player;
  for (const pr of s.projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    if (dist(pr.x, pr.y, p.x, p.y - 18) < 30) {
      pr.life = 0;
      hurtPlayer(pr.dmg, pr.x - pr.vx * 0.1, pr.y - pr.vy * 0.1);
    }
  }
  s.projectiles = s.projectiles.filter((pr) => pr.life > 0);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  s.view.w = window.innerWidth;
  s.view.h = window.innerHeight;
  canvas.width = Math.floor(s.view.w * dpr);
  canvas.height = Math.floor(s.view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function updateCamera() {
  const p = s.player;
  const lookX = p.faceX * 46;
  const lookY = p.faceY * 34;
  const targetX = Math.max(0, Math.min(WORLD.w - s.view.w, p.x + lookX - s.view.w / 2));
  const targetY = Math.max(0, Math.min(WORLD.h - s.view.h, p.y + lookY - s.view.h / 2));
  if (FREEZE || s.mode === 'title') {
    s.cam.x = targetX;
    s.cam.y = targetY;
  } else {
    s.cam.x += (targetX - s.cam.x) * 0.09;
    s.cam.y += (targetY - s.cam.y) * 0.09;
  }
  if (s.shake > 0 && !FREEZE) {
    s.cam.x += (Math.random() - 0.5) * s.shake;
    s.cam.y += (Math.random() - 0.5) * s.shake;
  }
  // Small screens / huge windows: centre when the world is narrower.
  if (s.view.w >= WORLD.w) s.cam.x = (WORLD.w - s.view.w) / 2;
  if (s.view.h >= WORLD.h) s.cam.y = (WORLD.h - s.view.h) / 2;
}

function draw() {
  updateCamera();
  ctx.fillStyle = '#101820';
  ctx.fillRect(0, 0, s.view.w, s.view.h);
  renderWorld(ctx, s);
  if (s.mode === 'title') {
    drawTitle(ctx, s);
    return;
  }
  drawHud(ctx, s);
  drawDialogue(ctx, s);
  if (s.mode === 'map') drawMap(ctx, s);
  if (s.mode === 'craft') drawCraft(ctx, s);
  if (s.mode === 'help') drawHelp(ctx, s);
  if (s.mode === 'pause') {
    ctx.fillStyle = 'rgba(10,18,22,0.66)';
    ctx.fillRect(0, 0, s.view.w, s.view.h);
    ctx.font = '700 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fdf6e3';
    ctx.fillText('Paused — the vale waits', s.view.w / 2, s.view.h / 2 - 10);
    ctx.font = '600 16px Georgia, serif';
    ctx.fillText('P / Esc to resume · progress is saved', s.view.w / 2, s.view.h / 2 + 28);
  }
  if (s.mode === 'dead' || s.mode === 'win') drawEnd(ctx, s);
}

function wakeFromEnd() {
  if (s.mode === 'dead') {
    s.player.x = 1800;
    s.player.y = 1720;
    s.player.hp = Math.floor(s.player.maxHp * 0.7);
    s.projectiles = [];
    for (const e of s.world.enemies) if (e.state === 'chase') e.state = 'return';
  }
  s.mode = 'play';
  save();
}

function chooseTitle(index) {
  const options = s.titleOptions();
  const choice = options[index];
  initAudio();
  if (choice === 'How to play') {
    s.prevMode = 'title';
    s.mode = 'help';
  } else if (choice === 'Continue wandering') {
    if (load()) {
      s.mode = 'play';
      toast('Welcome back to Willowmere.');
    } else newJourney();
  } else {
    newJourney();
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  initAudio();
  if (event.repeat) { s.keys.add(key); return; }
  s.keys.add(key);

  if (s.mode === 'title') {
    const options = s.titleOptions();
    if (key === 'arrowup' || key === 'w') s.titleIndex = (s.titleIndex + options.length - 1) % options.length;
    if (key === 'arrowdown' || key === 's') s.titleIndex = (s.titleIndex + 1) % options.length;
    if (key === 'enter' || key === ' ') chooseTitle(s.titleIndex);
    if (key === 'h') { s.prevMode = 'title'; s.mode = 'help'; }
    return;
  }
  if (s.mode === 'help') {
    if (key === 'h' || key === 'escape' || key === 'enter') s.mode = s.prevMode === 'title' ? 'title' : 'play';
    return;
  }
  if (s.mode === 'dead' || s.mode === 'win') {
    if (key === 'enter' || key === ' ') wakeFromEnd();
    return;
  }
  if (key === 'n') { toast(setMuted(!isMuted()) ? 'Sound off.' : 'Sound on.'); return; }
  if (s.mode === 'map') {
    if (key === 'm' || key === 'escape') s.mode = 'play';
    return;
  }
  if (s.mode === 'craft') {
    if (key === 'c' || key === 'escape') s.mode = 'play';
    const n = Number(key);
    if (n >= 1 && n <= RECIPES.length) craft(RECIPES[n - 1]);
    return;
  }
  if (s.mode === 'pause') {
    if (key === 'p' || key === 'escape') s.mode = 'play';
    return;
  }
  // Play mode.
  if (key === 'e' || (key === ' ' && s.dialogue)) interact();
  else if (key === 'f' || key === ' ') {
    attack(Math.atan2(s.player.faceY, s.player.faceX));
  } else if (key === 'm') s.mode = 'map';
  else if (key === 'c') s.mode = 'craft';
  else if (key === 'h') { s.prevMode = 'play'; s.mode = 'help'; }
  else if (key === 'p' || key === 'escape') { s.mode = 'pause'; save(); }
  else if (key === 't') fastTravel();
  else if (key === 'b') buyTonic();
  else if (key === 'q') {
    if ((s.player.inv.berry || 0) > 0 && s.player.hp < s.player.maxHp) {
      s.player.inv.berry -= 1;
      s.player.hp = Math.min(s.player.maxHp, s.player.hp + 18);
      sfx.eat();
      floater(s.player.x, s.player.y - 64, '+18 health', '#a7d7a0');
    } else toast('No Sunberries, or health is full. Berry bushes glow red.');
  } else if (key === 'r') {
    if ((s.player.inv.potion || 0) > 0 && s.player.hp < s.player.maxHp) {
      s.player.inv.potion -= 1;
      s.player.hp = Math.min(s.player.maxHp, s.player.hp + 45);
      sfx.eat();
      floater(s.player.x, s.player.y - 64, '+45 health', '#a7d7a0');
    } else toast('No Berry Tonic. Craft one with C (2 Moonpetal, 1 Sunberry).');
  }
});

window.addEventListener('keyup', (event) => {
  s.keys.delete(event.key.toLowerCase());
});
window.addEventListener('blur', () => s.keys.clear());

canvas.addEventListener('pointerdown', (event) => {
  initAudio();
  const x = event.clientX;
  const y = event.clientY;
  s.mouse.x = x;
  s.mouse.y = y;
  if (event.pointerType === 'touch') {
    s.touch.active = true;
    if (s.mode === 'dead' || s.mode === 'win') { wakeFromEnd(); return; }
    if (s.mode === 'play' && s.dialogue) { s.dialogue = null; return; }
    s.touch.stickY = s.view.h - 120;
    if (x < s.view.w * 0.45 && s.mode === 'play') {
      s.touch.id = event.pointerId;
      s.touch.stickX = x;
      s.touch.stickY = y;
      s.touch.dx = 0;
      s.touch.dy = 0;
      return;
    }
    if (s.mode === 'play') {
      if (dist(x, y, s.view.w - 74, s.view.h - 150) < 44) {
        attack(Math.atan2(s.player.faceY, s.player.faceX));
        return;
      }
      if (dist(x, y, s.view.w - 150, s.view.h - 96) < 44) { interact(); return; }
      if (dist(x, y, s.view.w - 74, s.view.h - 226) < 44) { s.mode = 'map'; return; }
      if (dist(x, y, s.view.w - 150, s.view.h - 172) < 44) { s.mode = 'craft'; return; }
    }
  }
  if (s.mode === 'title') {
    const options = s.titleOptions();
    const cy = s.view.h * 0.34;
    options.forEach((opt, i) => {
      const oy = cy + 96 + i * 56;
      if (Math.abs(y - (oy - 10)) < 28 && Math.abs(x - s.view.w / 2) < 190) chooseTitle(i);
    });
    return;
  }
  if (s.mode === 'craft') {
    for (const rect of s.craftRects) {
      if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
        craft(rect.recipe);
        return;
      }
    }
    s.mode = 'play';
    return;
  }
  if (s.mode === 'map' || s.mode === 'help') {
    s.mode = s.prevMode === 'title' && s.mode === 'help' ? 'title' : 'play';
    return;
  }
  if (s.mode === 'play') {
    if (s.dialogue) { s.dialogue = null; return; }
    const worldX = x + s.cam.x;
    const worldY = y + s.cam.y;
    attack(Math.atan2(worldY - s.player.y, worldX - s.player.x));
  }
});

canvas.addEventListener('pointermove', (event) => {
  s.mouse.x = event.clientX;
  s.mouse.y = event.clientY;
  if (s.touch.id === event.pointerId) {
    const dx = (event.clientX - s.touch.stickX) / 52;
    const dy = (event.clientY - s.touch.stickY) / 52;
    const len = Math.hypot(dx, dy);
    const scale = len > 1 ? 1 / len : 1;
    s.touch.dx = dx * scale;
    s.touch.dy = dy * scale;
  }
});

function endPointer(event) {
  if (s.touch.id === event.pointerId) {
    s.touch.id = null;
    s.touch.dx = 0;
    s.touch.dy = 0;
    s.touch.stickX = 110;
    s.touch.stickY = s.view.h - 120;
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

// Deterministic screenshot states: ?shot=title|village|forest|beacon&freeze=1
function applyShot() {
  if (!SHOT) return;
  s.mode = 'play';
  s.time = 12.5;
  if (SHOT === 'title') {
    s.mode = 'title';
    s.player.x = 1800; s.player.y = 1720;
    s.dayT = 0.31;
  } else if (SHOT === 'village') {
    s.player.x = 1800; s.player.y = 1740;
    s.player.faceX = 0.4; s.player.faceY = -0.9; s.player.facing = 1;
    s.dayT = 0.36;
    s.quests.herbs = 'active';
    s.player.inv.herb = 3;
    s.toast = 'Mira needs Moonpetal — the meadow glows silver north-west.';
    s.toastT = 4;
  } else if (SHOT === 'forest') {
    s.player.x = 760; s.player.y = 1080;
    s.player.faceX = -0.8; s.player.faceY = -0.4; s.player.facing = -1;
    s.player.swingT = 0.12;
    s.player.swingAngle = Math.atan2(-0.4, -0.8);
    s.dayT = 0.72;
    s.weather = 'rain';
    s.beaconsLit.west = true;
    s.player.inv.crystal = 1;
    s.player.inv.shard = 4;
    s.player.level = 3;
    for (const e of s.world.enemies) {
      if (e.kind === 'wolf' && dist(e.x, e.y, s.player.x, s.player.y) < 500) {
        e.x = s.player.x - 150; e.y = s.player.y - 60; e.state = 'chase'; e.hp = 24;
        break;
      }
    }
  } else if (SHOT === 'beacon') {
    s.player.x = 3150; s.player.y = 890;
    s.player.faceX = 0.2; s.player.faceY = -1; s.player.facing = 1;
    s.dayT = 0.79;
    s.beaconsLit = { west: true, east: true, south: true };
    s.guardianAwake = true;
    s.player.level = 5;
    s.player.inv.shard = 9;
    s.campfires.push({ x: 3140, y: 940 });
    s.toast = 'Three beacons burn. Frostpeak is calling.';
    s.toastT = 4;
  }
  const sun = Math.sin((s.dayT - 0.25) * Math.PI * 2);
  s.night = Math.max(0, Math.min(1, (-sun - 0.08) * 2.4));
  s.dusk = Math.max(0, 1 - Math.abs(sun) * 4) * (s.dayT > 0.5 ? 1 : 0.6);
  updatePrompt();
}
applyShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!FREEZE) update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for local smoke tests; harmless in production.
window.__willowmere = s;
