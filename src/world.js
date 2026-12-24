// The map: one continuous sheet of ground, everything standing on it, and what lives where. Units: one step is about 1; the hero stands about 135 tall.
(() => {
'use strict';
const { TAU, lerp, clamp, rng, EASE, wax, ribbon, curve, glow, STYLE, solve, evalClip } = window.Rig;
const { W, text, circ, seg, path, sketchy, pole, board, picto, signGo } = window.Worlds;
const { ART, SIGN, doodle, spr, ground, rough, reedS, mod, V, HAND, MONO, ROAD, FR, print, torch, gear, tower, crS } = window.Art;
const { sin, cos, abs, min, max, hypot, atan2, floor, ceil, PI, sign } = Math;

const wob = f => x => f(x) + rough(x);
const G = {
  fridge: wob(ground([[-27300, 300], [-26400, 300], [-23700, 300], [-23000, 370], [-22000, 230], [-21000, 330], [-20200, 330], [-19400, 170], [-18600, 300], [-17600, 430], [-16800, 380], [-16000, 380], [-15000, 500]])),
  notebook: wob(ground([[-15100, 500], [-14200, 580], [-13300, 500], [-12500, 600], [-11900, 600], [-11000, 600], [-10300, 520], [-9300, 440], [-8700, 360], [-7100, 360], [-6500, 500], [-5700, 640], [-4700, 640], [-3900, 600], [-2800, 600], [-2100, 540], [-1300, 600], [900, 600], [1700, 540], [2500, 620], [3300, 560], [4000, 600], [4800, 530], [5600, 610], [6500, 540], [7300, 600], [8100, 540], [8700, 470], [9100, 470]])),
  signs: ground([[8900, 470], [9600, 420], [10600, 330], [11700, 330], [12300, 250], [13400, 250], [14000, 180], [14550, 180], [15300, 170], [15800, 90], [16600, -40], [17000, -60], [20100, -60]]),
  ink: ground([[12400, 1440], [13500, 1480], [14800, 1430], [16200, 1490], [17600, 1440], [18800, 1480], [20000, 1450], [20800, 1450], [21600, 1380], [22400, 1460], [23200, 1260], [24600, 1260], [25300, 1450], [26300, 1430], [27300, 1450], [32000, 1440]]),
  blueprint: () => 1440,
  cave: ground([[-12490, 1700], [-12370, 3300], [-11200, 3300], [-10900, 3420], [-8650, 3420], [-8450, 3220], [-7600, 3080], [-6800, 3160], [-6200, 3000], [-5400, 2900], [-4600, 3000], [-3900, 2860], [-2500, 2860], [-1900, 2960], [-1200, 2860], [-400, 3020], [400, 2940], [1200, 3060], [2000, 3000], [2960, 3000], [3080, 1700]]),
  parchment: ground([[40400, 1440], [41200, 1430], [42200, 1260], [43300, 1180], [44400, 1250], [45300, 1290], [46300, 1150], [47300, 1240], [48200, 1180], [48800, 1240], [52100, 1240]]),
  blank: () => 1240,
};
const roof = ground([[-12500, 2300], [-11900, 2300], [-11000, 2260], [-10500, 2040], [-9100, 2040], [-8600, 2520], [-7600, 2440], [-6800, 2360], [-6200, 2220], [-5400, 2180], [-4600, 2380], [-3900, 2260], [-2600, 2260], [-2000, 2400], [-1200, 2220], [-400, 2480], [400, 2280], [1200, 2380], [2000, 2280], [3100, 2360]]);
const SKY = -5900, DEEP = 2800, BURN = [-3420, -3120], FLUE = [-11640, -11360];
const TWR = { x0: 33600, x1: 38700, dx: 300, y0: 1440, dy: 330, n: 18, skip: [15, 16] };
// painted in this order: later sheets lie on top of earlier ones
const REG = [
  { k: 'stars', art: 'stars', L: -28000, R: 61000, T: -15000, B: SKY + 40, grav: .56 },
  { k: 'cave', art: 'cave', L: -14600, R: 5200, T: 1560, B: 4400, h: G.cave, ceil: roof, chutes: [BURN, FLUE], holes: [], dark: true },
  { k: 'fridge', art: 'fridge', L: -28000, R: -15000, T: SKY, B: DEEP, h: G.fridge, holes: [], ride: true },
  { k: 'notebook', art: 'notebook', L: -15000, R: 9000, T: SKY, B: 1600, h: G.notebook, holes: [BURN, FLUE], ride: true },
  { k: 'signs', art: 'signs', L: 9000, R: 20000, T: SKY, B: DEEP, h: G.signs, holes: [[12900, 13260], [14600, 15240]], deck: 12500, ride: true },
  { k: 'ink', art: 'ink', L: 12500, R: 20000, T: 950, B: DEEP, h: G.ink, holes: [], ride: true, low: true },
  { k: 'ink', art: 'ink', L: 20000, R: 32000, T: SKY, B: DEEP, h: G.ink, holes: [], ride: true },
  { k: 'vista', art: 'vista', L: 32000, R: 40500, T: SKY, B: -4210, tw: TWR, h: null, holes: [] },
  { k: 'blueprint', art: 'blueprint', L: 32000, R: 40500, T: -4250, B: DEEP, h: G.blueprint, holes: [], tw: TWR, ride: true },
  { k: 'parchment', art: 'parchment', L: 40500, R: 52000, T: SKY, B: DEEP, h: G.parchment, holes: [[43700, 44180], [47420, 47800]], ride: true },
  { k: 'blank', art: 'blank', L: 52000, R: 61000, T: SKY, B: DEEP, h: G.blank, holes: [], ride: true },
];
const BOUND = [-27000, 60000], bottom = (x, y) => (y > 8000 ? 11200 : y > 1700 && x > -14600 && x < 5200 ? 4600 : x > 40500 && x < 52000 ? 1950 : 3000);                                  // below this you have fallen off the page
const regAt = (x, y) => { let r = null; for (const q of REG) if (x >= q.L && x < q.R && y >= q.T && y < q.B) r = q; return r || REG[0]; };
const inHole = (list, x) => { if (list) for (const g of list) if (x > g[0] && x < g[1]) return true; return false; };
// is this point inside something solid?
const solid = (x, y) => {
  if (x < BOUND[0] || x > BOUND[1]) return true; for (const r of REG) { if (x < r.L || x >= r.R || y < r.T || y >= r.B) continue; if (r.ceil && y < r.ceil(x) && !inHole(r.chutes, x)) return true; if (r.h && !inHole(r.holes, x)) { const g = r.h(x); if (y > g + .5 && !(r.deck && x > r.deck && y > g + 130)) return true; } }
  for (const b of near(BOX, x)) if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return true; for (const b of GATES) if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return true; return false;
};
// the surface under a point; anything up to `up` above the feet still counts, so small steps and slopes are walked over
const floorAt = (x, y, up = 30, thru = false) => {
  let f = 9e5; for (const r of REG) { if (!r.h || x < r.L || x >= r.R || inHole(r.holes, x)) continue; const g = r.h(x); if (g >= y - up && g < f && g >= r.T && g < r.B) f = g; }
  for (const b of near(BOX, x)) if (x > b[0] && x < b[2] && b[1] >= y - up && b[1] < f) f = b[1];
  for (const b of GATES) if (x > b[0] && x < b[2] && b[1] >= y - up && b[1] < f) f = b[1];
  if (thru !== true) { for (const p of near(PLATS, x)) if (x > p[0] && x < p[1] && p[2] >= y - min(up, 12) && p[2] < f) f = p[2]; if (!thru) for (const p of STEPS) if (x > p[0] && x < p[1] && p[2] >= y - min(up, 12) && p[2] < f) f = p[2]; } return f;
};
// feet that have sunk into the ground (a slope rose under a jump, a box corner): where they ought to be
const lift = (x, y) => { for (const r of REG) { if (!r.h || x < r.L || x >= r.R || y < r.T || y >= r.B || inHole(r.holes, x)) continue; const g = r.h(x); if (y > g && y - g < (r.deck && x > r.deck ? 126 : 420)) return g; } for (const b of near(BOX, x)) if (x > b[0] && x < b[2] && y > b[1] && y - b[1] < 56) return b[1]; return null; };
const platAt = (x, y) => near(PLATS, x).find(p => x > p[0] && x < p[1] && abs(p[2] - y) < 8) || STEPS.find(p => x > p[0] && x < p[1] && abs(p[2] - y) < 8);

// ---- things to stand on ------------------------------------------------------------------------------------
const PLATS = [], BOX = [], DECO = [], PINS = [], CHESTS = [], CAMPS = [], MOVERS = [], DOORS = [], DEMIS = {};
// what an arena adds while a fight is on: walls [x0, y0, x1, y1] and steps [a, b, y, kind]
const GATES = [], STEPS = [];
const idx = new Map(); const near = (L, x) => { let m = idx.get(L); if (!m) { m = new Map(); for (const p of L) { const b = L === BOX ? p[2] : p[1]; for (let k = floor(p[0] / 1000); k <= floor(b / 1000); k++) { if (!m.has(k)) m.set(k, []); m.get(k).push(p); } } idx.set(L, m); } return m.get(floor(x / 1000)) || []; };
const plat = (a, b, y, kind, o) => { const p = [a, b, y, kind, o]; PLATS.push(p); return p; };
const deco = (k, x, o = {}) => DECO.push({ k, x, ...o });
const pinN = (id, x, y) => PINS.push({ id, x, y: y ?? floorAt(x, -5000) });
const chest = (id, x, y, item) => CHESTS.push({ id, x, y, item });
const camp = (x, list, o = {}) => CAMPS.push({ id: CAMPS.length, x, y: o.y ?? null, list, ...o });
const g = G;

// Loose Leaf
plat(2230, 2690, 440, 'pencil'); plat(2760, 3020, 330, 'ruler'); plat(-2000, -1540, 380, 'pencil'); plat(-5450, -4950, 460, 'pencil'); plat(-4880, -4500, 330, 'ruler'); plat(-13250, -12790, 330, 'pencil'); plat(6200, 6660, 370, 'pencil'); plat(4350, 4700, 380, 'ruler');
const castle = (x, y, z) => { deco('castle', x, { y, z }); const o = x - 180 * z; plat(o + 27 * z, o + 95 * z, y - 250 * z, 'none'); plat(o + 140 * z, o + 222 * z, y - 190 * z, 'none'); plat(o + 267 * z, o + 336 * z, y - 224 * z, 'none'); plat(o + 92 * z, o + 140 * z, y - 130 * z, 'none'); plat(o + 222 * z, o + 268 * z, y - 130 * z, 'none'); };
castle(-7900, 366, 2.6); castle(-10500, 545, 1.7); castle(8350, 530, 2);
for (const [i, y] of [840, 1090, 1340, 1590, 1840, 2090].entries()) plat(i % 2 ? BURN[1] - 120 : BURN[0], i % 2 ? BURN[1] : BURN[0] + 120, y, 'stub', i % 2);
for (let i = 0; i < 11; i++) plat(i % 2 ? FLUE[1] - 120 : FLUE[0], i % 2 ? FLUE[1] : FLUE[0] + 120, 820 + i * 215, 'stub', i % 2);
// First Draft
plat(-6060, -5700, 2760, 'ledge'); plat(-5500, -5180, 2620, 'ledge'); plat(-1900, -1560, 2720, 'ledge'); plat(-900, -560, 2700, 'ledge'); plat(-420, -120, 2790, 'ledge'); plat(700, 1040, 2720, 'ledge'); plat(1150, 1420, 2600, 'ledge'); plat(-7500, -7180, 2840, 'ledge'); plat(-3420, -3120, 2640, 'none');
// Right of Way
plat(10150, 10620, 130, 'gantry', 0); plat(11900, 12200, 70, 'gantry', 2); plat(13950, 14420, -30, 'gantry', 1); plat(14700, 14900, 130, 'sign', 0); plat(14960, 15140, 90, 'sign', 1); plat(15900, 16250, -150, 'gantry', 2); plat(12960, 13200, 520, 'sign', 2); plat(13020, 13250, 780, 'sign', 0); plat(12915, 13120, 1030, 'sign', 1); plat(13040, 13250, 1260, 'sign', 2); plat(14700, 14920, 440, 'sign', 1); plat(14930, 15180, 700, 'sign', 0); plat(14660, 14880, 960, 'sign', 2); plat(14900, 15120, 1210, 'sign', 1);
// Wet Ink
const pagoda = (x, y, z) => { deco('pagoda', x, { y, z }); for (let i = 0; i < 5; i++) { const w = 150 - i * 22; plat(x - w * .7 * z, x + w * .7 * z, y - (i * 52 + 56) * z, 'none'); } };
pagoda(23900, 1262, 3.2); plat(21900, 22260, 1240, 'bridge'); plat(25550, 26000, 1230, 'bridge'); plat(26150, 26480, 1090, 'bridge'); plat(16300, 16700, 1280, 'bridge'); plat(16850, 17150, 1130, 'bridge');
// Site Plan: eighteen floors, some of them finished
const hole = (f, i) => f < 14 && ((f * 7 + i * 11) % 13 === 3 || (f * 5 + i * 3) % 17 === 6);
for (let f = 0; f < TWR.n; f++) { if (TWR.skip.includes(f)) continue; const y = TWR.y0 - (f + 1) * TWR.dy; let a = null; for (let i = -1; i <= 18; i++) { const q = TWR.x0 + i * 300, on = i < 18 && !(hole(f, i) && i > 0 && i < 16); if (on && a === null) a = i < 0 ? TWR.x0 - 60 : q; if (!on && a !== null) { plat(a, min(q, TWR.x1 + 60), y, 'beam'); a = null; } } }
for (let i = 0; i < 4; i++) plat(33320 + (i % 2) * 60, 33520 + (i % 2) * 20, -3740 - i * 230, 'beam');
for (let i = 0; i < 4; i++) plat(38800, 38990 - (i % 2) * 40, -3740 - i * 230, 'beam');
// Connect the Dots
const starPath = (x, y, n, sd, dx, dy) => { const r = rng(sd); for (let i = 0; i < n; i++) { const w = 190 + r() * 210; plat(x - w / 2, x + w / 2, y, 'line', i + sd); x += dx * (.75 + r() * .5); y -= dy * (.7 + r() * .6); } return [x, y]; };
starPath(36300, -4820, 5, 5, 60, 250); plat(36150, 37150, -6150, 'line', 40); starPath(37400, -6420, 9, 9, 440, 230); plat(41000, 41900, -8560, 'line', 41); starPath(41800, -8840, 8, 12, 60, 300); plat(41000, 41900, -11150, 'line', 42); plat(42300, 45600, -11300, 'line', 43); starPath(35900, -6500, 8, 21, -480, 200); plat(31300, 32100, -8250, 'line', 44); starPath(42300, -8500, 5, 31, 430, 130);
// The Fridge
plat(-17500, -17050, 210, 'crayon', 0); plat(-19900, -19450, 0, 'crayon', 1); plat(-21450, -21000, 130, 'crayon', 2); plat(-22700, -22330, 80, 'crayon', 3); plat(-18900, -18550, -190, 'puff'); plat(-18420, -18120, -400, 'puff'); plat(-18900, -18560, -620, 'puff'); plat(-19420, -19080, -830, 'puff'); plat(-20000, -19560, -1040, 'puff'); plat(-22000, -21700, -90, 'puff'); plat(-21560, -21260, -300, 'puff');
// Old Master
plat(41700, 42050, 1130, 'plank'); plat(43560, 43900, 1090, 'plank'); plat(45700, 46100, 1060, 'plank'); plat(46500, 46900, 930, 'plank'); plat(46900, 47300, 760, 'plank'); plat(42700, 43050, 980, 'plank'); plat(45100, 45500, 900, 'plank'); plat(44520, 44900, 760, 'plank');

// ---- things that move, all driven by the shared clock ----------------------------------------------------------
const saw = (t, up, hold, down, wait) => { t = mod(t, up + hold + down + wait); return t < up ? EASE.S(t / up) : t < up + hold ? 1 : t < up + hold + down ? 1 - EASE.S((t - up - hold) / down) : 0; };
const mover = o => { MOVERS.push(o); return o; };
mover({ k: 'hook', id: 0, x: 33150, top: -4250, at: t => [33150 + sin(t * 1.7) * 14, lerp(1270, -1990, saw(t, 7.5, 2, 5, 2))] });
mover({ k: 'hook', id: 1, x: 39080, top: -4250, at: t => [39080 + sin(t * 1.5) * 14, lerp(-1990, -3640, saw(t + 5, 4.5, 2, 3.5, 2))] });
mover({ k: 'lift', id: 2, x: -20360, w: 110, at: t => [-20360, lerp(280, -980, saw(t, 6, 2, 5, 2))] });
mover({ k: 'gear', id: 3, x: 43940, y: 1420, R: 330, n: 6, w: .32, at: t => [43940, 1420] });
mover({ k: 'gear', id: 4, x: 47610, y: 1290, R: 270, n: 5, w: -.38, at: t => [47610, 1290] });
for (const [i, x, y] of [[5, 35200, -210], [6, 37000, -1530], [7, 34700, -2520]]) mover({ k: 'ball', id: i, x, y: y - 330 + 28, L: 210, R: 44, at: t => { const a = 1.05 * sin(t * 1.9 + i); return [x + sin(a) * 210, y - 302 + cos(a) * 210]; } });
mover({ k: 'lift', id: 8, x: 40100, w: 100, star: true, at: t => [40100 + 260 * sin(t * .4), -9300 + 700 * cos(t * .4)] });
const SPRINGS = [-16500, -18200, -19000, -21700, -22200, -24000].map(x => ({ x, t: 9 }));

// ---- rest points ---------------------------------------------------------------------------------------------
for (const [id, x, y] of [['n0', 480], ['n1', 3380], ['n2', -6250], ['n3', -13700], ['n4', 7900], ['c0', -2750, 2860], ['c1', -8250, null], ['f0', -16250], ['f1', -20650], ['f2', -23350], ['s0', 9750], ['s1', 13650], ['s2', 16750], ['u0', 18500, null], ['i0', 20750], ['i1', 24450], ['i2', 27250], ['b0', 32450], ['b1', 34050, -1860], ['b2', 38300, -3180], ['v0', 34350, -4500], ['t0', 36850, -6150], ['t1', 41300, -11150], ['m0', 41200], ['m1', 45250], ['m2', 48250], ['e0', 52500]]) pinN(id, x, id === 'c1' ? g.cave(x) : id === 'u0' ? g.ink(x) : id === 'v0' ? -4500 : y);

// ---- what there is to find --------------------------------------------------------------------------------------
// Nothing here is a weapon: those have owners. An eraser opens one scribbled-over door (rooms.js); there are two more erasers than doors. sup:t is a roll of tape, sup:b is bullets, sup:tb is both.
chest('sup1', 2900, 330, 'sup:b'); chest('er1', -1770, 380, 'eraser'); chest('er2', 4520, 380, 'eraser'); chest('er3', -13020, 330, 'eraser'); chest('tape1', 8360, 530 - 380, 'tape'); chest('lead1', -10760, 545 - 425, 'lead'); chest('hatp', -4700, 330, 'hat:paper'); chest('hats', 6450, 370, 'hat:stache'); chest('sup2', -5200, 460, 'sup:t'); chest('sup3', -8130, 28, 'sup:tb');
chest('ink1', 2550, null, 'ink:400'); chest('lead2', 1300, 2600, 'lead'); chest('er4', -5340, 2620, 'eraser'); chest('hatb', -12100, null, 'hat:bone'); chest('sup4', -730, 2700, 'sup:t'); chest('sup5', -7340, 2840, 'sup:tb');
chest('er5', -21240, 130, 'eraser'); chest('er6', -18730, -620, 'eraser'); chest('lead3', -21420, -300, 'lead'); chest('hatc', -19700, 0, 'hat:crown'); chest('ink2', -26650, null, 'ink:500'); chest('sup6', -17280, 210, 'sup:t'); chest('sup7', -21850, -90, 'sup:tb');
chest('er7', 16090, -150, 'eraser'); chest('hatk', 14350, -30, 'hat:cone'); chest('lead4', 14760, 960, 'lead'); chest('glide', 19650, null, 'glide'); chest('tape2', 12050, 70, 'tape'); chest('sup8', 10400, 130, 'sup:b'); chest('sup9', 15060, 700, 'sup:t');
chest('er8', 17050, 1130, 'eraser'); chest('tape3', 13350, null, 'tape'); chest('lead5', 26380, 1090, 'lead'); chest('hatw', 31300, null, 'hat:kasa'); chest('sup10', 22080, 1240, 'sup:tb'); chest('sup11', 25760, 1230, 'sup:b');
chest('er9', 38450, -1530, 'eraser'); chest('hath', 34300, -2850, 'hat:hard'); chest('lead6', 34050, -1200, 'lead'); chest('tape4', 36100, -2520, 'tape'); chest('nailer', 35300, -4500, 'ink:900'); chest('sup12', 36900, -870, 'sup:tb'); chest('sup13', 34500, -2190, 'sup:b');
chest('er10', 41150, -8560, 'eraser'); chest('hato', 36950, -6150, 'hat:halo'); chest('er11', 45300, 900, 'eraser'); chest('hatr', 44700, 760, 'hat:beret'); chest('lead7', 42900, 980, 'lead'); chest('sup14', 46700, 930, 'sup:tb'); chest('sup15', 41880, 1130, 'sup:t'); chest('er12', 53400, null, 'eraser');
for (const c of CHESTS) if (c.y === null) c.y = c.id === 'ink1' || c.id === 'hatb' ? g.cave(c.x) : floorAt(c.x, c.id === 'tape3' ? 950 : -3000);

// ---- who lives where ---------------------------------------------------------------------------------------------
const R0 = rng(77), pick = a => a[floor(R0() * a.length)];
// few of them, and room to breathe in between: a heavy one counts for two, and no group weighs more than three
const HEAVY = ['brute', 'bull', 'tato', 'shog', 'fore', 'quad', 'no'], few = L => { let n = 0; return L.filter(k => (n += HEAVY.includes(k) ? 2 : ['plane', 'bat', 'bee', 'crow', 'comet', 'orni'].includes(k) ? .7 : 1.3) <= 3.1); };
const along = (x0, x1, step, mk, o = {}) => { step *= 1.85; for (let x = x0; x <= x1; x += step * (.8 + R0() * .4)) { if (PINS.some(p => abs(p.x - x) < 420 && (!o.y || abs(p.y - o.y(x)) < 500)) || CHESTS.some(p => false)) { x += 260; } camp(x, mk(x), { ...o, y: o.y ? o.y(x) : null }); } };
camp(1500, ['dood']); camp(2300, ['dood', 'dood']); camp(-1150, ['dood', 'dood']); camp(-2500, ['dood', 'plane', 'plane']); camp(-7900, ['brute', 'dood', 'dood']); camp(-7898, ['dood', 'plane', 'plane'], { y: 366 - 494 });
along(-5900, -4000, 700, () => pick([['dood', 'dood', 'plane'], ['dood', 'dood', 'dood'], ['brute', 'dood']])); along(-10100, -9100, 800, () => ['dood', 'dood', 'plane', 'dood']); along(-14600, -12100, 900, () => pick([['dood', 'dood', 'plane'], ['brute', 'plane'], ['dood', 'dood', 'dood', 'dood']])); camp(8500, ['dood', 'brute']);
along(-7900, -3800, 760, () => pick([['hunt', 'hunt'], ['hunt', 'bat', 'bat'], ['bull'], ['hunt', 'hunt', 'bat'], ['bull', 'hunt']]), { y: g.cave }); along(-2100, 2300, 760, () => pick([['hunt', 'bat'], ['hunt', 'hunt'], ['bull'], ['bat', 'bat', 'hunt']]), { y: g.cave });
along(-22600, -16900, 800, () => pick([['hug', 'hug'], ['hug', 'bee', 'bee'], ['tato', 'hug'], ['hug', 'hug', 'bee'], ['tato', 'tato']]));
along(10250, 16300, 700, x => pick([['walk', 'walk'], ['wet', 'walk'], ['no', 'walk'], ['wet', 'wet'], ['walk', 'walk', 'walk'], ['no', 'wet', 'walk']]));
along(13900, 19700, 800, () => pick([['ron', 'ron'], ['crow', 'crow', 'ron'], ['ron', 'bowm'], ['crow', 'ron', 'ron']]), { y: g.ink }); along(21400, 26900, 720, () => pick([['ron', 'ron', 'ron'], ['ron', 'bowm'], ['ron', 'ron', 'crow'], ['bowm', 'bowm', 'ron'], ['shog', 'ron']])); camp(31200, ['ron', 'bowm', 'crow']);
for (let f = 0; f < 14; f++) { const y = TWR.y0 - (f + 1) * 330, n = f % 3 === 1 ? 0 : 1; for (let k = 0; k < n; k++) { let x = 34300 + ((f * 1370 + k * 2100) % 3900); for (let t = 0; t < 20 && !platAt(x, y); t++) x += 60; if (platAt(x, y) && !PINS.some(p => abs(p.x - x) < 500 && abs(p.y - y) < 60)) camp(x, [['hard', 'hard'], ['nail', 'hard'], ['nail', 'nail'], ['hard', 'hard', 'nail'], ['fore', 'nail']][(f * 3 + k) % 5], { y }); } } camp(35700, ['hard', 'nail'], { y: 1440 }); camp(39700, ['fore', 'nail'], { y: 1440 }); camp(36900, ['nail', 'fore'], { y: -4500 });
let odd = 0; for (const p of PLATS) if (p[3] === 'line' && odd++ % 2 && p[1] - p[0] > 330 && p[1] - p[0] < 1000 && !PINS.some(q => q.x > p[0] - 50 && q.x < p[1] + 50 && abs(q.y - p[2]) < 90)) camp((p[0] + p[1]) / 2, R0() < .5 ? ['twin', 'comet'] : ['twin', 'twin'], { y: p[2] }); camp(41500, ['twin', 'twin'], { y: -8560 });
along(41900, 47900, 740, () => pick([['guard', 'guard'], ['guard', 'orni'], ['quad'], ['guard', 'orni', 'orni'], ['quad', 'guard']]));
for (const c of CAMPS) c.list = few(c.list);
for (const c of CAMPS) if (c.y === null) c.y = floorAt(c.x, c.x > 12500 && c.x < 20000 ? -2000 : -4000);
CAMPS.forEach(c => { for (const h of [[-3420, -3120], [-11640, -11360], [12900, 13260], [14600, 15240], [43700, 44180], [47420, 47800]]) if (c.x > h[0] - 80 && c.x < h[1] + 80 && c.y < 1500) c.x = h[0] - 260; });
for (const c of CAMPS) { const f = floorAt(c.x, c.y - 60, 0); if (abs(f - c.y) > 6 && f < 8e5) c.y = f; }

// where the big ones wait. a = the arena: once the introduction is over it closes at both ends and stays closed. up = how high it goes, home = where they start, gate = what the walls are made of
const BOSSES = {
  scribble: { a: [5330, 7130], up: 1000, y: 600, home: 6500, art: 'notebook', name: 'The Scribble', ink: 900, gate: 'scribble' },
  crossing: { a: [17350, 19250], up: 900, y: -60, home: 18700, art: 'signs', name: 'The Crossing Guard', ink: 1200, gate: 'barrier' },
  dragon: { a: [28100, 30300], up: 1100, y: 1450, home: 29600, art: 'ink', name: 'One Stroke', ink: 1600, gate: 'brush', steps: [[28240, 28620, 1200, 'bridge0'], [29780, 30160, 1200, 'bridge0'], [28960, 29440, 1010, 'bridge0']] },
  compass: { a: [35350, 37250], up: 960, y: -3510, home: 36500, art: 'blueprint', name: 'The Compass', ink: 1900, gate: 'measure', steps: [[35400, 35680, -3740, 'beam0'], [36920, 37200, -3740, 'beam0']] },
  mammoth: { a: [-10780, -8780], up: 1300, y: 3420, home: -9500, art: 'cave', name: 'The Mammoth', ink: 1200, gate: 'rock', steps: [[-10780, -10600, 3150, 'ledge'], [-8960, -8780, 3150, 'ledge']] },
  archer: { a: [42950, 45250], up: 1300, y: -11300, home: 44700, art: 'stars', name: 'The Archer', ink: 2400, gate: 'orbit', steps: [[43060, 43330, -11610, 'line'], [44870, 45140, -11610, 'line'], [43960, 44240, -11860, 'line']] },
  dad: { a: [-26250, -24050], up: 1100, y: 300, home: -24500, art: 'fridge', name: 'My Dad', ink: 1500, gate: 'magnet', steps: [[-25330, -24970, 60, 'crayon']] },
  eight: { a: [49150, 51350], up: 1100, y: 1240, home: 50700, art: 'parchment', name: 'Eight Limbs', ink: 2600, gate: 'frame', steps: [[49170, 49470, 990, 'plank0'], [51030, 51330, 990, 'plank0']] },
  original: { a: [54850, 57150], up: 1200, y: 1240, home: 56500, art: 'blank', name: '', ink: 0, gate: 'torn' },
};
const foe = k => BOSSES[k] || DEMIS[k];

// ---- drawing the furniture ------------------------------------------------------------------------------------------
const bigPencil = (x, a, b, y) => { const h = 30, m = a + 60; x.fillStyle = 'rgba(60,50,30,.15)'; x.fillRect(a + 40, y + h, b - a - 40, 9); x.fillStyle = '#F6B81A'; x.fillRect(m, y, b - 70 - m, h); x.fillStyle = '#FFD35A'; x.fillRect(m, y, b - 70 - m, 8); x.fillStyle = '#D9930A'; x.fillRect(m, y + 21, b - 70 - m, 9); x.fillStyle = '#EBCB9B'; path(x, [[m, y], [a, y + 15], [m, y + 30]], 1); x.fill(); x.fillStyle = '#2A2A2A'; path(x, [[a, y + 15], [a + 17, y + 10.6], [a + 17, y + 19.4]], 1); x.fill(); x.fillStyle = '#B9C0C5'; x.fillRect(b - 70, y - 1, 34, h + 2); x.fillStyle = '#8E979D'; for (const q of [6, 14, 22]) x.fillRect(b - 70 + q, y - 1, 3, h + 2); x.fillStyle = '#EC8086'; x.beginPath(); x.roundRect(b - 36, y, 36, h, [0, 9, 9, 0]); x.fill(); };
const CR = ['#E0302A', '#2F8FE0', '#8E44C9', '#58B947'];
const PLAT = {
  none() {},
  pencil: (x, p) => bigPencil(x, p[0], p[1], p[2]),
  ruler: (x, p) => { const [a, b, y] = p; x.fillStyle = 'rgba(60,50,30,.15)'; x.fillRect(a + 6, y + 26, b - a, 8); x.fillStyle = '#F0D79A'; x.fillRect(a, y, b - a, 26); x.strokeStyle = '#8A6A24'; x.lineWidth = 2; x.strokeRect(a, y, b - a, 26); x.lineWidth = 1.4; x.beginPath(); for (let i = 10, k = 0; i < b - a; i += 10, k++) { x.moveTo(a + i, y); x.lineTo(a + i, y + (k % 5 === 4 ? 13 : 7)); } x.stroke(); },
  stub: (x, p) => { const [a, b, y, , right] = p; x.fillStyle = y > 1560 ? '#3A1B0D' : '#5a4632'; x.beginPath(); x.moveTo(right ? b + 30 : a - 30, y); x.lineTo(right ? a : b, y); x.quadraticCurveTo(right ? a + 20 : b - 20, y + 30, right ? b + 30 : a - 30, y + 58); x.fill(); x.strokeStyle = '#1d120a'; x.lineWidth = 3.4; seg(x, right ? b + 20 : a - 20, y, right ? a : b, y); },
  ledge: (x, p) => { const [a, b, y] = p; x.fillStyle = '#2B130A'; x.beginPath(); x.moveTo(a, y); x.lineTo(b, y); x.quadraticCurveTo(b - 20, y + 34, (a + b) / 2 + 30, y + 46); x.quadraticCurveTo(a + 30, y + 52, a, y); x.fill(); x.strokeStyle = '#7A3A1C'; x.lineWidth = 3; seg(x, a, y, b, y); },
  gantry: (x, p) => { const [a, b, y, , k] = p, c = spr('gantry' + k + '_' + (b - a), b - a + 30, 170, (x, w) => { const W0 = b - a; board(x, 8, 4, W0 - 4, 126, k === 2 ? '#0B4EA2' : '#006B4F', '#fff', 14); const T = [['Last Exit', 'Everyone else'], ['Up', 'Obviously'], ['Rest', '1 naps']][k]; text(x, T[0], 34, 62, ROAD(40), '#fff'); text(x, T[1], 34, 100, ROAD(25, 600), '#fff'); x.strokeStyle = '#fff'; x.lineWidth = 11; x.lineJoin = 'miter'; if (k < 2) { seg(x, W0 - 86, 98, W0 - 42, 46); path(x, [[W0 - 72, 40], [W0 - 36, 39], [W0 - 38, 76]]); x.stroke(); } }); const gy = G.signs((a + b) / 2); pole(x, a + 40, y + 60, gy + 4); pole(x, b - 40, y + 60, gy + 4); x.drawImage(c, a - 4, y - 4, b - a + 30, 170); },
  sign: (x, p) => { const [a, b, y, , k] = p, w = b - a; x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(a + 6, y + 8, w, 44); x.fillStyle = ['#0E0E0E', '#F26B1D', '#fff'][k]; x.beginPath(); x.roundRect(a, y, w, 46, 8); x.fill(); x.strokeStyle = ['#FFC814', '#0E0E0E', '#0E0E0E'][k]; x.lineWidth = 4; x.beginPath(); x.roundRect(a + 6, y + 6, w - 12, 34, 5); x.stroke(); x.fillStyle = x.strokeStyle; for (let i = 0; i < 4; i++) { const q = a + w * .2 + i * w * .19; path(x, [[q - 9, y + 31], [q, y + 15], [q + 9, y + 31], [q + 3, y + 31], [q, y + 25], [q - 3, y + 31]], 1); x.fill(); } },
  bridge: (x, p) => { const [a, b, y] = p; x.strokeStyle = '#0D0C0C'; x.lineCap = 'round'; x.lineWidth = 9; seg(x, a, y + 5, b, y + 5); x.lineWidth = 3; for (let q = a + 20; q < b; q += 34) seg(x, q, y + 4, q - 3, y + 20); x.lineWidth = 7; const gy = G.ink; for (const q of [a + 34, b - 34]) seg(x, q, y + 5, q + (q < (a + b) / 2 ? -10 : 10), gy(q) + 10); x.lineWidth = 3; seg(x, a + 34, y + 70, b - 34, y + 40); },
  beam: (x, p, sc) => { const [a, b, y] = p, B = spr('beam', 300, 28, beamS); const A0 = sc.view[0], B0 = sc.view[1]; for (let q = a; q < b - 1; q += 300) { if (q > B0 || q + 300 < A0) continue; const w = min(300, b - q); x.drawImage(B, 0, 0, B.width * w / 300, B.height, q, y, w, 28); } },
  line: (x, p, sc, t) => { const [a, b, y, , sd] = p, n = max(2, floor((b - a) / 110)), u = clamp(p.seen === undefined ? 0 : (t - p.seen) * 1.6); if (p.seen === undefined) p.seen = t; x.strokeStyle = '#FFE9B8'; x.lineWidth = 3.4; x.lineCap = 'round'; seg(x, a, y, lerp(a, b, u), y); x.lineWidth = 1.2; x.globalAlpha = .7; for (let k = 0; k < n; k++) { const q = lerp(a, b, (k + .5) / n); if ((k + 1) / n > u + .01) break; const d = 22 + 14 * abs(sin(k * 2.3 + sd)); seg(x, lerp(a, b, k / n), y, q, y + d); seg(x, q, y + d, lerp(a, b, (k + 1) / n), y); circ(x, q, y + d, 2.4); x.fillStyle = '#fff'; x.fill(); } x.globalAlpha = 1; for (const q of [a, b]) { const R = 24 + 5 * sin(t * 4 + q); x.drawImage(glow('#FFD778'), q - R, y - R, R * 2, R * 2); x.fillStyle = '#fff'; circ(x, q, y, 4.6); x.fill(); } },
  crayon: (x, p) => { const [a, b, y, , k] = p, c = CR[k]; x.fillStyle = 'rgba(0,0,0,.1)'; x.fillRect(a + 20, y + 40, b - a - 20, 8); x.fillStyle = c; x.fillRect(a + 56, y, b - a - 56, 40); path(x, [[a + 58, y + 5], [a + 12, y + 13], [a, y + 20], [a + 12, y + 27], [a + 58, y + 35]], 1); x.fill(); x.fillStyle = 'rgba(0,0,0,.24)'; x.fillRect(a + 70, y, 12, 40); x.fillRect(b - 24, y, 12, 40); x.fillStyle = 'rgba(255,255,255,.28)'; x.fillRect(a + 56, y + 4, b - a - 56, 7); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 2; x.beginPath(); for (let i = a + 96; i < b - 40; i += 8) x.lineTo(i, y + 24 + 5 * sin(i * .16)); x.stroke(); },
  puff: (x, p) => { const w = p[1] - p[0]; x.drawImage(spr('puff' + w, w + 60, 120, x => { x.fillStyle = '#fff'; x.beginPath(); const n = 6; for (let i = 0; i < n; i++) x.arc(46 + i * (w - 32) / (n - 1), 54 - sin(i / (n - 1) * PI) * 12, w / n * .62, PI, TAU); x.lineTo(w + 20, 74); x.lineTo(20, 74); x.closePath(); x.fill(); x.lineCap = 'round'; x.strokeStyle = wax('#58B4EE', .8, 2); x.lineWidth = 8; x.stroke(); x.lineWidth = 3; x.strokeStyle = '#58B4EE'; x.beginPath(); x.arc(w / 2 + 30, 56, 9, .3, PI - .3); x.stroke(); for (const q of [-14, 14]) { circ(x, w / 2 + 30 + q, 50, 2.6); x.fillStyle = '#58B4EE'; x.fill(); } }), p[0] - 30, p[2] - 26, w + 60, 120); },
  bridge0: (x, p) => { const [a, b, y] = p; x.strokeStyle = '#0D0C0C'; x.lineCap = 'round'; x.lineWidth = 12; x.beginPath(); x.moveTo(a, y + 6); x.quadraticCurveTo((a + b) / 2, y + 1, b, y + 6); x.stroke(); x.lineWidth = 3; for (let q = a + 24; q < b - 8; q += 34) seg(x, q, y + 6, q - 4, y + 24); x.lineWidth = 5; for (const q of [a + 26, b - 26]) seg(x, q, y + 4, q, y - 900); },
  beam0: (x, p) => { const [a, b, y] = p; x.drawImage(spr('beam', 300, 28, beamS), 0, 0, (b - a) * 1.3, 28 * 1.3, a, y, b - a, 28); x.strokeStyle = BP; x.lineWidth = 2.4; for (const q of [a + 20, b - 20]) seg(x, q, y, q, y - 900); },
  plank0: (x, p) => { const [a, b, y] = p; x.strokeStyle = '#4A2410'; x.fillStyle = '#C9A76B'; x.lineWidth = 2.4; x.fillRect(a, y, b - a, 18); x.strokeRect(a, y, b - a, 18); x.lineWidth = 1.2; for (let q = a + 60; q < b; q += 60) seg(x, q, y, q, y + 18); x.lineWidth = 3; seg(x, a + 20, y + 18, a + 70, y + 74); seg(x, b - 20, y + 18, b - 70, y + 74); },
  plank: (x, p) => { const [a, b, y] = p, gy = G.parchment; x.strokeStyle = '#4A2410'; x.fillStyle = '#C9A76B'; x.lineWidth = 2.4; x.fillRect(a, y, b - a, 18); x.strokeRect(a, y, b - a, 18); x.lineWidth = 1.2; for (let q = a + 60; q < b; q += 60) seg(x, q, y, q, y + 18); x.lineWidth = 3; for (const q of [a + 30, b - 30]) { const m = (a + b) / 2, e = min(y + 520, gy(q)); seg(x, q, y + 18, q, e); seg(x, q, y + 90, q + (q < m ? 50 : -50), y + 18); } x.lineWidth = 1.4; seg(x, a + 30, y + 120, b - 30, min(y + 420, gy(b - 30))); },
};
const BP = '#D7E8FF', BF = '#174A9C';
const beamS = (x, w, h) => { x.strokeStyle = BP; x.fillStyle = BF; x.fillRect(0, 2, w, h - 4); x.lineWidth = 2.4; seg(x, 0, 2, w, 2); seg(x, 0, h - 2, w, h - 2); x.lineWidth = 1.2; seg(x, 0, 7, w, 7); seg(x, 0, h - 7, w, h - 7); for (let i = 0; i < w - 1; i += 25) { seg(x, i, 7, i + 12.5, h - 7); seg(x, i + 12.5, h - 7, i + 25, 7); } };
const PAGODA = x => { x.fillStyle = '#1d1b1b'; for (let i = 0; i < 5; i++) { const w = 150 - i * 22, y = 292 - i * 52, cx = 130; x.fillRect(cx - w * .3, y, w * .6, 40); x.beginPath(); x.moveTo(cx - w * .8, y + 7); x.quadraticCurveTo(cx - w * .42, y - 4, cx - w * .26, y - 16); x.lineTo(cx + w * .26, y - 16); x.quadraticCurveTo(cx + w * .42, y - 4, cx + w * .8, y + 7); x.quadraticCurveTo(cx, y - 4, cx - w * .8, y + 7); x.fill(); x.fillStyle = '#ECE5D6'; for (let k = -1; k < 2; k++) x.fillRect(cx + k * w * .17 - 4, y + 13, 8, 16); x.fillStyle = '#1d1b1b'; } x.fillRect(128, 22, 4, 44); };
const DRAW = {
  castle: (x, d) => x.drawImage(spr('castleB', 360, 320, doodle.castle, 2.4), d.x - 180 * d.z, d.y - 320 * d.z, 360 * d.z, 320 * d.z),
  pagoda: (x, d) => x.drawImage(spr('pagodaB', 260, 340, PAGODA, 2.4), d.x - 130 * d.z, d.y - 336 * d.z, 260 * d.z, 340 * d.z),
  print: (x, d) => x.drawImage(spr('print' + d.x, 150 * d.z, 170 * d.z, x => print(x, 75 * d.z, 104 * d.z, d.z, d.a || 0, d.x), 1.4), d.x - 75 * d.z, d.y - 85 * d.z),
  torch: (x, d, t) => torch(x, d.x, d.y, t),
  tally: (x, d) => x.drawImage(spr('tally', 330, 170, x => { const r = rng(8); x.strokeStyle = '#111'; x.lineCap = 'round'; for (let k = 0; k < 5; k++) { const a = 14 + (k % 3) * 104, b = 14 + floor(k / 3) * 82; x.lineWidth = 3.4; for (let i = 0; i < 4; i++) sketchy(x, a + i * 17, b, a + i * 17 - 3, b + 58, 4, r, 1); sketchy(x, a - 13, b + 46, a + 68, b + 12, 4, r, 1); } }), d.x, d.y),
  keys: (x, d) => { if (window.Game && window.Game.cine) return; const touch = window.INPUT && window.INPUT.touch; if (touch) { window.HUD && window.HUD.icon(x, d.x + 60, d.y + 60, 42, { move: 'stick', jump: 'jump', hit: 'hit', shoot: 'gun', dodge: 'dodge', rest: 'pin' }[d.v]); return; } if (!touch) x.drawImage(spr('key' + d.v, d.w || 190, 120, KEYS[d.v]), d.x, d.y); },
};
const cap = (x, a, y, w, s) => { x.strokeStyle = '#111'; x.fillStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.roundRect(a, y, w, 44, 8); x.fill(); x.stroke(); x.lineWidth = 1.6; x.beginPath(); x.roundRect(a + 5, y + 4, w - 10, 31, 5); x.stroke(); text(x, s, a + w / 2, y + 29, HAND(27), '#111', 0, 'center'); };
const fig = (x, clip, t, px, py, s, col = '#111') => { const J = solve(evalClip(clip, t)), o = {}; for (const k in J) o[k] = Array.isArray(J[k]) ? [px + J[k][0] * s, py - J[k][1] * s] : J[k]; STYLE.ink(x, o, { color: col }, { s, t: 0 }); };
const mouse = (x, a, y, which) => { x.strokeStyle = '#111'; x.fillStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.roundRect(a, y, 46, 66, 22); x.fill(); x.stroke(); x.save(); x.clip(); x.fillStyle = '#E3262E'; x.fillRect(which ? a + 23 : a, y, 23, 28); x.restore(); x.beginPath(); x.roundRect(a, y, 46, 66, 22); x.stroke(); seg(x, a, y + 28, a + 46, y + 28); seg(x, a + 23, y, a + 23, y + 28); };
const KEYS = { move: x => { cap(x, 8, 60, 46, 'A'); cap(x, 62, 60, 46, 'D'); fig(x, 'run', .1, 146, 104, .72); }, jump: x => { cap(x, 8, 60, 92, 'space'); fig(x, 'jump', .3, 146, 84, .72); }, hit: x => { mouse(x, 16, 40, 1); fig(x, 'cross', .14, 110, 104, .78); }, shoot: x => { mouse(x, 16, 40, 0); fig(x, 'jab', .11, 104, 104, .78); x.strokeStyle = '#111'; x.lineWidth = 3; seg(x, 156, 58, 184, 58); }, dodge: x => { cap(x, 8, 60, 78, 'shift'); fig(x, 'roll', .16, 146, 104, .78); }, rest: x => { cap(x, 8, 60, 46, 'E'); fig(x, 'kneel', .1, 120, 104, .78); } };

deco('tally', -560, { y: 400, reg: 'notebook' }); for (const [v, x, y] of [['move', 640, 470], ['jump', 1010, 460], ['hit', 1230, 440], ['shoot', 1660, 390], ['dodge', 2080, 420], ['rest', 330, 380]]) deco('keys', x, { v, y, reg: 'notebook' });
for (const [x, y, z, a, reg] of [[800, 300, .8, .2, 'notebook'], [2900, 200, 1, -.3, 'notebook'], [5300, 250, 1.3, .1, 'notebook'], [-2700, 330, .9, .4, 'notebook'], [-3270, 780, 1.4, 0, 'notebook'], [-9900, 230, 1, -.2, 'notebook'], [-14700, 300, 1.2, .2, 'notebook'], [9300, 180, 1.1, -.1, 'signs'], [13400, 40, .9, .3, 'signs'], [19500, -280, 1.6, .1, 'signs'], [21100, 1100, 1.2, -.2, 'ink'], [27000, 1130, 1.4, .1, 'ink'], [32250, 1100, 1.2, 0, 'blueprint'], [38250, -3380, 1, .3, 'blueprint'], [34600, -4700, 1.3, -.2, 'vista'], [-16700, 120, 1.1, .2, 'fridge'], [-23600, 60, 1.4, -.1, 'fridge'], [41600, 1150, 1.2, .1, 'parchment'], [48500, 960, 1.5, -.2, 'parchment'], [52250, 960, 1.6, 0, 'blank']]) deco('print', x, { y, z, a, reg });
for (const x of [-2950, -4300, -5600, -7000, -7900, -8900, -10300, -11300, -12200, -1700, -700, 500, 1600, 2700]) deco('torch', x, { y: g.cave(x), reg: 'cave', light: true });
for (const d of DECO) if (!d.reg) d.reg = d.k === 'castle' ? 'notebook' : 'ink';

const SPOTS = {                                                                       // ordinary scenery, repeated far enough apart that the join never shows
  notebook: [3600, [['tree150', 150, 190, 160, 1], ['tree190', 190, 230, 1250, 1.1], ['tree130', 130, 170, 1500, 1], ['tree210', 210, 250, 2780, 1.1], ['tree150', 150, 190, 3200, 1]]],
  signs: [4200, [['limit', 200], ['stop', 860], ['cross', 1480], ['exit', 2060], ['noentry', 2800], ['slip', 3360], ['arrow', 3860]]],
  ink: [2600, [[1, 200], [2, 330], [3, 1150], [4, 1900], [1, 2050]]],
  fridge: [3800, [['t', 300], ['h', 1000], ['f', 1450], ['t', 1800], ['f', 2300], ['h', 2900], ['t', 3500]]],
  parchment: [3400, [['screw', 500], ['cat', 1700], ['tree', 2500], ['tree', 1100]]],
};
const PSPR = {
  screw: [220, 340, x => { x.strokeStyle = '#4A2410'; x.lineWidth = 2.6; seg(x, 110, 20, 110, 330); x.lineWidth = 1.8; for (let k = 0; k < 9; k++) { const y = 40 + k * 20, w = 92 - k * 3; x.beginPath(); x.ellipse(110, y, w, 17, -.08, k * .3, PI + k * .3); x.stroke(); seg(x, 110, y + 6, 110 + w * cos(k * .3), y + 17 * sin(k * .3)); } x.beginPath(); x.ellipse(110, 312, 84, 18, 0, 0, TAU); x.stroke(); for (const q of [-60, 0, 60]) seg(x, 110, 240, 110 + q, 318); }],
  cat: [330, 240, x => { x.strokeStyle = '#4A2410'; x.lineWidth = 3; for (const a of [70, 250]) { circ(x, a, 196, 38); x.stroke(); circ(x, a, 196, 7); x.stroke(); for (let i = 0; i < 6; i++) seg(x, a, 196, a + cos(i * TAU / 6) * 38, 196 + sin(i * TAU / 6) * 38); } x.fillStyle = '#C9A76B'; x.fillRect(30, 138, 260, 22); x.strokeRect(30, 138, 260, 22); x.lineWidth = 9; seg(x, 150, 148, 60, 30); x.lineWidth = 3; path(x, [[40, 20], [84, 14], [76, 48], [48, 50]], 1); x.stroke(); seg(x, 200, 138, 170, 60); seg(x, 170, 60, 96, 74); }],
  tree: [240, 320, x => { const r = rng(12); x.strokeStyle = 'rgba(74,36,16,.85)'; const br = (a, y, q, l, w) => { if (l < 12) return; const b = a + sin(q) * l, z = y - cos(q) * l; x.lineWidth = w; seg(x, a, y, b, z); br(b, z, q - .32 - r() * .24, l * .74, w * .68); br(b, z, q + .3 + r() * .26, l * .72, w * .68); }; br(120, 318, 0, 82, 8); }],
};
function scenery(x, r, sc) {
  const Q = SPOTS[r.art]; if (!Q) return; const [n, L] = Q, k0 = floor((sc.view[0] - 300) / n); for (let k = k0; k * n < sc.view[1] + 300; k++) for (const it of L) {
    const at = r.art === 'notebook' ? it[3] : it[1], q = k * n + at; if (q < max(r.L + 60, sc.view[0] - 300) || q > min(r.R - 60, sc.view[1] + 300) || inHole(r.holes, q) || inHole(r.holes, q + 60) || CLEAR.some(c => q > c[0] && q < c[1])) continue; const y = r.h(q);
    if (r.art === 'notebook') { const [m, w, h, , z] = it; x.drawImage(spr(m, w, h, doodle.tree), q - w * z / 2, y - h * z + 8, w * z, h * z); }
    if (r.art === 'signs') x.drawImage(spr('s-' + it[0], 440, 430, SIGN[it[0]]), q - 100, y - 392, 418, 408.5);
    if (r.art === 'ink') x.drawImage(spr('reedN' + it[0], 260, 700, reedS(it[0] + 20, '#141212', 10)), q - 130, y - 660, 260, 700);
    if (r.art === 'fridge') { if (it[0] === 't') x.drawImage(spr('crtree', 180, 270, FR.tree), q - 90, y - 262, 180, 270); if (it[0] === 'h') x.drawImage(spr('crhouse', 290, 330, FR.house), q - 145, y - 314, 290, 330); if (it[0] === 'f') flower(x, q, y, 0, ['#E83E9B', '#8E44C9', '#FF7A1A'][mod(floor(q / 100), 3)], .8); }
    if (r.art === 'parchment') { const [w, h, f] = PSPR[it[0]]; x.drawImage(spr('pp' + it[0], w, h, f, 1.6), q - w / 2, y - h + 6, w, h); }
  }
}
const CLEAR = [[-700, 760], [-8700, -7100], [-11100, -9900], [7900, 8900], [23200, 24600], [-26900, -23500], [48700, 51900], [17100, 19500], [5300, 7200], [27500, 31100], [11300, 11600], [19400, 19900]];
const flower = (x, q, y, sq, c, z = 1) => { x.save(); x.translate(q, y); x.scale(z * (1 + sq * .4), z * (1 - sq * .5)); x.lineCap = 'round'; x.strokeStyle = wax('#3E9A36', .8, 2); x.lineWidth = 7; seg(x, 0, 0, 3, -62); for (let i = 0; i < 6; i++) { circ(x, 3 + cos(i * TAU / 6) * 24, -78 + sin(i * TAU / 6) * 18, 14); x.fillStyle = wax(c, .84, 2); x.fill(); } circ(x, 3, -78, 13); x.fillStyle = '#FFC400'; x.fill(); x.strokeStyle = '#B65A00'; x.lineWidth = 2; x.beginPath(); x.arc(3, -78, 6, .3, PI - .3); x.stroke(); x.restore(); };
function moverDraw(x, m, t) {
  const [a, y] = m.at(t);
  if (m.k === 'hook') { x.strokeStyle = '#D7E8FF'; x.lineWidth = 2.6; seg(x, m.x, max(m.top, y - 1600), a, y - 44); x.fillStyle = '#FFD84A'; x.beginPath(); x.roundRect(a - 15, y - 50, 30, 30, 5); x.fill(); x.strokeStyle = '#0E3576'; x.stroke(); x.strokeStyle = '#D7E8FF'; x.lineWidth = 6; x.beginPath(); x.moveTo(a, y - 20); x.arc(a, y - 2, 13, -PI / 2, PI * .8); x.stroke(); }
  if (m.k === 'lift') { if (m.star) { x.drawImage(glow('#FFD778'), a - m.w - 20, y - 60, m.w * 2 + 40, 120); x.strokeStyle = '#FFF3D0'; x.lineWidth = 4; seg(x, a - m.w, y, a + m.w, y); for (const q of [-1, 0, 1]) { x.fillStyle = '#fff'; circ(x, a + q * m.w, y, 5); x.fill(); } } else { x.strokeStyle = '#111'; x.lineWidth = 3; seg(x, a - m.w * .7, y, a, y - 300); seg(x, a + m.w * .7, y, a, y - 300); seg(x, a, y - 300, a, y - 2400); x.fillStyle = '#D5202B'; x.beginPath(); x.roundRect(a - m.w, y, m.w * 2, 34, 10); x.fill(); x.fillStyle = '#C9CED3'; x.fillRect(a - m.w, y, 34, 34); x.fillRect(a + m.w - 34, y, 34, 34); } }
  if (m.k === 'gear') { x.strokeStyle = '#4A2410'; x.lineWidth = 3.4; gear(x, a, y, m.R - 44, m.n * 3, t * m.w); x.fillStyle = '#C9A76B'; for (let i = 0; i < m.n; i++) { const q = t * m.w + i / m.n * TAU, u = a + cos(q) * m.R, v = y + sin(q) * m.R; x.lineWidth = 2.4; seg(x, a + cos(q) * (m.R - 50), y + sin(q) * (m.R - 50), u, v + 8); x.fillRect(u - 62, v, 124, 15); x.strokeRect(u - 62, v, 124, 15); } }
  if (m.k === 'ball') { x.strokeStyle = '#D7E8FF'; x.lineWidth = 2.6; seg(x, m.x, m.y, a, y); circ(x, a, y, m.R); x.fillStyle = '#123E88'; x.fill(); x.strokeStyle = '#D7E8FF'; x.lineWidth = 3.4; x.stroke(); x.lineWidth = 1.4; circ(x, a - 9, y - 9, m.R * .6); x.stroke(); }
}
// moving floors: { y, vx, vy } under this point, if any
const ride = (x, y, t, up = 26) => { for (const m of MOVERS) { if (abs(m.x - x) > 700) continue; if (m.k === 'lift') { const [a, b] = m.at(t); if (abs(x - a) < m.w && b >= y - up && b <= y + up) return { y: b, x: a, id: m.id, i: 0 }; } if (m.k === 'gear') for (let i = 0; i < m.n; i++) { const q = t * m.w + i / m.n * TAU, u = m.x + cos(q) * m.R, v = m.y + sin(q) * m.R; if (abs(x - u) < 62 && v >= y - up && v <= y + up) return { y: v, x: u, id: m.id, i }; } } return null; };

// new walls and steps are looked up by place, so after adding some, forget the old list
const reindex = () => idx.clear();
window.World = { reindex, plat, deco, camp, chest, few, GATES, STEPS, DOORS, DEMIS, foe, bottom, REG, G, PLATS, BOX, DECO, PINS, CHESTS, CAMPS, MOVERS, BOSSES, SPRINGS, TWR, BOUND, PLAT, DRAW, near, regAt, solid, floorAt, lift, platAt, inHole, scenery, moverDraw, ride, flower, fig, cap, mouse, bigPencil, SKY };
})();
