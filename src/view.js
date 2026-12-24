// Draws the visible part of the world: each sheet of paper, torn edges, tape, furniture, then whoever is there.
(() => {
'use strict';
const { TAU, lerp, clamp, STYLE } = window.Rig;
const { W, seg, path, circ } = window.Worlds;
const { ART, V, edge, dark, pin } = window.Art;
const M = window.World;
const { sin, cos, abs, min, max, floor } = Math;

// one region: its picture clipped to a torn sheet
function draw(x, s, more = {}) {
  const C = s.c, z = C.z, hw = V.w / 2 / z + 30, hh = V.h / 2 / z + 30, A = C.x - hw, B = C.x + hw, Y0 = C.y - hh, Y1 = C.y + hh, sx = a => (a - C.x) * z + V.w / 2, sy = b => (b - C.y) * z + V.h / 2, t = s.t; V.oy = (V.h - 900) / 2;
  const world = () => { x.translate(V.w / 2, V.h / 2); x.scale(z, z); x.translate(-C.x, -C.y); };
  for (const [a, b] of [[A, Y0], [B, Y0], [A, Y1], [B, Y1]]) if (!M.REG.some(r => a >= r.L && a < r.R && b >= r.T && b < r.B)) { x.fillStyle = '#1B0B06'; x.fillRect(-30, -30, V.w + 60, V.h + 60); break; }
  for (const r of M.REG) {
    if (r.R <= A || r.L >= B || r.B <= Y0 || r.T >= Y1) continue; if (covered(r, A, B, Y0, Y1)) continue;
    const art = ART[r.art], l = sx(r.L), top = sy(r.T), bot = sy(r.B), LE = l > -30 && r.L > M.REG[0].L, TE = top > -30 && r.T !== M.REG[0].T && !r.room, BE = bot < V.h + 30 && r.k !== 'stars', right = min(V.w + 20, sx(r.R) + 14), y0 = max(-20, top), y1 = min(V.h + 20, bot);
    const P = []; if (TE) for (let a = max(l, -20); a <= right; a += 12) P.push([a, top + edge(a / z + C.x)]); else P.push([max(l, -20), -20], [right, -20]); const nT = P.length; P.push([right, y1]); if (BE) for (let a = right; a >= max(l, -20); a -= 12) P.push([a, bot + edge(a / z + C.x + 40)]); else P.push([max(l, -20), y1]); const L = []; if (LE) for (let y = y1; y >= y0; y -= 10) L.push([l + edge(y / z + C.y), y]); P.push(...L);
    if (LE) { x.fillStyle = 'rgba(40,30,10,.2)'; x.beginPath(); L.forEach(p => x.lineTo(p[0] - 9, p[1] + 3)); x.lineTo(l + 40, y0); x.lineTo(l + 40, y1); x.fill(); } if (TE) { x.fillStyle = 'rgba(40,30,10,.2)'; x.beginPath(); for (let i = 0; i < nT; i++) x.lineTo(P[i][0] - 3, P[i][1] - 8); x.lineTo(right, top + 30); x.lineTo(max(l, -20), top + 30); x.fill(); }
    x.save(); if (LE || TE || BE) { path(x, P, 1); x.clip(); } else if (right < V.w + 20) { x.beginPath(); x.rect(-20, -20, right + 20, V.h + 40); x.clip(); } s.B = r.B; s.T = r.T; s.h = r.h; s.ceil = r.ceil; s.holes = r.holes; s.chutes = r.chutes; s.tw = r.tw; s.view = [A, B]; s.stalker = more.stalker; if (r.k === 'blank') { s.seen0 = more.blank ? more.blank[0] : A; s.seen1 = more.blank ? more.blank[1] : B; }
    art.back(x, C, s); x.save(); world(); const a = max(A, r.L - 40), b = min(B, r.R + 40);
    for (const d of M.DECO) if (d.reg === r.k && abs(d.x - C.x) < hw + 700 && d.y > Y0 - 200 && d.y < Y1 + 1000) M.DRAW[d.k](x, d, t);
    if (r.h) M.scenery(x, r, s); art.front(x, a, b, s); if (more.mid) more.mid(x, r, a, b, Y0, Y1);
    for (const p of M.PLATS) if (p[1] > a && p[0] < b && p[2] > Y0 - 60 && p[2] < Y1 + 60 && p[2] >= r.T - 10 && p[2] < r.B && M.regAt((max(p[0], r.L) + min(p[1], r.R)) / 2, p[2] - 4) === r) M.PLAT[p[3]](x, p, s, t);
    if (M.STEPS.length && M.regAt((M.STEPS[0][0] + M.STEPS[0][1]) / 2, M.STEPS[0][2] - 4) === r) { const A = s.arena, u = A ? clamp(A.t / .5) : 1; x.save(); x.globalAlpha = u; x.translate(0, -60 * (1 - u) ** 2); for (const p of M.STEPS) M.PLAT[p[3]](x, p, s, t); x.restore(); }
    for (const m of M.MOVERS) if (abs(m.x - C.x) < hw + 700) { const q = m.at(t); if (M.regAt(clamp(q[0], r.L, r.R - 1), q[1]) === r || (m.k === 'hook' && q[1] < r.T + 400)) M.moverDraw(x, m, t); }
    if (r.k === 'fridge' || r.room) for (const f of M.SPRINGS) if ((f.room || 'fridge') === r.k && abs(f.x - C.x) < hw + 100) M.flower(x, f.x, r.h(f.x), f.t < .5 ? sin(f.t * 22) * Math.exp(-f.t * 7) : 0, '#FF7A1A', 1.15);
    if (more.things) more.things(x, r, a, b, Y0, Y1); x.restore(); if (art.over) art.over(x, C, t);
    if (r.dark) dark.x(x, s, lights(s, r, sx, sy, z, more)); x.restore();
    const line = (pts, sh) => { if (pts.length < 2) return; x.strokeStyle = '#fff'; x.lineWidth = 6; path(x, pts); x.stroke(); x.strokeStyle = 'rgba(60,50,30,.35)'; x.lineWidth = 1.4; path(x, pts.map(p => [p[0] - (sh ? 0 : 3.4), p[1] - (sh ? 3.4 : 0)])); x.stroke(); };
    if (LE) { line(L); for (let n = floor((y0 / z + C.y - hh) / 260); n * 260 + 90 < Y1; n++) { const y = sy(n * 260 + 90); if (y < y0 + 10 || y > y1 - 10) continue; tape(x, l, y, sin(n * 5) * .16); } }
    if (TE) { line(P.slice(0, nT), 1); for (let n = floor(A / 420); n * 420 + 90 < B; n++) { const a = n * 420 + 90; if (a > r.L + 60 && a < r.R - 60) tape(x, sx(a), top, 1.57 + sin(n * 5) * .16); } }
  }
}
const covered = (r, A, B, Y0, Y1) => { const i = M.REG.indexOf(r); return M.REG.some((q, j) => j > i && q.L <= A - 30 && q.R >= B + 30 && q.T <= Y0 - 30 && q.B >= Y1 + 30); };
const tape = (x, a, y, r) => { x.save(); x.translate(a, y); x.rotate(r); x.fillStyle = 'rgba(246,236,190,.66)'; x.fillRect(-62, -19, 124, 38); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(-62, -19, 124, 9); x.strokeStyle = 'rgba(120,100,50,.25)'; x.lineWidth = 1; x.strokeRect(-62, -19, 124, 38); x.restore(); };
const lights = (s, r, sx, sy, z, more) => { const t = s.t, L = [], fl = q => 1 + .05 * sin(t * 13 + q) + .04 * sin(t * 23 + q); for (const d of M.DECO) if (d.light && d.reg === r.k && abs(d.x - s.c.x) < 1700) L.push([sx(d.x), sy(d.y - 90), 430 * z * fl(d.x)]); if (more.lights) for (const q of more.lights) L.push([sx(q[0]), sy(q[1]), q[2] * z]); return L; };
// one small step towards having region r ready: true while there is more to do
const nowhere = document.createElement('canvas').getContext('2d'); nowhere.canvas.width = nowhere.canvas.height = 1; const READY = new Map();
const warm = (s, r) => {
  let n = READY.get(r.k); if (n === undefined) READY.set(r.k, n = 0); const x = nowhere, art = ART[r.art], C = { x: clamp(s.c.x, r.L + 800, max(r.L + 800, r.R - 800)), y: clamp(s.c.y, r.T, r.B), z: s.c.z }, S = { ...s, c: C, B: r.B, T: r.T, h: r.h, ceil: r.ceil, holes: r.holes, chutes: r.chutes, tw: r.tw, view: [C.x - 900, C.x + 900], stalker: null, seen0: 0, seen1: 0 };
  const jobs = [() => art.back(x, C, S), () => art.over && art.over(x, C, 0), () => r.h && art.front(x, C.x - 900, C.x + 900, S)], D = M.DECO.filter(d => d.reg === r.k); const at = i => i < 3 ? jobs[i] : () => M.DRAW[D[i - 3].k](x, D[i - 3], 0), end = 3 + D.length; const till = performance.now() + 2;
  while (n < end) { x.save(); const more = window.Art.warm(at(n)); x.restore(); if (more) { READY.set(r.k, n); return true; } n++; if (performance.now() > till) { READY.set(r.k, n); return true; } } READY.set(r.k, n); return false;
};
// the regions around you, nearest first
const ahead = s => { const { x, y } = s.c, d = r => max(0, r.L - x, x - r.R) + max(0, r.T - y, y - r.B) * 1.5; for (const r of M.REG.filter(r => ART[r.art] && d(r) < 6500).sort((a, b) => d(a) - d(b))) if (warm(s, r)) return true; return false; };
window.View = { draw, ahead, forget: () => READY.clear() };
})();
