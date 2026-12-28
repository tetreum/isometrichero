import '@fontsource/noto-sans/latin-800.css';
import './ui/ui.css';
import Phaser from 'phaser';
import { Boot } from './scenes/boot.ts';
import { Meadow } from './scenes/meadow.ts';
import { Realm } from './scenes/realm.ts';
import { Title } from './scenes/title.ts';
import { ui } from './ui/hud.ts';
import { fit, sizeFor } from './view.ts';
import { G } from './game.ts';

await document.fonts.load('800 40px "Noto Sans"');
const box = document.getElementById('game')!;
const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent: box,
  backgroundColor: '#0b1018',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, ...sizeFor(box.clientWidth, box.clientHeight) },
  scene: [Boot, Title, Meadow, Realm],
});
ui.attach(game);
game.events.once('ready', () => fit(game, box));
// Used by tools/driver.ts and by the browser console while developing.
Object.assign(window, { game, G, ui });
