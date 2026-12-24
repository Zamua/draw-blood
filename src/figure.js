// Scene, actors, effects and the little fight director. Screen space: y points down, 1 unit = 1 CSS px of a 1280-wide scene.
(() => {
'use strict';
const { D, TAU, lerp, clamp, rng, EASE, CLIPS, mix, solve, evalClip, Ragdoll, STYLE, ribbon, curve, near, HEAD } = window.Rig;
const { sin, cos, abs, min, max, hypot, atan2, floor, PI, sign } = Math;

const HERO = { p1: { band: '#E3262E' }, p2: { band: '#1E7BE0' } };

class Actor {
  constructor(sc, o) {
    if (o.blade && KIT[o.blade.type]) o.blade = { ...KIT[o.blade.type], ...o.blade };
    Object.assign(this, { sc, x: 0, y: null, face: 1, s: 1.25, clip: 'idle', ct: 0, rate: 1, look: { kind: 'ink', color: '#111' }, hp: 3, team: 1, alive: true, draw: 1, blend: 1, blendT: .07, aim: null, aim2: null, rec: 0, gun: null, blade: null, hold: null, alpha: 1, id: sc.nid++, squash: 0 }, o);
    if (this.y === null) this.y = sc.floor(this.x);
    if (this.band) this.tail = [0, 1].map(() => Array.from({ length: 7 }, (_, i) => ({ x: this.x - i * 4 * this.face, y: this.y - 90 * this.s, px: this.x, py: this.y - 90 * this.s })));
    this.pose = evalClip(this.clip, 0); this.J = this.world(this.pose);
  }
  play(clip, o = {}) { if (o.keep && this.clip === clip) return; this.from = this.pose; this.blend = 0; this.blendT = o.blend ?? .06; this.clip = clip; this.ct = o.at || 0; this.rate = o.rate || 1; }
  def() { const b = this.blade; return b && b.two && (CLIPS[b.set + this.clip] || CLIPS['k-' + this.clip]) || CLIPS[this.clip]; }
  raw(t) {
    const b = this.blade; if (!b || !b.two) return evalClip(this.clip, t);
    if (CLIPS[b.set + this.clip]) return evalClip(b.set + this.clip, t);
    if (b.set !== 'k-' && CLIPS['k-' + this.clip]) return { ...evalClip('k-' + this.clip, t), gap: b.gap };
    const p = evalClip(this.clip, t), q = solve({ ...p, r: 0 }), a = p.F[0]; return { ...p, K: [lerp(q.hF[0] - p.h[0], 10, .35), lerp(q.hF[1] - p.h[1], 14, .35)], w: a + 48, ed: 1, gap: b.gap };
  }
  poseAt(t) {
    let p = this.raw(t);
    if (this.aim !== null || this.aim2 !== null) {
      p = { ...p };
      if (this.aim !== null) p.F = [this.aim + this.rec * 16, .97 - this.rec * .32, -1];
      if (this.aim2 !== null) p.B = [this.aim2 + (this.rec2 || 0) * 16, .95 - (this.rec2 || 0) * .32, -1];
      else if (this.aim !== null && this.gun && this.gun !== 'pistol') p.B = [this.aim - 12 + this.rec * 12, .68 - this.rec * .15, -1];
      p.t -= this.rec * 5;
    }
    return p;
  }
  world(p, x = this.x, y = this.y) {
    const J = solve(p), s = this.s, f = this.face, o = { w: J.w };
    let lift = 0; if (!this.air) for (const k in J) if (Array.isArray(J[k])) lift = max(lift, (k === 'head' ? HEAD : 2) - J[k][1]);
    o.ed = J.ed; o.gap = J.gap; for (const k in J) if (Array.isArray(J[k])) o[k] = [x + f * s * J[k][0], y - s * (J[k][1] + (lift > 2.2 ? lift : 0))];
    return o;
  }
  tip(J, len) { const a = J.w * D; return [J.hF[0] + this.face * sin(a) * len * this.s, J.hF[1] + cos(a) * len * this.s]; }
  step(dt) {
    this.ct += dt * this.rate; this.blend = min(1, this.blend + dt / this.blendT); this.rec = max(0, this.rec - dt * 9); this.rec2 = max(0, (this.rec2 || 0) - dt * 9);
    let p = this.poseAt(this.ct); if (this.blend < 1 && this.from) p = mix(this.from, p, EASE.S(this.blend), true);
    this.pose = p; this.J = this.world(p);
    if (this.tail) this.tails(dt);
  }
  tails(dt) {
    const J = this.J, hx = J.head[0] - J.neck[0], hy = J.head[1] - J.neck[1], l = hypot(hx, hy) || 1, f = this.face, s = this.s;
    const ax = J.head[0] - f * -hy / l * -HEAD * s * 0 - f * abs(hy / l) * HEAD * s * .95 + hx / l * 2, ay = J.head[1] + hy / l * 3 * s - (f * hx / l) * HEAD * s * .6;
    this.knot = [ax, ay];
    const n = max(1, Math.round(dt * 60));
    for (let it = 0; it < n; it++) this.tail.forEach((T, k) => {
      T.forEach((q, i) => { if (!i) { q.x = lerp(q.px0 ?? ax, ax, (it + 1) / n); q.y = lerp(q.py0 ?? ay, ay, (it + 1) / n); return; } const vx = (q.x - q.px) * .9, vy = (q.y - q.py) * .9; q.px = q.x; q.py = q.y; q.x += vx - f * (.24 + .1 * k) + .22 * sin(this.sc.t * 9 + i + k * 2); q.y += vy + .2 + .16 * k + .2 * cos(this.sc.t * 11 + i * 1.3 + k); });
      for (let j = 0; j < 4; j++) for (let i = 1; i < T.length; i++) { const a = T[i - 1], b = T[i], dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || .01, L = (4.4 - k * .5) * s, m = (d - L) / d; if (i === 1) { b.x -= dx * m; b.y -= dy * m; } else { a.x += dx * m * .5; a.y += dy * m * .5; b.x -= dx * m * .5; b.y -= dy * m * .5; } }
    });
    this.tail.forEach(T => { T[0].px0 = ax; T[0].py0 = ay; });
  }
  trail(x) {
    const c = this.def(); if (!c.tr) return; const [limb, a, b] = c.tr, t = this.ct; if (t < a || t > b + .13) return;
    const t1 = min(t, b), t0 = max(a, t1 - .085), n = 14, k = t > b ? 1 - (t - b) / .13 : 1, out = [], inn = [];
    for (let i = 0; i <= n; i++) {
      const J = this.world(this.raw(lerp(t0, t1, i / n))), u = i / n; let e, m;
      if (limb === 'w') { const L = this.blade ? this.blade.len : 40; e = this.tip(J, L); m = this.tip(J, L * lerp(.95, .25, u)); }
      else { const [E, H] = { F: ['eF', 'hF'], B: ['eB', 'hB'], f: ['kF', 'fF'], b: ['kB', 'fB'] }[limb]; e = J[H]; const q = J[E]; m = [lerp(e[0], q[0], u * .85), lerp(e[1], q[1], u * .85)]; }
      out.push(e); inn.push(m);
    }
    x.save(); x.globalAlpha *= .34 * k * this.alpha; x.fillStyle = this.look.trail || this.look.color; x.beginPath(); out.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); inn.reverse().forEach(p => x.lineTo(p[0], p[1])); x.closePath(); x.fill(); x.restore();
  }
  render(x) {
    if (this.alpha <= 0) return; const J = this.J, s = this.s, L = this.look;
    x.save(); x.globalAlpha *= this.alpha;
    if (this.draw < 1) { const top = this.y - 112 * s, h = 116 * s; x.beginPath(); x.rect(this.x - 90 * s, top + h * (1 - this.draw), 180 * s, h * this.draw + 4); x.clip(); }
    this.trail(x); if (this.back) this.back(x, J, this);
    const fore = (e, h) => atan2(this.face * (h[0] - e[0]), h[1] - e[1]) / D;
    if (this.gun2) weapon(x, this.gun2, J.hB, this.face, this.aim2 ?? fore(J.eB, J.hB), s, L, this.rec2);
    STYLE[L.kind](x, J, L, { s, t: this.sc.t, id: this.id, face: this.face });
    if (this.blade) { const b = this.blade; if (b.two) window.Fight.held(x, J, b, s, L, this.face, this.sc.t); else blade(x, this.tip(J, -b.grip || -7), this.tip(J, b.len), J.hF, b, s, L, this.face); }
    if (this.gun) weapon(x, this.gun, J.hF, this.face, this.aim ?? fore(J.eF, J.hF), s, L, this.rec, this.gunLv);
    if (this.band) band(x, J, this, s);
    if (this.front) this.front(x, J, this);
    x.restore();
    if (this.draw < 1) pencil(x, this.x + sin(this.sc.t * 34) * 26 * s, this.y - 112 * s + 116 * s * (1 - this.draw));
  }
}

function band(x, J, a, s) {
  const hx = J.head[0] - J.neck[0], hy = J.head[1] - J.neck[1], l = hypot(hx, hy) || 1, ux = hx / l, uy = hy / l, R = HEAD * s, f = a.face;
  x.fillStyle = a.band; a.tail.forEach((T, k) => ribbon(x, T.map(q => [q.x, q.y]), u => (2.5 - u * .6 - k * .5) * s));
  x.save(); x.beginPath(); x.arc(J.head[0], J.head[1], R + .6, 0, TAU); x.clip(); x.strokeStyle = a.band; x.lineWidth = 4.6 * s; x.beginPath();
  const cx = J.head[0] + ux * 2.6 * s, cy = J.head[1] + uy * 2.6 * s; x.moveTo(cx - uy * R * 1.2, cy + ux * R * 1.2); x.lineTo(cx + uy * R * 1.2, cy - ux * R * 1.2); x.stroke(); x.restore();
  if (a.knot) { x.beginPath(); x.arc(a.knot[0], a.knot[1], 2.7 * s, 0, TAU); x.fill(); }
}
function pencil(x, px, py) {
  x.save(); x.translate(px, py); x.rotate(-.62); x.fillStyle = '#2b2b2b'; x.beginPath(); x.moveTo(0, 0); x.lineTo(5, -2); x.lineTo(5, 2); x.fill(); x.fillStyle = '#EBCB9B'; x.beginPath(); x.moveTo(4, -1.8); x.lineTo(19, -7); x.lineTo(19, 7); x.lineTo(4, 1.8); x.fill();
  x.fillStyle = '#F2B705'; x.fillRect(19, -7, 74, 14); x.fillStyle = '#D99A00'; x.fillRect(19, 2, 74, 5); x.fillStyle = '#C9CED3'; x.fillRect(93, -7, 9, 14); x.fillStyle = '#EE8F93'; x.beginPath(); x.roundRect(102, -7, 14, 14, [0, 5, 5, 0]); x.fill(); x.restore();
}
// Weapons are flat silhouettes held along the arm.
const GUNS = {
  pistol: { len: 20, d: 'M-3 -5h21v5h-14l-2 9h-6l2-9h-1z', mz: [20, -3] },
  smg: { len: 27, d: 'M-8 -5h28v2h6v3h-6v1h-9l-1 10h-5l1-10h-4l-2 7h-5l2-7h-5z', mz: [28, -2] },
  shotgun: { len: 42, d: 'M-20 -2l14-3h48v4h-14v3h-13v-2h-9l-3 7h-5l1-7-17 5z', mz: [44, -3] },
  rifle: { len: 44, d: 'M-20 -3h12l4-3h26v2h21v2h-21v3h-12l-3 10h-5l2-10h-6l-3 7h-5l2-6-12 2z', mz: [46, -3] },
  launcher: { len: 46, d: 'M-24 -10h50l6-4v18l-6-4h-20l-2 9h-6l2-9h-10l-3 8h-6l2-8h-7z', mz: [34, -5] },
  nailer: { len: 26, d: 'M-6 -7h24v-2h4v11h-4v-1h-13l-2 8h-6l2-8h-5z', mz: [24, -3] },
};
function weapon(x, k, h, f, ang, s, L, rec = 0, lv = 2) {
  const g = GUNS[k]; if (!g.p) g.p = new Path2D(g.d); x.save(); x.translate(h[0], h[1]); x.scale(f * s, s); x.rotate((90 - ang) * D - (rec || 0) * .3); x.translate(-(rec || 0) * 5, 0);
  if (lv === 1) { x.fillStyle = '#fff'; x.fill(g.p); x.strokeStyle = L.color; x.lineWidth = 1; for (const d of [0, .9]) { x.save(); x.translate(d, -d * .7); x.rotate(d * .02); x.stroke(g.p); x.restore(); } } else if (lv > 2) { x.fillStyle = lv === 4 ? '#5D7688' : '#D2D2CE'; x.fill(g.p); x.save(); x.clip(g.p); x.fillStyle = lv === 4 ? '#8A4B22' : '#8f8f8b'; x.fillRect(-40, -14, 32, 34); x.fillStyle = lv === 4 ? '#A9C0CE' : '#f2f2ee'; x.fillRect(-8, -12, 80, 7.6); x.restore(); x.strokeStyle = L.color; x.lineWidth = 1.7; x.lineJoin = 'round'; x.stroke(g.p); if (lv === 4) { x.fillStyle = '#E2AE2B'; x.fillRect(-7, -5.4, 3, 6); x.fillRect(14, -5.4, 2.6, 5.4); x.fillRect(19, -5.4, 2.6, 5.4); } } else if (L.kind === 'outline') { x.fillStyle = L.fill; x.fill(g.p); x.strokeStyle = L.color; x.lineWidth = 1.6; x.stroke(g.p); } else { if (L.edge) { x.strokeStyle = L.edge; x.lineWidth = 3; x.stroke(g.p); } x.fillStyle = L.gun || L.color; x.fill(g.p); } x.restore();
}
// Weapons held in both hands. lv is how well drawn it is: 1 pencil sketch, 2 inked, 3 shaded, 4 full colour.
const KIT = {
  katana: { two: true, set: 'k-', gap: 10, len: 54 },
  spear: { two: true, set: 'p-', gap: 25, len: 58 },
  sign: { two: true, set: 'h-', gap: 21, len: 50 },
};
function held(x, J, b, s, L, f, t) {
  const w = J.w * D, dx = f * sin(w), dy = cos(w), nx = dy * f, ny = -dx * f, ed = J.ed ?? 1, at = (u, v = 0) => [J.hF[0] + (dx * u + nx * v) * s, J.hF[1] + (dy * u + ny * v) * s]; // u runs along the weapon, v towards the back of the blade
  const lv = b.lv || 2, col = b.color || L.color, poly = pts => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); }, line = (a, c, wd) => { x.lineWidth = wd * s; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(c[0], c[1]); x.stroke(); };
  x.save(); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = col;
  if (b.type === 'katana') {
    const G = 3.4, N = 12, sori = 2.5 * ed, mid = u => sori * (4 * (u - .5) ** 2 - 1) + sori * .55 * u, wd = u => 1.95 - .5 * u, B = [], E = []; // the blade bows towards its edge, so the point sweeps back
    for (let i = 0; i <= N; i++) { const u = i / N, k = u > .9 ? 1 - (u - .9) / .1 : 1, q = G + u * b.len; B.push(at(q, mid(u) + wd(u) * ed)); E.push(at(q - (1 - k) * 0, mid(u) - wd(u) * ed * (k * 2 - 1))); }
    const shape = () => poly([...B, ...[...E].reverse()]);
    if (b.glow) { x.save(); x.globalAlpha *= .5; x.lineWidth = 9 * s; x.strokeStyle = b.glow; x.beginPath(); B.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); x.restore(); }
    if (lv === 1) { x.lineWidth = 1.1 * s; for (let k = 0; k < 2; k++) { const r = rng(k + 3 + floor(t * 7)); x.beginPath(); [...B, ...[...E].reverse(), B[0]].forEach((p, i) => { const q = [p[0] + (r() - .5) * 2.4, p[1] + (r() - .5) * 2.4]; i ? x.lineTo(...q) : x.moveTo(...q); }); x.stroke(); } }
    else if (lv === 2) { shape(); x.fill(); x.lineWidth = .9 * s; x.stroke(); }
    else { shape(); x.fillStyle = lv === 4 ? '#EAF1F6' : '#E4E4E0'; x.fill(); x.lineWidth = 1.2 * s; x.stroke(); x.save(); shape(); x.clip(); x.fillStyle = lv === 4 ? '#7C93A6' : '#8f8f8b'; poly([...B, ...B.map((p, i) => [lerp(p[0], E[i][0], .42 + .1 * sin(i * 2.4)), lerp(p[1], E[i][1], .42 + .1 * sin(i * 2.4))]).reverse()]); x.fill(); x.restore(); }
    x.strokeStyle = col; if (lv === 1) { x.lineWidth = 1.1 * s; poly([at(2, -2), at(2, 2), at(-13.5, 1.7), at(-13.5, -1.7)]); x.stroke(); } else { line(at(1.5), at(-13), lv > 2 ? 4.4 : 4.2); if (lv > 2 || b.wrap) { x.strokeStyle = b.wrap || '#777'; for (let i = 0; i < 5; i++) line(at(-1 - i * 2.7, -1.2), at(-2.6 - i * 2.7, 1.2), 1.1); } }
    x.strokeStyle = lv === 4 ? '#D9A21B' : col; line(at(2.6, -4.6), at(2.6, 4.6), lv === 1 ? 1.4 : 2.4);
  } else if (b.type === 'spear') {
    line(at(-34), at(b.len - 12), lv === 1 ? 1.4 : 2.8); x.lineWidth = 1.2 * s; poly([at(b.len - 12, -1.5), at(b.len - 7, -4.6), at(b.len + 9, 0), at(b.len - 7, 4.6), at(b.len - 12, 1.5)]); lv === 1 ? x.stroke() : x.fill(); x.strokeStyle = b.tassel || '#D3121B'; x.lineWidth = 1.6 * s; for (let i = 0; i < 3; i++) { const a = at(b.len - 13); x.beginPath(); x.moveTo(...a); x.quadraticCurveTo(a[0] - dx * 5 * s + (i - 1) * 3, a[1] + 6 * s, a[0] - dx * 9 * s + (i - 1) * 5 + sin(t * 9 + i) * 3, a[1] + 11 * s); x.stroke(); }
  } else if (b.type === 'sign') {                                       // a stop sign, pulled out of the ground with its pole
    x.strokeStyle = b.pole || '#7E8486'; line(at(-28), at(b.len - 4), 3.6); const R = 19, c = at(b.len), a0 = atan2(dy, dx) + PI / 8, oct = R => poly(Array.from({ length: 8 }, (_, i) => [c[0] + cos(a0 + i * PI / 4) * R * s, c[1] + sin(a0 + i * PI / 4) * R * s]));
    oct(R); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 1.4; x.strokeStyle = col; x.stroke(); oct(R - 1.8); x.fillStyle = '#D0121B'; x.fill(); x.save(); x.translate(...c); x.rotate(atan2(dy, dx) + PI / 2); if (f < 0 && 0) x.scale(-1, 1); x.font = `900 ${12.4 * s}px "Overpass",sans-serif`; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText('STOP', 0, 4.5 * s); x.restore();
  }
  x.restore();
}
function blade(x, a, e, h, b, s, L, f) {
  x.save(); x.lineCap = 'round'; const col = b.color || L.color; x.strokeStyle = x.fillStyle = col;
  if (b.type === 'katana') { const mx = (h[0] + e[0]) / 2 + (e[1] - h[1]) * .07 * f, my = (h[1] + e[1]) / 2 - (e[0] - h[0]) * .07 * f; ribbon(x, curve(h, [mx, my], e), u => (1.9 - 1.5 * u * u) * s); x.lineWidth = 4 * s; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(h[0], h[1]); x.stroke(); const dx = e[0] - h[0], dy = e[1] - h[1], l = hypot(dx, dy); x.lineWidth = 2.6 * s; x.beginPath(); x.moveTo(h[0] - dy / l * 5 * s, h[1] + dx / l * 5 * s); x.lineTo(h[0] + dy / l * 5 * s, h[1] - dx / l * 5 * s); x.stroke(); }
  else if (b.type === 'spear') { x.lineWidth = 2.6 * s; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(e[0], e[1]); x.stroke(); const an = atan2(e[1] - a[1], e[0] - a[0]); x.translate(e[0], e[1]); x.rotate(an); x.beginPath(); x.moveTo(13 * s, 0); x.lineTo(-3 * s, -5 * s); x.lineTo(0, 0); x.lineTo(-3 * s, 5 * s); x.fill(); }
  else if (b.type === 'ruler') { const an = atan2(e[1] - h[1], e[0] - h[0]), l = hypot(e[0] - h[0], e[1] - h[1]); x.translate(h[0], h[1]); x.rotate(an); x.fillStyle = '#F0C64A'; x.fillRect(-6 * s, -4 * s, l + 6 * s, 8 * s); x.strokeStyle = '#7A5A10'; x.lineWidth = 1; for (let i = 0; i < l; i += 7) { x.beginPath(); x.moveTo(i, -4 * s); x.lineTo(i, -4 * s + (i % 28 ? 3 : 5) * s); x.stroke(); } }
  else { x.lineWidth = 5 * s; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(e[0], e[1]); x.stroke(); }
  x.restore();
}

window.Fight = { Actor, HERO, GUNS, KIT, weapon, blade, held, pencil, band };
})();
