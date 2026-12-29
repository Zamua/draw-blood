// node build.mjs [--dev] : everything in one script, next to one page and the fonts
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const here = path.dirname(new URL(import.meta.url).pathname), req = createRequire(path.join(here, 'node/')), dev = process.argv.includes('--dev');
export const ORDER = ['rig', 'figure', 'worlds', 'art', 'art2', 'world', 'rooms', 'view', 'clips', 'gear', 'stage', 'moves', 'player', 'foes', 'bosses', 'demis', 'intro', 'story', 'game', 'quest', 'bot', 'input', 'hearthsync.min', 'save', 'hud', 'codes', 'ui', 'lobby', 'audio', 'net', 'swipe', 'main'];
let js = ORDER.filter(n => fs.existsSync(`${here}/src/${n}.js`)).map(n => `/* ${n} */\n` + fs.readFileSync(`${here}/src/${n}.js`, 'utf8')).join('\n;\n');
if (!dev) js = (await req('esbuild').transform(js, { minify: true, target: 'es2020', legalComments: 'none' })).code;
fs.rmSync(`${here}/dist`, { recursive: true, force: true }); fs.mkdirSync(`${here}/dist/fonts`, { recursive: true }); fs.writeFileSync(`${here}/dist/game.js`, js); fs.copyFileSync(`${here}/src/index.html`, `${here}/dist/index.html`); for (const f of fs.readdirSync(`${here}/fonts`)) fs.copyFileSync(`${here}/fonts/${f}`, `${here}/dist/fonts/${f}`);
for (const f of fs.readdirSync(`${here}/pwa`)) fs.copyFileSync(`${here}/pwa/${f}`, `${here}/dist/${f}`);
console.log('dist', Math.round(js.length / 1024) + ' KB');
