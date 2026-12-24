# Willowmere

[![make.fun competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/competitions/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/lhj289902417-glitch/willowmere-open-world/rank.svg)](https://make.fun/competitions/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/lhj289902417-glitch/willowmere-open-world/reward.svg)](https://make.fun/competitions/best-open-world-game-20261224-0000)

An open-world vale in a single browser tab, built for the
[make.fun best open world game competition](https://make.fun/competitions/best-open-world-game-20261224-0000).

Three beacons have gone dark, and something vast sleeps in the ice at
Frostpeak. You are the wanderer who showed up anyway. Explore a
3600×2600 hand-painted vale — Emberwood Forest, Mirror Lake, the
Sunspire Dunes, Mistmarsh, the Sunken Ruins and snowbound Frostpeak —
help the village, light the beacons, and wake the Guardian on your
own terms.

![Willowmere Village at morning, quest tracker and minimap up](screenshots/01-village.jpg)

## What's in the vale

- **A real open world** — six biomes, roads between eight named
  places, a minimap, a full map (M), fast-travel shrines you light
  as you explore, and a gold edge marker that always points to your
  next beacon. No loading screens, no walls of fog.
- **A main quest with an ending** — each beacon wants an Ember
  Crystal from the wilds nearby and is guarded; light all three and
  the Guardian of Frostpeak wakes for a two-phase boss fight with
  ice-shard volleys.
- **People with problems** — Mira needs Moonpetal, Bram needs forge
  fuel, Sella needs fewer marsh slimes. Rewards are permanent:
  a reforged blade, lake-runner boots, tonics and gold. Villagers
  wander, watch you pass, and mark quests with ! and ?. Mira and
  Bram also sell Berry Tonics (B, 25 gold) when crafting runs dry.
- **Gather and craft** — chop Emberwood, mine granite, pick
  Moonpetal and Sunberries, pry Ember Crystals loose; craft Berry
  Tonics, healing campfires, a Stone Charm and trail feasts (C).
- **Combat that pushes back** — slimes, wolves, skeletons and dune
  scorpions with dens, aggro ranges, knockback and respawns; wolves
  hunt wider after dark, and foes will not follow you into the
  village. Level up, earn gold, eat berries (Q).
- **Day, night and weather** — a five-minute day with dawn and dusk
  tints, lit windows, fireflies, rain in the lowlands and snow at
  Frostpeak. The music pad retunes itself at nightfall.
- **Twelve Star Shards** hidden at the vale's landmarks for
  completionists, plus autosave — close the tab, come back, continue.

![Rain over Emberwood, mid-swing against a wolf](screenshots/02-forest.jpg)

## How to play

- **Move** WASD / arrows (touch: left stick) · **Sprint** Shift
- **Interact / gather / talk** E · **Attack** F, Space, or click
- **Eat Sunberry** Q · **Drink Berry Tonic** R
- **Map** M · **Craft** C then 1–4 · **Fast travel** T at a lit shrine · **Buy tonic** B near Mira/Bram
- **Help** H · **Pause** P/Esc · **Mute** N

![The east beacon lit at dusk, campfire burning](screenshots/03-beacon.jpg)

## Running it

Static files, no build step, no network, no external assets — every
pixel is Canvas 2D and every sound is synthesized with WebAudio.

```sh
node serve.ts        # then open http://localhost:8080
```

Screenshot states are deterministic: `?shot=title|village|forest|beacon&freeze=1`
(see `shots.json`).

## Source layout

- `game/src/config.js` — places, people, quests, recipes, enemy stats
- `game/src/world.js` — seeded generation, biomes, collision
- `game/src/render.js` — terrain, characters, lighting, weather
- `game/src/hud.js` — HUD, minimap, map, dialogue, crafting, title
- `game/src/main.js` — state, input, combat, quests, saving, loop
- `game/src/audio.js` — synthesized effects and the day/night pad
- `main.ts` — hands `game/` and `screenshots/` to the grader with a dossier

![Title screen over the vale at dawn](screenshots/04-title.jpg)
