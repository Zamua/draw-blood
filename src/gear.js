// What you carry, what it does at each of its four levels, what you wear, and the look on your face.
(() => {
'use strict';
const { D, TAU, lerp, clamp, rng, HEAD } = window.Rig;
const { KIT, GUNS, held: held0, weapon } = window.Fight;
const F = window.Fight, { path, circ, seg, text, kasa } = window.Worlds;
const { sin, cos, abs, min, max, atan2, floor, PI, hypot } = Math;

Object.assign(KIT, { ruler: { two: true, set: 'k-', gap: 10, len: 58 }, quill: { two: true, set: 'p-', gap: 22, len: 62 }, crayon: { two: true, set: 'h-', gap: 20, len: 56 } });

// ---- weapons -------------------------------------------------------------------------------------------------
// cls: how it moves. dmg: one plain hit. Guns: mag rounds, rate seconds between shots, refill seconds a round.
const WEAPONS = {
  fists: { cls: 'fists', name: 'Fists', dmg: 12 },
  ruler: { cls: 'blade', name: 'Ruler', dmg: 14 },
  katana: { cls: 'blade', name: 'Katana', dmg: 19 },
  spear: { cls: 'pole', name: 'Spear', dmg: 16 },
  quill: { cls: 'pole', name: 'Quill', dmg: 22 },
  sign: { cls: 'heavy', name: 'Stop Sign', dmg: 34 },
  crayon: { cls: 'heavy', name: 'Crayon', dmg: 40 },
  pistol: { gun: true, cls: 'pistol', name: 'Pistol', dmg: 12, mag: 10, rate: .24, refill: .42, spread: .015, v: 2500, w: 3 },
  smg: { gun: true, cls: 'auto', name: 'SMG', dmg: 6, mag: 48, rate: .076, refill: .085, spread: .09, v: 2300, w: 2.6 },
  rifle: { gun: true, cls: 'auto', name: 'Rifle', dmg: 13, mag: 28, rate: .14, refill: .17, spread: .03, v: 2900, w: 3.4 },
  shotgun: { gun: true, cls: 'shotgun', name: 'Shotgun', dmg: 9, n: 7, mag: 6, rate: .55, refill: .8, spread: .24, v: 1900, w: 3, len: 34 },
  launcher: { gun: true, cls: 'launcher', name: 'Blot Launcher', dmg: 46, mag: 5, rate: .8, refill: 1.25, v: 1050, w: 6 },
};
const MELEE = ['fists', 'ruler', 'katana', 'spear', 'quill', 'sign', 'crayon'], GUNL = ['pistol', 'smg', 'rifle', 'shotgun', 'launcher'];
const LVK = [0, 1, 1.4, 1.9, 2.6], COST = [0, 450, 1600, 4000];
// Attacks by class: chain is the ground combo, then what the same button does while going up, down, in the air or at a sprint.
const ATK = {
  fists: {
    chain: [{ clip: 'jab', k: .8, pow: .25, rate: 1.5 }, { clip: 'cross', k: 1, pow: .35, rate: 1.4 }, { clip: 'knee', k: 1, pow: .5, rate: 1.3 }, { clip: 'round', k: 2, pow: 1.25, rate: 1.2, fin: 1 }],
    up: { clip: 'upper', k: 1.4, pow: .6, up: 900, rate: 1.25 }, down: { clip: 'sweep', k: 1.2, pow: .5, low: 1, rate: 1.3 }, air: { clip: 'aerial', k: 1.2, pow: .7, rate: 1.15 }, dive: { clip: 'dive', k: 1.6, pow: 1.1, dive: 1 }, dash: { clip: 'fly', k: 1.9, pow: 1.3, rate: 1.5, lunge: 620 },
  },
  blade: {
    chain: [{ clip: 'slashA', k: 1, pow: .35, rate: 1.4 }, { clip: 'slashB', k: 1.05, pow: .4, rate: 1.4, up: 180 }, { clip: 'slashA', k: 1.9, pow: 1.1, rate: 1.05, fin: 1 }],
    up: { clip: 'upper', k: 1.3, pow: .6, up: 900, rate: 1.2 }, down: { clip: 'sweep', k: 1.1, pow: .4, low: 1, rate: 1.2 }, air: { clip: 'aerial', k: 1.2, pow: .6, rate: 1.2 }, dive: { clip: 'dive', k: 1.7, pow: 1, dive: 1 }, dash: { clip: 'thrust', k: 1.7, pow: 1, rate: 1.5, lunge: 560 },
  },
  pole: {
    chain: [{ clip: 'slashA', k: .9, pow: .35, rate: 1.35 }, { clip: 'slashA', k: 1, pow: .4, rate: 1.45 }, { clip: 'slashB', k: 1.8, pow: 1.1, rate: 1.1, fin: 1 }],
    up: { clip: 'upper', k: 1.2, pow: .6, up: 900, rate: 1.15 }, down: { clip: 'sweep', k: 1.1, pow: .5, low: 1, rate: 1.15, reach: 84 }, air: { clip: 'aerial', k: 1.2, pow: .6, rate: 1.2 }, dive: { clip: 'dive', k: 1.5, pow: .9, dive: 1 }, dash: { clip: 'slashA', k: 1.7, pow: 1, rate: 1.3, lunge: 560 },
  },
  heavy: {
    chain: [{ clip: 'slashA', k: 1, pow: .9, rate: 1.35, slam: 1 }, { clip: 'slashB', k: 1.5, pow: 1.6, rate: 1.25, fin: 1, up: 320 }],
    up: { clip: 'upper', k: 1.1, pow: .9, up: 960, rate: .95 }, down: { clip: 'sweep', k: .9, pow: .7, low: 1, rate: .95 }, air: { clip: 'aerial', k: 1.1, pow: 1, rate: 1.1 }, dive: { clip: 'dive', k: 1.6, pow: 1.4, dive: 1, slam: 1 }, dash: { clip: 'slashB', k: 1.5, pow: 1.5, rate: 1.4, lunge: 480 },
  },
};
// what each level adds, as a little picture (drawn in the menu): see ui.js
const TRICKS = {
  fists: ['combo', 'launch', 'catch', 'wave'], blade: ['combo', 'cut', 'dash', 'page'], pole: ['reach', 'pogo', 'throw', 'heli'], heavy: ['slam', 'shock', 'homer', 'quake'],
  pistol: ['six', 'twin', 'bounce', 'sixth'], auto: ['spray', 'fast', 'pierce', 'splat'], shotgun: ['two', 'jump', 'fire', 'hole'], launcher: ['blot', 'hop', 'split', 'puddle'],
};
// ---- the moves you get from the big ones
const SKILLS = {
  scribble: { cost: 60, name: 'Scrawl' }, crossing: { cost: 70, name: 'Red Light' }, dragon: { cost: 100, name: 'One Stroke' }, compass: { cost: 60, name: 'Full Circle' },
  mammoth: { cost: 80, name: 'Stampede' }, archer: { cost: 70, name: 'Shooting Star' }, dad: { cost: 80, name: 'Because I Said So' }, eight: { cost: 100, name: 'Four Arms' },
};

// ---- the weapons the first drawing kit did not have ---------------------------------------------------------------
function held(x, J, b, s, L, f, t) {
  if (b.type !== 'ruler' && b.type !== 'quill' && b.type !== 'crayon') return held0(x, J, b, s, L, f, t);
  const w = J.w * D, dx = f * sin(w), dy = cos(w), lv = b.lv || 2, col = L.color; x.save(); x.translate(J.hF[0], J.hF[1]); x.transform(dx * s, dy * s, dy * f * s, -dx * f * s, 0, 0); x.lineCap = x.lineJoin = 'round';
  if (b.type === 'ruler') {
    const n = b.len + 14; x.beginPath(); x.rect(-14, -4.6, n, 9.2); x.fillStyle = ['', '#fff', '#F4D98F', '#F0C64A', '#F8C733'][lv]; x.fill(); if (lv > 2) { x.fillStyle = lv === 4 ? '#D9930A' : '#C79A2E'; x.fillRect(-14, 1.6, n, 3); } x.strokeStyle = lv === 1 ? col : '#5d430c'; x.lineWidth = lv === 1 ? .9 : 1.2; x.strokeRect(-14, -4.6, n, 9.2); x.lineWidth = .8; x.beginPath(); for (let i = 0; i < 13; i++) { x.moveTo(-10 + i * 5.6, -4.6); x.lineTo(-10 + i * 5.6, i % 4 ? -2 : .4); } x.stroke(); if (lv === 4) { x.fillStyle = '#E3262E'; x.fillRect(-14, -4.6, 7, 9.2); }
  } else if (b.type === 'quill') {
    x.strokeStyle = lv === 1 ? '#555' : '#8d6b3a'; x.lineWidth = 2; seg(x, -34, 0, b.len - 6, 0); x.fillStyle = lv === 1 ? 'transparent' : lv === 4 ? '#1E7BE0' : lv === 3 ? '#cfcac0' : '#f3efe6'; x.strokeStyle = lv === 1 ? '#444' : '#4a3414'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(6, 0); x.bezierCurveTo(-6, -13, -30, -14, -46, -4); x.bezierCurveTo(-40, 2, -46, 6, -42, 9); x.bezierCurveTo(-26, 12, -8, 9, 6, 0); x.fill(); x.stroke(); for (let i = 0; i < 6; i++) seg(x, -4 - i * 6, 0, -10 - i * 6, -7 + i * .4); path(x, [[b.len - 14, -2.6], [b.len - 4, -3.4], [b.len + 8, 0], [b.len - 4, 3.4], [b.len - 14, 2.6]], 1); x.fillStyle = lv === 4 ? '#E2AE2B' : '#2A130A'; lv === 1 ? x.stroke() : x.fill(); if (lv > 1) { x.fillStyle = '#D3121B'; circ(x, b.len + 9, 0, 1.8); x.fill(); }
  } else {
    const c = ['', '#fff', '#e58a86', '#E0302A', '#E0302A'][lv]; x.fillStyle = c; x.beginPath(); x.rect(-24, -8.5, b.len + 12, 17); x.fill(); path(x, [[b.len - 12, -7], [b.len + 6, -3], [b.len + 10, 0], [b.len + 6, 3], [b.len - 12, 7]], 1); x.fill(); x.strokeStyle = lv === 1 ? '#444' : 'rgba(0,0,0,.4)'; x.lineWidth = 1.3; x.stroke(); x.strokeRect(-24, -8.5, b.len + 12, 17); if (lv > 1) { x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(-18, -8.5, 4, 17); x.fillRect(b.len - 22, -8.5, 4, 17); } if (lv > 2) { x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(-24, -6, b.len + 12, 3); } if (lv === 4) { x.strokeStyle = '#FFD21F'; x.lineWidth = 2; x.beginPath(); for (let i = -10; i < b.len - 24; i += 3) x.lineTo(i, 2 + 3 * sin(i * .5)); x.stroke(); }
  }
  x.restore();
}
F.held = held;

// ---- hats ------------------------------------------------------------------------------------------------------------
const onHead = (x, J, a, fn) => { const dx = J.head[0] - J.neck[0], dy = J.head[1] - J.neck[1], s = a.s; x.save(); x.translate(J.head[0], J.head[1]); x.rotate(atan2(dy, dx) + PI / 2); x.scale(a.face * s, s); fn(x, HEAD); x.restore(); };
const HATS = {
  paper: x => { x.fillStyle = '#FCFBF5'; x.strokeStyle = '#111'; x.lineWidth = 1.2; path(x, [[-15, -5], [0, -21], [15, -5]], 1); x.fill(); x.stroke(); path(x, [[-17, -3], [-10, -9], [10, -9], [17, -3]], 1); x.fill(); x.stroke(); },
  stache: x => { x.fillStyle = '#5A3412'; x.beginPath(); x.moveTo(3, 3); x.quadraticCurveTo(12, 0, 15, 6); x.quadraticCurveTo(10, 8, 5, 6); x.quadraticCurveTo(0, 8, -2, 5); x.fill(); },
  bone: x => { x.strokeStyle = '#F1DDB4'; x.fillStyle = '#F1DDB4'; x.lineCap = 'round'; x.lineWidth = 3.4; seg(x, -9, -11, 9, -11); for (const a of [-10, 10]) for (const b of [-13, -9]) { circ(x, a, b, 2.4); x.fill(); } },
  crown: x => { x.fillStyle = '#FFC61A'; x.strokeStyle = '#8a5a00'; x.lineWidth = 1.2; path(x, [[-9, -7], [-11, -19], [-5, -12], [0, -21], [5, -12], [11, -19], [9, -7]], 1); x.fill(); x.stroke(); x.fillStyle = '#E3262E'; circ(x, 0, -10.5, 1.6); x.fill(); },
  cone: x => { x.fillStyle = '#F26B1D'; path(x, [[-9, -6], [-2.5, -27], [2.5, -27], [9, -6]], 1); x.fill(); x.fillStyle = '#fff'; path(x, [[-6.6, -14], [-5, -19], [5, -19], [6.6, -14]], 1); x.fill(); x.fillStyle = '#F26B1D'; x.fillRect(-14, -7, 28, 3); },
  kasa: x => { x.fillStyle = '#C9A46A'; x.strokeStyle = '#3a2a12'; x.lineWidth = 1.2; path(x, [[-22, -1], [0, -19], [22, -1]], 1); x.fill(); x.stroke(); for (const q of [-12, -5, 3, 10]) seg(x, q * .1, -18, q * 1.4, -1.5); },
  hard: x => { x.fillStyle = '#FFD84A'; x.strokeStyle = '#0E3576'; x.lineWidth = 1.2; x.beginPath(); x.arc(0, -3, 11, PI, 0); x.lineTo(16, -3); x.lineTo(16, -.6); x.lineTo(-11, -.6); x.closePath(); x.fill(); x.stroke(); },
  halo: x => { x.strokeStyle = '#FFD84A'; x.lineWidth = 2.4; x.beginPath(); x.ellipse(0, -18, 11, 3.4, 0, 0, TAU); x.stroke(); },
  beret: x => { x.fillStyle = '#7A1F2B'; x.beginPath(); x.ellipse(-3, -9, 14, 5, -.2, 0, TAU); x.fill(); seg(x, -3, -13, -2, -18); x.strokeStyle = '#7A1F2B'; x.lineWidth = 2; seg(x, -3, -12, -1, -17); },
};
const HATL = Object.keys(HATS), hat = (x, J, a, k) => { if (HATS[k]) onHead(x, J, a, HATS[k]); };

// ---- faces: only when there is something to say -------------------------------------------------------------------------
const MOODS = {
  dots: (x, c) => { circ(x, 2.4, -1, 1.5); x.fill(); circ(x, 7, -1, 1.5); x.fill(); },
  happy: x => { x.beginPath(); x.arc(2.2, 0, 2, PI, TAU); x.moveTo(9.2, 0); x.arc(7.2, 0, 2, PI, TAU); x.stroke(); },
  angry: x => { circ(x, 2.4, 0, 1.6); x.fill(); circ(x, 7, 0, 1.6); x.fill(); seg(x, -.6, -5, 4.2, -2.6); seg(x, 9.4, -4.4, 5.8, -2.6); },
  sad: x => { circ(x, 2.4, 1, 1.5); x.fill(); circ(x, 7, 1, 1.5); x.fill(); seg(x, -.6, -1.6, 3.4, -4); seg(x, 9.6, -1.6, 6.4, -4); },
  shock: x => { circ(x, 1.8, -1, 2.9); x.fill(); circ(x, 7.4, -1, 2.9); x.fill(); },
  smug: x => { x.beginPath(); x.arc(2.2, -1, 2.1, 0, PI); x.closePath(); x.fill(); x.beginPath(); x.arc(7.4, -1, 2.1, 0, PI); x.closePath(); x.fill(); seg(x, -.4, -4.6, 4.2, -4); },
  sleepy: x => { seg(x, .4, 0, 4, 0); seg(x, 5.6, 0, 8.8, 0); },
  ko: x => { for (const a of [2, 7.2]) { seg(x, a - 1.8, -2.6, a + 1.8, 1); seg(x, a + 1.8, -2.6, a - 1.8, 1); } },
  love: x => { x.fillStyle = '#FF5A7A'; for (const a of [2, 7.6]) { x.beginPath(); x.moveTo(a, 2); x.bezierCurveTo(a - 4, -1, a - 2.2, -4.4, a, -2.2); x.bezierCurveTo(a + 2.2, -4.4, a + 4, -1, a, 2); x.fill(); } },
};
const mood = (x, J, a, k) => { if (MOODS[k]) onHead(x, J, a, x => { const c = a.look.color, dark = c === '#F4F9FF' || c === '#FFF3D0' || c === '#FFFFFF'; x.fillStyle = x.strokeStyle = dark ? '#0E2A5E' : '#fff'; x.lineWidth = 1.5; x.lineCap = 'round'; x.translate(-1, 2.4); x.scale(1.06, 1.06); MOODS[k](x); }); };

// ---- a picture instead of a sentence -------------------------------------------------------------------------------------
const heart = (x, a, b, r, c = '#E3262E') => { x.fillStyle = c; x.beginPath(); x.moveTo(a, b + r); x.bezierCurveTo(a - r * 2, b - r * .3, a - r * .9, b - r * 1.6, a, b - r * .5); x.bezierCurveTo(a + r * .9, b - r * 1.6, a + r * 2, b - r * .3, a, b + r); x.fill(); };
const bubble = (x, J, a, k, w, h, draw, think, dx) => {               // k = 0..1 how far open
  const s = min(1, k * 1.15), hx = J.head[0], hy = J.head[1] - 22 * a.s, bx = hx + (dx ?? a.face * 34), by = hy - h - 26; x.save(); x.translate(bx, by + h); x.scale(s, s); x.translate(-bx, -by - h); x.fillStyle = '#fff'; x.strokeStyle = '#111'; x.lineWidth = 3; x.lineJoin = 'round';
  if (think) { x.beginPath(); const n = 9; for (let i = 0; i < n; i++) { const q = i / n * TAU; x.moveTo(bx + cos(q) * w * .42 + 24, by + h / 2 + sin(q) * h * .36); x.arc(bx + cos(q) * w * .42, by + h / 2 + sin(q) * h * .36, 24, 0, TAU); } x.stroke(); x.beginPath(); for (let i = 0; i < n; i++) { const q = i / n * TAU; x.moveTo(bx + cos(q) * w * .42 + 22, by + h / 2 + sin(q) * h * .36); x.arc(bx + cos(q) * w * .42, by + h / 2 + sin(q) * h * .36, 22.6, 0, TAU); } x.ellipse(bx, by + h / 2, w * .5, h * .46, 0, 0, TAU); x.fill(); for (const [q, r] of [[.35, 7], [.72, 4.4]]) { circ(x, lerp(bx, hx, q), lerp(by + h + 14, hy, q), r); x.fill(); x.stroke(); } }
  else { x.beginPath(); x.roundRect(bx - w / 2, by, w, h, 18); x.fill(); x.stroke(); path(x, [[bx - 11, by + h - 1], [hx + a.face * 6, hy + 2], [bx + 12, by + h - 1]]); x.fill(); x.stroke(); x.fillRect(bx - 9.6, by + h - 4.6, 20, 6); }
  x.save(); x.translate(bx, by + h / 2); draw(x); x.restore(); x.restore();
};

window.Gear = { WEAPONS, MELEE, GUNL, LVK, COST, ATK, TRICKS, SKILLS, HATS, HATL, hat, mood, MOODS, bubble, heart, held, onHead };
})();
