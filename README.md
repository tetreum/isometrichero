# Isometric Hero

She betrayed you and left you in the dirt with 3 power. Get up, beat whoever is weaker than you, take their strength and go after her.

An incremental isometric adventure for the browser, with an open world, four dungeons, raids and quests. It works on computers, tablets and phones.

## ▶ [Play it now](https://tetreum.github.io/isometrichero/)

[![The Reaper guards the red portal in the Gate of Bones](docs/gate-of-bones.jpg)](https://tetreum.github.io/isometrichero/)

| | |
|---|---|
| ![The Vale of Ashes](docs/vale-of-ashes.jpg) **The Vale of Ashes**, the open world | ![Gargoyle Keep](docs/gargoyle-keep.jpg) **Gargoyle Keep** |
| ![The Drowned Temple](docs/drowned-temple.jpg) **The Drowned Temple** | ![The Bone Throne](docs/bone-throne.jpg) **The Bone Throne** |
| ![A raid](docs/raid.jpg) **Raids**, different on every run | ![The game on a phone](docs/phone.jpg) **On a phone** |

## Help the project

**Generate environment and enemy spritesheets, and create new dungeons and spaces with them.** You don't need to code: a good sheet is already a big help.

### 1. Make a spritesheet

Look at [`env4.png`](env4.png) (environment) and [`enemies.png`](enemies.png) (enemies) for the style. What works best:

- PNG with a **transparent background**, 1344 × 756 or larger
- Isometric view from above, thick dark outlines, painted shading
- **Environment:** separate pieces that don't touch each other, such as walls, pillars, gates, statues, fires, chests, plants and rubble, all in one theme
- **Enemies:** one animation per row, 8 frames each, evenly spaced and facing the same way. Idle and attack are the most useful
- Only art you made or generated yourself, or are allowed to share

Ideas: an ice crypt, a desert tomb, a burning forge, a jungle ruin, a sky temple, or anything you'd like to raid.

### 2. Share it

Open a [pull request](https://github.com/tetreum/isometrichero/pulls) with the PNG, or attach it to an [issue](https://github.com/tetreum/isometrichero/issues) and say what it's for. Someone else can turn it into a dungeon.

### 3. Build a dungeon with it

A dungeon is plain data: rooms, gates, enemies, treasure and props.

1. Cut the sheet into named pieces in [`tools/slice2.py`](tools/slice2.py) (props) or [`tools/slice.py`](tools/slice.py) (animations), then run [`tools/assets.sh`](tools/assets.sh). It needs Python; the packages are listed at the top of the file.
2. Copy a map in [`content/maps/dungeons.ts`](content/maps/dungeons.ts), change it and add it to [`content/maps/index.ts`](content/maps/index.ts). Give it a door from the open world in [`content/maps/world.ts`](content/maps/world.ts).
3. Paint its floor and walls: add it to [`tools/paint.sh`](tools/paint.sh). A new look also needs its textures in [`tools/terrain.ts`](tools/terrain.ts).
4. Give solid props a size in [`src/scenes/solids.ts`](src/scenes/solids.ts), so the hero walks around them.
5. Run `npm test`. It checks, among other things, that nobody can get stuck in your dungeon.

## Run it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm run dev
```

Then open http://localhost:5180.

| Command | Does |
|---|---|
| `npm test` | Checks the rules, walking, and that every map can be finished |
| `npm run build` | Builds the game into `dist/` |
| `npm run play` | Plays the whole game in Chrome |
| `npm run shots` | Takes screenshots of every place |

Built with [Phaser](https://phaser.io) and TypeScript. [`PLAN.md`](PLAN.md) explains how everything fits together.
