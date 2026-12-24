// loads the non-visual part of the map in node and prints a few checks
import fs from 'fs'; import vm from 'vm';
const ctx2d = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'createPattern' ? () => ({}) : typeof k === 'string' ? (() => {}) : undefined, set: () => true });
const doc = { createElement: () => ({ getContext: () => ctx2d, width: 0, height: 0 }) };
const w = { document: doc, Path2D: class {}, console, Math, matchMedia: () => ({ matches: false }) }; w.window = w; vm.createContext(w);
for (const f of ['rig', 'figure', 'worlds', 'art', 'art2', 'world']) vm.runInContext(fs.readFileSync(new URL('../src/' + f + '.js', import.meta.url)), w, { filename: f });
const { World: M } = w; console.log('plats', M.PLATS.length, 'camps', M.CAMPS.length, 'foes', M.CAMPS.reduce((a, c) => a + c.list.length, 0), 'pins', M.PINS.length, 'chests', M.CHESTS.length);
for (const p of M.PINS) if (Math.abs(M.floorAt(p.x, p.y) - p.y) > 6) console.log('pin off ground', p, M.floorAt(p.x, p.y));
for (const p of M.CHESTS) if (Math.abs(M.floorAt(p.x, p.y) - p.y) > 6) console.log('chest off ground', p, M.floorAt(p.x, p.y));
for (const p of M.CAMPS) if (Math.abs(M.floorAt(p.x, p.y) - p.y) > 6) console.log('camp off ground', p.x, p.y, M.floorAt(p.x, p.y));
