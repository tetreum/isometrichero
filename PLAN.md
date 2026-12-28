# Isometric Hero: build plan

A browser game in TypeScript and Phaser 4. You are betrayed, you chase her into the underworld, and you grow from a power of 3 to numbers that need letters.

## 1. What the video shows

`demo.mp4` is 40 s, 1920×1080, 24 fps, and its audio track is silent.

| Time | What happens | What the game takes from it |
|---|---|---|
| 0–2 s | The hero (3) lies in the dirt while she (50) laughs, then runs into the temple | Opening cutscene |
| 2–5 s | He gets up, angry, and runs in after her | Control passes to the player once he is inside |
| 6–13 s | The camera tours the dungeon: winged reaper (300), her (now **90**) beside an armoured man (100) at a red portal, a prisoner with a "!", a giant crowned skull (999) bursting from a blue portal | Every dungeon opens by showing what you cannot beat yet |
| 14–18 s | Tap the 2: dotted path, run, hit, loot card, absorb, aura. 3 → **5** | Core loop |
| 19–23 s | He tries the 10 at power 5, gets smashed, and is back at 5 about 2 s later | Losing costs seconds, never progress |
| 23–28 s | He beats the 3: 5 → **8**, armour appears on him, and the golden gate dissolves | Kills unlock paths and gear is visible |
| 29–35 s | He strains to pull the sword from the stone, then a big blast: 8 + 12 = **20** | Rare items get a long, special moment |
| 36–40 s | On to three 6s, with a ×3 scythe behind another gate | There is always a next visible goal |

**Look:** painted 2D, dark blue-black marble, gold Greek-key trim, cyan fire, teal ivy, warm orange enemies. Bright green meadow outside for contrast. Chunky cartoon characters animated as jointed cut-outs. White numbers on soft blue (yours) or red (enemy) glows.

Two things I inferred:
- **She gets stronger too** (50 outside, 90 inside). I make this the spine of the story: she is always ahead of you, and you watch the gap close.
- **Ties are not shown.** The rule here is that you need strictly more power to win.

## 2. The game

### Core rules
- Tap or click a target. The hero walks there and acts.
- Your power is higher: you win and add the enemy's number. Otherwise you are knocked back to where you stood, with nothing lost.
- Items add (+12) or multiply (×2), and change how the hero looks.
- Gates open when their guards fall.

### How it grows
"Incremental" is covered in both senses: the numbers grow, and the game is built in slices that are each playable.

| Layer | What grows | When it appears |
|---|---|---|
| 1. Power | The number over your head | First second |
| 2. Gear | Weapon, armour, helmet, relic, all visible; sets give bonuses | First dungeon |
| 3. Favour | Shrines earn it, also while away (up to 8 h); it buys five lasting blessings and ambrosia | Open world |
| 4. Raids | Repeatable runs that start fresh, with tiers, stars, modifiers and gear prizes | Open world |
| 5. Ascension | Restart the climb with permanent divine perks; numbers move to K, M, B, aa | After the first story arc |

Pacing targets, checked by a simulated player:
- a power gain every 5–10 s in the first 10 minutes
- a visible gear change about every 90 s in the first dungeon
- a new system roughly every 10 minutes in the first hour
- never more than 60 s without something reachable to do

The video takes about 3.5 s from tap to number going up. That is right for a first kill and slow for the hundredth, so trivial kills speed up to under 1.5 s and big ones keep the full show.

### The trap in this design
Multipliers make order matter: ×2 at power 3 gives 3, but ×2 at power 50 gives 50. A player who grabs them early could end up permanently too weak. So every map goes through an automatic **solver** with two checks:
1. The *worst* sensible order still finishes the main path.
2. The *best* order earns a "perfect" chest, which makes order a puzzle and not a punishment.

### World
| Place | Kind | Numbers |
|---|---|---|
| The Gate of Bones | The video's dungeon | 2 to 999 |
| The Vale of Ashes | Open world: camp, mill hill, quarry, east cliff, wrecked coast, two islets. One continuous walk; strong enemies are the fences | 120 to 3.2M |
| Gargoyle Keep | Gothic dungeon, first seal | 3K to 90K |
| The Drowned Temple | Jade dungeon, second seal | 4M to 250M |
| The Bone Throne | Red marble dungeon, Kastor and Myra | 500M to 30B and up |
| Hall of Echoes | Three raids: The Reaper's Toll, Crown of Bone, The Kraken's Maw. Shuffled enemies, endless tiers, three modifiers | Start at 10 |

Single player only. Online play would be a separate project.

### Story and quests
Main: **Betrayed** (the video) → **Cold Trail** (the Oracle, the quarry, first seal) → **What the Sea Keeps** (the Kraken, second seal) → **What She Paid** (Kastor, then Myra, with a choice between revenge and mercy).

Side: The Prisoner, The Number Nine (the 999 skull), The Quiet Mill, Lost Cargo, Three Cold Altars, Echoes.

Quests are data files (steps, triggers, dialogue, rewards), so adding one needs no engine work.

## 3. Technical design

| Part | Choice | Why |
|---|---|---|
| Engine | Phaser 4.3, TypeScript, Vite | Current versions; good fit for 2D with many effects |
| Rules | Plain TypeScript with no Phaser imports | The solver and simulated player can run thousands of games quickly |
| Maps | Data files; the backdrop is drawn from the same data | The picture and the walkable floor can never disagree |
| Characters | Frame strips from the spritesheets, with armour, helmet and weapon as separate layers on top | Any piece combines with any other, and new armour needs no new animation |
| Images | WebP; each map is cut in 1024 px tiles that load around the camera; characters load per map | 28 MB in total; about 170 MB of graphics memory in use, where everything at once would need over 400 |
| Big numbers | Plain numbers shown as K, M, B, T, aa, ab… | Doubles reach 1e308, over 140 climbs away |
| Sound | Made in code with Web Audio (`src/audio.ts`): six tunes and 18 effects | No audio files, no licences |
| Saves | In the browser after every change, with a copyable code. An unreadable save is set aside, not deleted | |
| Screens | The canvas takes the shape of the window and shows less world on small ones, so figures stay big enough to tap (`src/view.ts`). Status, menus, dialogue and title are HTML over it (`src/ui/`) | Sharp text, scrolling lists, notches and rotation on any phone |
| Tests | Vitest for rules, Playwright for playing and screenshots | |

```
src/core/      rules, economy, saves, solver (no Phaser)
src/game.ts    the game in progress: save, quests, raids
src/scenes/    title, opening, realm (any map), dress (edge props)
src/ui/        status bar, menus, dialogue and title as HTML
content/       gear, maps, story
assets/        source art and unpacked builds
public/assets/ packed images the game loads
tools/         art pipeline, playthroughs, screenshots
reference/     frames from demo.mp4 for the critics
```

## 4. Making the art

**Decided:** your spritesheets plus SVG, all built locally with no paid services.

| Source | Used for | Tool |
|---|---|---|
| `characters.png`, `enemies.png`, `scenario.png` | Hero, skeletons, brute, caster, temple, props | `tools/upscale.py` doubles them to 1080p size, `tools/slice.py` cuts strips and props |
| `woman.png`, `hero_lying_down_getting_up.png`, `outside_enviroment.png` | Betrayal scene, her appearance at the portal, ruins, vines, cliffs | Same two tools |
| SVG armour | Seven sets, each a chest, shoulder and helmet image | `tools/armor.ts`; listed in `content/gear.ts` |
| Hero pose points | Where head, shoulders, belt and hand are in each frame | `content/hero-rig.json`; `tools/rig.py` splits the hero so arms and face pass in front of armour |
| SVG | Floors, walls, stairs, statues, reliefs | `tools/backdrop.ts` (marble) and `tools/terrain.ts` (outdoors, gothic, jade) draw any map from its data; `tools/art.ts` |
| Drawn on top of your figures | prisoner, rival, standing gods (your marble busts on SVG robes) | `tools/people.py`, `tools/characters.ts`, `tools/art.ts` |
| `dungeon2_env`, `env3`, `env4`, `env5`, `skull_enemy` | 170 props, floor and wall textures, the animated skull king | `tools/slice2.py` |
| Recoloured figures | Drowned and cursed enemies, the Oracle, miller and captain, three swords | `tools/folk.py` |
| All SVG | Armour sets, the Reaper (drawn from joints) | `tools/armor.ts`, `tools/reaper.ts` |
| Generated in the game | Glows, rings, smoke, portal, number badges | `src/scenes/fx.ts` |

Still missing from the sheets, needed for later slices:
- the hero seen from behind (the video shows his back as he runs into the temple)

## 5. Agents

I coordinate, merge and run the builds. Builders own separate folders so they never overwrite each other. Critics start fresh each round, see only the result and the video, and cannot edit.

### Builders
| Agent | Makes | Owns |
|---|---|---|
| **Art director** | Style guide: palette, camera angle, light, proportions, prompts. Approves every asset before it goes in | `assets/style/` |
| **Environment artist** | Temple, dungeon, regions, props | `assets/env/` |
| **Character artist** | Hero with gear, betrayer, skeletons, bosses; rigs and animations | `assets/characters/` |
| **Effects and UI artist** | Auras, blasts, absorb trails, number badges, HUD | `assets/fx/`, `src/render/fx/` |
| **Engine engineer** | Isometric world, movement, camera, scenes, saves, speed | `src/scenes/`, `src/render/` |
| **Systems engineer** | Combat, items, growth, raids, ascension, solver, simulated player | `src/core/` |
| **World and quest writer** | Maps, encounters, quests, dialogue | `content/` |
| **Sound designer** | Effects, music, mix (joins at slice 2) | `assets/audio/` |

### Critics
| Agent | Judges | How |
|---|---|---|
| **Visual critic** | Does it look like the video? | Same moment, game and video side by side: palette, light, detail, proportions, readability |
| **Feel critic** | Does it feel like the video? | Records play and compares timing, impact, camera and the absorb moment |
| **Player critic** | Is it fun, clear and well paced? | Plays with no instructions; reports confusion, boredom and dead ends, checked against the pacing targets |
| **QA critic** | Does it work? | Tests, solver on every map, 60 fps check, save and load, code review |

**The gate:** each critic scores 1–5 per item with evidence. A slice passes when nothing is below 4. After three failed rounds I stop and show you the evidence instead of looping.

At most 4–5 agents run at once, and only on work that does not overlap.

## 6. Build order

Slices 0 to 5 (style test, the video playable, full first dungeon, open world, raids, ascension) are all built.

## 7. Status

All six slices are built: the story can be played from the betrayal to either ending, and then climbed again.

- **Nobody can get stuck.** A simulated player with the worst luck (multipliers counted as nothing) finishes every fight in the game, so no order of play can dead-end. 300 random raids are checked the same way.
- **Played in Chrome with real taps:** every fight, person, shrine and door, a raid, the ending, the second climb, saves, save codes and a damaged save.
- **Phones and tablets:** six screens from 320×568 to 1180×820, upright and sideways, played with touch in Chrome: every window, a talk, a raid, dragging to look around, and turning the phone. Every button is at least 44 px high and nothing is cut off.
- **Visual critic:** rounds 6 to 8. Against the video all eight items score 4 (characters and polish rose from 3; polish is a weak 4). Every place scores 4 except the pier, at 3. Phones and tablets score 4 or 5 except upright use of screen, at 3. Both 3s were worked on afterwards (water round the Kraken's arms, a badly cut plank, gear folded into one button) and **have not been re-scored**, so the gate (4 on everything) is not formally passed. Mill, cliff and quarry were last scored in round 6
- **Known gaps:** the painted characters of the video are softer than the outlined drawings used for the Reaper and the statues; the Bone Throne and the first raid reuse the marble style in red; the pet companion from the first plan was dropped.
- **Not tested:** a real phone (only Chrome imitating one), Safari and Firefox; the sound was measured, not judged by ear.

| Command | Does |
|---|---|
| `npm run dev` | Runs the game at http://localhost:5180 |
| `npm test` | Rules, economy, saves, layout, and the solver on every map |
| `npm run play` | Plays the whole game in Chrome in parallel stages, about 80 s. Add names to run some: `stage1` to `stage7`, `raid`, `saves`, `sound`, `walks`, `frames` |
| `npm run phones` | Plays and measures the game on six phone and tablet screens, about 60 s. Names: `small tall wide low tablet tabletwide opening` |
| `npm run phone` | Builds the game and serves it to phones on the same network, port 5181 |
| `node tools/crowd.ts` | Lists numbers that lie over somebody else and proposes places |
| `npm run shots` | Screenshots of every place and panel into `shots/`, about 60 s. Names: `opening moments world keep drowned throne raids panels` |
| `sh tools/paint.sh <map>` then `tools/pack.py` | Redraws a map after changing its data |
| `sh tools/assets.sh` | Rebuilds all art from the sheets |

## 8. Risks

| Risk | Response |
|---|---|
| Art falls short of the video | Slice 0 tests it before any system depends on it |
| Characters drift between images | One approved model sheet per character, used as input for every part |
| Growth turns dull or explodes | Simulated player runs on every balance change |
| Scope | Slices 3–5 can stop at any point and leave a finished game |
