// Willowmere — static world data: the vale, its places, people and rules.
// Everything here is data the rest of the game reads; no logic lives in
// this file beyond tiny lookup helpers, so balancing is a one-file edit.

export const WORLD = { w: 3600, h: 2600 };
export const TILE = 60;

// Named places. x/y are world coordinates; the map, compass, quest
// tracker and fast-travel shrines all read from this one list.
export const PLACES = [
  { id: 'village', name: 'Willowmere Village', x: 1800, y: 1650, kind: 'village' },
  { id: 'forest', name: 'Emberwood Forest', x: 620, y: 1050, kind: 'forest' },
  { id: 'lake', name: 'Mirror Lake', x: 2780, y: 1180, kind: 'lake' },
  { id: 'desert', name: 'Sunspire Dunes', x: 2980, y: 2150, kind: 'desert' },
  { id: 'frost', name: 'Frostpeak Shrine', x: 1800, y: 330, kind: 'frost' },
  { id: 'marsh', name: 'Mistmarsh', x: 560, y: 2180, kind: 'marsh' },
  { id: 'meadow', name: 'Larkspur Meadow', x: 1250, y: 700, kind: 'meadow' },
  { id: 'ruins', name: 'The Sunken Ruins', x: 2450, y: 620, kind: 'ruins' },
];

// The three beacons of the main quest. Each needs one ember crystal,
// found in the wilds nearby, and each is guarded.
export const BEACONS = [
  { id: 'west', name: 'West Beacon', x: 430, y: 560, hue: '#ffb347' },
  { id: 'east', name: 'East Beacon', x: 3220, y: 760, hue: '#7fd4ff' },
  { id: 'south', name: 'South Beacon', x: 2050, y: 2380, hue: '#ff8fb3' },
];

// Villagers and wanderers. `lines` rotate; quest givers carry a quest id
// the quest system in main.js drives.
export const PEOPLE = [
  {
    id: 'mira', name: 'Mira the Herbalist', x: 1700, y: 1660, color: '#7fb069',
    home: [1700, 1660], quest: 'herbs',
    lines: [
      'Moonpetal grows where the grass turns silver. Five sprigs, if you can.',
      'The vale looks after those who look after it, dear.',
      'Mind the marsh slimes. They bounce first and think later.',
      'Short on tonics? Press B near me — 25 gold, brewed fresh.',
    ],
  },
  {
    id: 'bram', name: 'Bram the Smith', x: 1930, y: 1670, color: '#bc6c25',
    home: [1930, 1670], quest: 'smith',
    lines: [
      'A blade is just a promise you keep sharp.',
      'Emberwood burns hot and clean. Bring me some and I will prove it.',
      'Wolves den in the Emberwood. Keep your guard up after dark.',
      'Mira leaves tonics at my forge. B, 25 gold, no haggling.',
    ],
  },
  {
    id: 'sella', name: 'Sella of the Lake', x: 2580, y: 1520, color: '#4a90d9',
    home: [2580, 1520], quest: 'slimes',
    lines: [
      'Mirror Lake shows you the sky twice. Once is never enough.',
      'The marsh slimes keep stealing my nets. Three fewer would help.',
      'Star shards fell all over the vale. Twelve, if the old songs count right.',
    ],
  },
  {
    id: 'tomas', name: 'Old Tomas', x: 1800, y: 1760, color: '#9b8ea6',
    home: [1800, 1760], quest: null,
    lines: [
      'Light the three beacons and the Guardian wakes at Frostpeak.',
      'Press M for the map, C to craft, Q to eat a berry. Simple as breathing.',
      'I walked to Sunspire once. The dunes walk back, slower.',
      'Lost? The gold marker at the edge of your sight points to the next beacon.',
    ],
  },
  {
    id: 'pip', name: 'Pip the Runner', x: 1660, y: 1720, color: '#e9c46a',
    home: [1660, 1720], quest: null,
    lines: [
      'Race you to the lake! No? Fine. I will race the wind instead.',
      'Shrines remember you. Touch one and you can hop back any time.',
      'Skeletons rattle in the ruins. I heard them. From very far away.',
    ],
  },
  {
    id: 'yuna', name: 'Yuna the Cartographer', x: 2380, y: 760, color: '#c77dbb',
    home: [2380, 760], quest: null,
    lines: [
      'Every map is a promise that the world stays put. It never does.',
      'The ruins predate the village by a thousand years, give or take a song.',
      'Ember crystals glow near each beacon. The vale leaves hints.',
    ],
  },
];

// Enemy kinds: stats, look and temperament in one table.
export const ENEMIES = {
  slime: { name: 'Marsh Slime', hp: 26, speed: 62, dmg: 6, xp: 8, color: '#69c24a', r: 20, aggro: 240 },
  wolf: { name: 'Ember Wolf', hp: 42, speed: 118, dmg: 10, xp: 16, color: '#6b705c', r: 22, aggro: 330 },
  skeleton: { name: 'Ruin Skeleton', hp: 58, speed: 84, dmg: 13, xp: 24, color: '#e8e3d5', r: 21, aggro: 300 },
  scorpion: { name: 'Dune Scorpion', hp: 38, speed: 96, dmg: 11, xp: 18, color: '#d9a441', r: 20, aggro: 280 },
  guardian: { name: 'Guardian of Frostpeak', hp: 420, speed: 92, dmg: 18, xp: 200, color: '#a8dadc', r: 40, aggro: 520 },
};

// Gatherable node kinds and what they yield.
export const NODES = {
  tree: { yield: 'wood', label: 'Emberwood tree', hp: 3 },
  pine: { yield: 'wood', label: 'Frost pine', hp: 3 },
  rock: { yield: 'stone', label: 'Granite rock', hp: 3 },
  herb: { yield: 'herb', label: 'Moonpetal', hp: 1 },
  berry: { yield: 'berry', label: 'Sunberry bush', hp: 1 },
  crystal: { yield: 'crystal', label: 'Ember crystal', hp: 2 },
  cactus: { yield: 'berry', label: 'Prickly pear', hp: 1 },
};

export const ITEM_NAMES = {
  wood: 'Wood', stone: 'Stone', herb: 'Moonpetal', berry: 'Sunberry',
  crystal: 'Ember Crystal', potion: 'Berry Tonic', gold: 'Gold',
  shard: 'Star Shard', heart: 'Heart',
};

// Crafting recipes, checked against the inventory in main.js.
export const RECIPES = [
  { id: 'potion', name: 'Berry Tonic', cost: { herb: 2, berry: 1 }, desc: 'Restores 45 health when used (R).' },
  { id: 'campfire', name: 'Campfire', cost: { wood: 3, stone: 2 }, desc: 'A warm circle that slowly heals you.' },
  { id: 'charm', name: 'Stone Charm', cost: { stone: 4, crystal: 1 }, desc: '+20 max health, once. Needs a spare crystal.' },
  { id: 'feast', name: 'Trail Feast', cost: { berry: 3, herb: 1 }, desc: 'Fully restores health and stamina.' },
];

// Quest definitions. `need` is read by the tracker; rewards applied on
// turn-in. The main quest is tracked separately (beacons + guardian).
export const QUESTS = {
  herbs: {
    title: 'Moonpetal for Mira', giver: 'mira', kind: 'gather', item: 'herb', need: 5,
    text: 'Gather 5 Moonpetal for Mira the Herbalist.',
    rewardText: 'Mira brews you a Berry Tonic and pays 30 gold.',
  },
  smith: {
    title: 'Fuel for the Forge', giver: 'bram', kind: 'gather2', item: 'wood', need: 6, item2: 'stone', need2: 4,
    text: 'Bring Bram 6 Wood and 4 Stone.',
    rewardText: 'Bram reforges your blade: +6 damage, for good.',
  },
  slimes: {
    title: 'Nets and Slimes', giver: 'sella', kind: 'slay', enemy: 'slime', need: 3,
    text: 'Defeat 3 Marsh Slimes for Sella.',
    rewardText: 'Sella gifts you lake-runner boots: +12% speed.',
  },
};

// Star shard hiding spots: one per landmark-ish corner of the vale.
export const SHARDS = [
  [430, 430], [1080, 520], [1800, 240], [2480, 540], [3260, 640],
  [3300, 1500], [3050, 2280], [2050, 2240], [900, 2380], [380, 2050],
  [620, 920], [2780, 1040],
];

export const HOUSES = [
  { x: 1620, y: 1500, w: 150, h: 110, roof: '#a85751', wall: '#f2e3c9' },
  { x: 1900, y: 1480, w: 170, h: 120, roof: '#6d8ea0', wall: '#efe6d8' },
  { x: 1700, y: 1820, w: 140, h: 105, roof: '#7fb069', wall: '#f5ecd7' },
  { x: 1980, y: 1780, w: 130, h: 100, roof: '#bc6c25', wall: '#f2e3c9' },
  { x: 1520, y: 1700, w: 120, h: 95, roof: '#9b8ea6', wall: '#efe6d8' },
];

export function placeById(id) {
  return PLACES.find((p) => p.id === id) || PLACES[0];
}
