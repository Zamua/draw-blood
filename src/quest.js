// Doors that have been scribbled over, erasers to rub them out with, what you find on the way, and the walls that come up around a fight.
(() => {
'use strict';
const { TAU, lerp, clamp, rng, EASE, glow } = window.Rig, M = window.World, { ART, V, spr, HAND } = window.Art, { circ, seg, path, text } = window.Worlds, { WEAPONS, GUNL } = window.Gear, sfx = (...a) => window.sfx(...a), Icons = () => window.Icons;
const { sin, cos, abs, min, max, hypot, floor, PI, sign, round } = Math, P = window.GameClass.prototype, INK = '#111';
const RUBS = M.CHESTS.filter(c => c.item === 'eraser').map(c => c.id), DW = 128, DH = 184;
// where a prize can stand without a pillar or a flower in the way
for (const k in M.ROOM) { const R = M.ROOM[k]; let q = R.mid; const bad = q => R.pillars.some(p => q > p[0] - 90 && q < p[1] + 90) || M.SPRINGS.some(s => s.room === R.id && abs(s.x - q) < 120); for (let i = 1; bad(q) && i < 20; i++) q = R.mid + (i % 2 ? 1 : -1) * i * 45; R.px = q; R.py = M.floorAt(q, R.y - 60, 40); }
const PAP = k => window.HUD.PAPER[k] || window.HUD.PAPER.notebook;

Object.assign(P, {
  roomOf(p) { return p.y > 8500 ? Object.values(M.ROOM).find(R => p.x > R.L && p.x < R.R) || null : null; },
  // where somebody is on the big map: a room behind a door counts as the door
  spotOf(p) { const R = this.roomOf(p); if (!R) return [p.x, p.y]; const D = M.DOORS.find(d => d.id === R.k); return [D.x, D.y]; },
  erasers() { return max(0, RUBS.filter(id => this.has('chests', id)).length - this.save.flags.filter(f => f.startsWith('door:')).length); },
  won(k) { return this.has('flags', 'demi:' + k); },

  // ---- doors
  spot(me) {
    const by = (x, y, r = 66) => abs(x - me.x) < r && abs(y - me.y) < 74, R = this.roomOf(me); if (R) { if (this.boss) return null; if (by(R.door.x, R.door.y)) return { k: 'door', o: R, out: 1, x: R.door.x, y: R.door.y - DH - 14 }; if (this.won(R.k)) { if (!this.save.lv[R.k] && by(R.px, R.py, 80)) return { k: 'prize', o: R, x: R.px, y: R.py - 196 }; if (by(R.out.x, R.out.y)) return { k: 'door', o: R, out: 1, x: R.out.x, y: R.out.y - DH - 14 }; } return null; }
    for (const d of M.DOORS) if (by(d.x, d.y)) return { k: 'door', o: d, x: d.x, y: d.y - DH - 64 }; return null;
  },
  door(u) {
    const d = u.o, me = this.me, g = this; if (u.out) return this.through(d.k, 1); if (this.has('flags', 'door:' + d.id)) return this.through(d.id); if (this.erasers() < 1) { sfx('nope'); d.sh = .4; me.express('sad', 1.2); this.toast = { t: 0, draw(x, a, b) { x.save(); x.translate(a, b); Icons().eraser(x, -44, 0, 1.05); x.strokeStyle = INK; x.lineCap = 'round'; x.lineWidth = 5; seg(x, 6, -9, 24, 9); seg(x, 24, -9, 6, 9); text(x, '0', 44, 16, HAND(50), '#D3121B'); x.restore(); } }; return; }
    me.face = sign(d.x - me.x) || 1; me.x = d.x - me.face * 52; me.vx = 0; me.a.aim = me.a.aim2 = null; me.go('cut', 'tug', { blend: .1 }); me.a.rate = 1.7; d.er = 0; sfx('erase', d.x); this.run((function* () {
      let t = 0; const T = 1.7; while (t < T) { const dt = (yield 0) || 1 / 60; t += dt; if (me.state !== 'cut') { d.er = undefined; return; } d.er = clamp(t / T); if (floor(t / .55) !== floor((t - dt) / .55) && t < T - .2) sfx('erase', d.x); if (g.rnd() < .6) { const w = rubAt(d.er); g.fx.push({ t: 0, life: .9, x: d.x + w[0], y: d.y + w[1], vx: g.r(-60, 60), vy: g.r(-60, 10), g: 700, land(f) { f.vx = 0; f.vy = 0; f.g = 0; }, draw(c) { c.fillStyle = '#E58A92'; c.fillRect(this.x - 4, this.y - 3, 8, 4); } }); } }
      g.add('flags', 'door:' + d.id); d.er = undefined; sfx('find', d.x); g.twinkle(d.x, d.y - 90, 16, '#FFD84A'); me.express('happy', 1.4); me.a.rate = 1; me.go('free', 'cheer', { blend: .1 }); g.keep(true); })());
  },
  through(k, out) {
    const me = this.me, R = M.ROOM[k], D = M.DOORS.find(d => d.id === k), to = out ? D : R.door; me.go('cut', 'walk', { blend: .1 }); me.vx = 0; this.wipe(() => { me.state = 'free'; me.st = 0; me.a.play('idle'); me.x = to.x + (out ? 0 : 74); me.y = to.y; me.face = 1; me.vx = me.vy = 0; me.ground = true; me.safe = [me.x, me.y]; me.ar = false; me.inv = 1; this.ld = 0; this.snap = true; if (this.bot && this.bot.state !== 'dead') this.bring(this.bot); });
  },
  // ---- what is left of the owner: the thing you came for
  won_(b) { const k = b.B.weapon, R = M.ROOM[k]; R.t0 = this.t; sfx('power', b.x); sfx('fanfare'); this.twinkle(R.px, R.py - 90, 26, '#FFD84A'); this.drop('t', b.x - 60, b.y - 120); this.drop('b', b.x + 60, b.y - 120); if (this.bot && this.bot.up) this.bot.express('happy', 3); },
  take(R) {
    const me = this.me, s = this.save, k = R.k, g = this; me.go('cut', 'open', { blend: .1 }); me.vx = 0; me.face = sign(R.px - me.x) || me.face; this.items.push({ t: 0, x: R.px, y: R.py, k, v: null }); this.run((function* () { yield .45; s.lv[k] = max(s.lv[k] || 0, 1); if (WEAPONS[k].gun) { s.gun = k; me.ammo[k] = WEAPONS[k].mag; } else s.melee = k; sfx('fanfare'); g.twinkle(R.px, R.py - 80, 22, '#FFD84A'); me.express('happy', 2); g.outfit(me); g.keep(true); yield .9; if (me.state === 'cut') me.go('free', 'cheer', { blend: .1 }); if (g.bot) g.kit(g.bot); })());
  },

  // ---- supplies: tape for you, bullets for whatever you shoot with
  supply(v, x, y) {
    const me = this.me; if (v.includes('t')) { if (me.tapes < me.prof.tapes) { me.tapes++; sfx('tape', x); } else this.spill(x, y - 50, 45, '#D3121B', 6); } if (v.includes('b')) { for (const k of GUNL) if (this.save.lv[k]) me.ammo[k] = min(WEAPONS[k].mag * 2, (me.ammo[k] ?? WEAPONS[k].mag) + WEAPONS[k].mag * .7); sfx('equip', x); } this.dirty = true;
  },
  drop(k, x, y) { this.loot = this.loot || []; this.loot.push({ k, x, y, vx: this.r(-90, 90), vy: -420, t: 0 }); },
  spoil(f) { const s = this.save, big = f.heavy > 0; s.dry = (s.dry || 0) + (big ? 3 : 1); if (this.rnd() < (big ? .24 : .05) || s.dry > 13) { s.dry = 0; const me = this.me, low = me.tapes < 1 || me.hp < me.max * .4; this.drop(me.tapes < me.prof.tapes && this.rnd() < (low ? .75 : .45) ? 't' : 'b', f.x, f.y - 50); } },
  pickup(dt) { const me = this.me; if (!this.loot || !this.loot.length) return; for (const q of this.loot) { q.t += dt; q.vy += 1500 * dt; q.x += q.vx * dt; const y = q.y + q.vy * dt, f = M.floorAt(q.x, q.y - 6, 10); if (q.vy > 0 && y > f) { q.y = f; q.vy = q.vy > 200 ? -q.vy * .3 : 0; q.vx *= .5; } else q.y = y; if (q.t > .5 && me.up && abs(q.x - me.x) < 46 && abs(q.y - me.y) < 70) { q.t = 99; this.supply(q.k, q.x, q.y); this.twinkle(q.x, q.y - 26, 7, '#FFD84A'); this.items.push({ t: .4, x: q.x, y: q.y + 40, k: 'sup', v: q.k }); } } this.loot = this.loot.filter(q => q.t < 34 && q.y < 9e4); },

  // ---- the walls of a fight
  seal(b) {
    if (this.arena) this.unseal(); const B = b.B, [x0, x1] = B.a, top = B.y - (B.up || 1000); M.GATES.length = M.STEPS.length = 0; M.GATES.push([x0 - 90, top - 500, x0, B.y + 60], [x1, top - 500, x1 + 90, B.y + 60]); for (const s of B.steps || []) M.STEPS.push([...s]); this.arena = { b, k: b.k, x0, x1, y: B.y, top, t: 0, kind: B.gate, reg: M.regAt((x0 + x1) / 2, B.y - 60) }; sfx('slam', x0); sfx('rollup', x1); this.quake(16, this.me.x, this.me.y);
    for (const p of this.players) p.ar = p.x > x0 - 200 && p.x < x1 + 200 && p.y < B.y + 80 && p.y > top - 200; for (const f of this.foes) if (!f.dead && f.x > x0 - 40 && f.x < x1 + 40 && abs(f.y - B.y) < 900) f.gone = true;
  },
  unseal() { const A = this.arena; M.GATES.length = M.STEPS.length = 0; if (!A) return; this.arena = null; for (const X of [A.x0, A.x1]) for (let i = 0; i < 5; i++) this.puff(X, A.y - i * 130, 4); sfx('paper'); for (const p of this.players) p.ar = false; },
  keepIn(p) {
    const A = this.arena; if (!A || p.state === 'dead') return; const c = clamp(p.x, A.x0 + 26, A.x1 - 26); if (p.ar) { if (abs(c - p.x) > 420 || p.y > A.y + 500 || p.y < A.top - 900) { p.ar = false; return; } if (c !== p.x) { p.x = c; if (p.state === 'ride') p.vx = 0; } if (p.y < A.top + 130) { p.y = A.top + 130; p.vy = max(0, p.vy); } return; }
    if (p.y > A.y + 80 || p.y < A.top) return; if (p.x > A.x0 && p.x < A.x1) { p.ar = true; return; } if (p.x > A.x0 - 150 && p.x < A.x1 + 150 && !(p.local && !p.bot && this.cine)) { const d = p.x < A.x0 ? 1 : -1; this.puff(p.x, p.y - 40, 8); p.x = d > 0 ? A.x0 + 74 : A.x1 - 74; p.y = min(p.y, M.floorAt(p.x, A.y - 60, 40)); p.ar = true; p.draw = .2; p.inv = max(p.inv, 1); sfx('paper', p.x); }
  },
  fence(x, t) {
    const A = this.arena; if (!A) return; const u = EASE.O(clamp(A.t / .42)), H = min(1500, A.y - A.top + 260), s = spr('gate:' + A.kind + round(H), 150, H, (x, w, h) => { x.lineCap = x.lineJoin = 'round'; GATE[A.kind](x, w, h, rng(7)); }, 1); for (const [X, d] of [[A.x0, -1], [A.x1, 1]]) { x.save(); x.translate(X + d * 40, A.y + 6); x.scale(d, 1); x.beginPath(); x.rect(-90, -H * u, 180, H * u); x.clip(); x.drawImage(s, -75, -H * u, 150, H); x.restore(); }
  },

  // ---- drawn in the world
  quests(x, r, see, t) {
    for (const d of M.DOORS) if (see(d.x, d.y - 90, 200)) { if (d.sh > 0) d.sh -= 1 / 60; doorway(x, d.x + (d.sh > 0 ? sin(d.sh * 60) * 6 : 0), d.y, d, r, this.has('flags', 'door:' + d.id) ? 1 : d.er, t, this.won(d.id)); }
    if (r.room) { const R = M.ROOM[r.room]; if (see(R.door.x, R.door.y, 200)) hole(x, R.door.x, R.door.y, PAP(r.from), t); if (this.won(R.k) && !this.boss) { if (see(R.out.x, R.out.y, 200)) hole(x, R.out.x, R.out.y, PAP(r.from), t); if (!this.save.lv[R.k] && see(R.px, R.py, 240)) prize(x, R, t, this.t - (R.t0 ?? -9)); } }
    if (this.arena && this.arena.reg === r) this.fence(x, t); for (const q of this.loot || []) if (see(q.x, q.y)) { if (q.t > 29 && t % .3 < .12) continue; x.save(); x.translate(q.x, q.y - 22 - abs(sin(t * 2.4 + q.x)) * 6); x.globalAlpha *= .55; x.drawImage(glow('#FFD84A'), -46, -46, 92, 92); x.globalAlpha /= .55; Icons().item(x, 'sup', q.k, .72); x.restore(); }
  },
});

// ---- the pictures
const ZIG = Array.from({ length: 23 }, (_, i) => [(i % 2 ? 1 : -1) * (DW / 2 - 6 + 9 * sin(i * 2.3)), -DH + 2 + i * (DH - 4) / 22]), rubAt = u => { const f = u * 22, i = min(21, floor(f)), v = f - i; return [lerp(ZIG[i][0], ZIG[i + 1][0], v), lerp(ZIG[i][1], ZIG[i + 1][1], v)]; };
const arch = (x, w, h) => { x.beginPath(); x.moveTo(-w / 2, 0); x.lineTo(-w / 2, -h + w * .42); x.bezierCurveTo(-w / 2, -h - w * .06, w / 2, -h - w * .06, w / 2, -h + w * .42); x.lineTo(w / 2, 0); x.closePath(); };
const hole = (x, a, y, [bg, fg], t) => { x.save(); x.translate(a, y); x.drawImage(glow('#FFFBE8'), -150, -DH / 2 - 150, 300, 300); arch(x, DW, DH); x.fillStyle = bg; x.fill(); const G = x.createLinearGradient(0, -DH, 0, 0); G.addColorStop(0, 'rgba(255,255,255,.55)'); G.addColorStop(1, 'rgba(0,0,0,.12)'); x.fillStyle = G; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 11; x.stroke(); x.strokeStyle = fg; x.lineWidth = 3.4; x.stroke(); x.restore(); };
const doorway = (x, a, y, d, r, er, t, beaten) => {
  const [bg, fg] = PAP(r.art), rp = ART['r_' + d.id].title, in_ = rp[5] && !/^rgba/.test(rp[5]) ? rp[5] : '#241f1c'; x.save(); x.translate(a, y); arch(x, DW, DH); x.fillStyle = in_; x.fill(); const G = x.createLinearGradient(-DW / 2, 0, DW / 2, 0); G.addColorStop(0, 'rgba(0,0,0,.45)'); G.addColorStop(.4, 'rgba(0,0,0,.08)'); x.fillStyle = G; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 12; x.stroke(); x.strokeStyle = fg; x.lineWidth = 4; x.stroke(); if (er === 1) { x.globalAlpha *= .4 + .12 * sin(t * 2.4); x.drawImage(glow('#FFFBE8'), -90, -DH * .5 - 90, 180, 180); x.globalAlpha = 1; }
  if (er !== 1) { const k = er || 0; if (!k) x.drawImage(spr('shut:' + r.art, 210, 250, x => { x.translate(105, 225); scrawl(x, fg, bg, 0); }), -105, -225, 210, 250); else { scrawl(x, fg, bg, k); const [p, q] = rubAt(k); x.save(); x.translate(p, q); x.rotate(sin(t * 30) * .16); Icons().eraser(x, 0, 0, .9); x.restore(); } }
  // a note above it: what the owner has
  x.translate(0, -DH - 46); x.rotate(-.04 + .015 * sin(t * 1.3 + a)); x.fillStyle = 'rgba(50,40,20,.25)'; x.fillRect(-42, -27, 92, 60); x.fillStyle = '#FFFDF5'; x.fillRect(-46, -31, 92, 60); x.strokeStyle = 'rgba(60,50,30,.5)'; x.lineWidth = 1.5; x.strokeRect(-46, -31, 92, 60); x.fillStyle = 'rgba(238,220,160,.9)'; x.fillRect(-20, -39, 40, 15); x.save(); x.beginPath(); x.rect(-45, -30, 90, 58); x.clip(); Icons().weapon(x, d.id, .46, 1); x.restore(); if (beaten) { x.strokeStyle = '#2f7d3a'; x.lineWidth = 7; x.lineCap = x.lineJoin = 'round'; path(x, [[20, 10], [30, 22], [50, -6]]); x.stroke(); } x.restore();
};
const scrawl = (x, fg, bg, k) => { x.lineCap = x.lineJoin = 'round'; for (const [w, c, o] of [[15, bg === '#1B52A9' || bg === '#1D1B4F' ? bg : '#fff', 0], [8, fg, 0], [5, fg, 7], [4, '#D3121B', -6]]) { x.strokeStyle = c; x.lineWidth = w; x.globalAlpha = c === '#fff' ? .85 : 1; x.beginPath(); const n0 = Math.ceil(k * 22); if (k) x.moveTo(...rubAt(k)); for (let i = n0; i < 23; i++) x.lineTo(ZIG[i][0] + o * sin(i * 1.7), ZIG[i][1] + o); x.stroke(); } x.globalAlpha = 1; if (k < .5) { x.strokeStyle = '#D3121B'; x.lineWidth = 11; x.globalAlpha = 1 - k * 2; seg(x, -DW / 2 + 8, -DH + 20, DW / 2 - 8, -18); seg(x, DW / 2 - 8, -DH + 20, -DW / 2 + 8, -18); x.globalAlpha = 1; } };
const prize = (x, R, t, age) => { const u = EASE.B(clamp(age / .6)), y = R.py - 92 - 8 * sin(t * 2); x.save(); x.translate(R.px, R.py); x.fillStyle = '#C8323A'; x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.roundRect(-58, -22, 116, 22, 5); x.fill(); x.stroke(); x.fillStyle = '#E3262E'; x.beginPath(); x.roundRect(-44, -36, 88, 15, 4); x.fill(); x.stroke(); x.restore(); x.save(); x.translate(R.px, y); x.scale(u, u); x.strokeStyle = '#F1C74A'; x.lineWidth = 6; x.lineCap = 'round'; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + t * .5, k = i % 2 ? 92 : 80; seg(x, cos(a) * 66, sin(a) * 52, cos(a) * k, sin(a) * k * .8); } x.drawImage(glow('#FFD84A'), -150, -150, 300, 300); Icons().weapon(x, R.k, 1.25, 2); x.restore(); };
// each arena is shut with whatever its owner had at hand; drawn 150 wide, the inside edge at x = 35 for the left one's mirror
const GATE = {
  scribble(x, w, h, r) { for (const [c, l, n] of [['#16181D', 5, 1], ['#2540B8', 3, 2], ['#16181D', 3, 3]]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); for (let y = 0, i = 0; y < h; y += 13 + n * 2, i++) x.lineTo(i % 2 ? 38 + r() * 14 : w - 12 - r() * 22, y + r() * 12); x.stroke(); } },
  chalk(x, w, h, r) { x.strokeStyle = 'rgba(246,243,230,.95)'; x.lineWidth = 4; for (let y = 0, i = 0; y < h; y += 46, i++) { for (let q = 0; q < 2; q++) { const a = 40 + (i % 2 ? -14 : 0) + q * 52; x.beginPath(); x.roundRect(a + r() * 3, y + 4 + r() * 3, 46, 36, 3); x.stroke(); x.fillStyle = 'rgba(246,243,230,.16)'; x.fill(); } } },
  barrier(x, w, h) { x.fillStyle = '#8b9299'; x.fillRect(84, 0, 13, h); for (let y = 20; y < h; y += 118) { x.save(); x.translate(w / 2 + 14, y); x.beginPath(); x.roundRect(-52, 0, 104, 44, 6); x.fillStyle = '#fff'; x.fill(); x.save(); x.clip(); x.fillStyle = '#D0121B'; for (let i = -3; i < 6; i++) path(x, [[i * 34 - 20, 44], [i * 34 - 2, 44], [i * 34 + 24, 0], [i * 34 + 6, 0]], 1), x.fill(); x.restore(); x.strokeStyle = '#0E0E0E'; x.lineWidth = 4; x.stroke(); x.fillStyle = '#FFB300'; circ(x, 0, -9, 10); x.fill(); x.stroke(); x.restore(); } },
  brush(x, w, h, r) { x.fillStyle = '#0D0C0C'; x.beginPath(); for (let y = 0; y <= h; y += 14) x.lineTo(40 + 9 * sin(y * .013) + r() * 6, y); for (let y = h; y >= 0; y -= 14) x.lineTo(112 + 14 * sin(y * .009 + 1) + r() * 16, y); x.fill(); x.strokeStyle = 'rgba(233,225,207,.45)'; for (let i = 0; i < 16; i++) { x.lineWidth = 1 + r() * 3; const a = 66 + r() * 58, y0 = r() * h; x.beginPath(); x.moveTo(a, y0); x.lineTo(a + r() * 8, y0 + 120 + r() * 380); x.stroke(); } },
  measure(x, w, h) { x.fillStyle = '#FFD84A'; x.fillRect(38, 0, 74, h); x.strokeStyle = '#0B2452'; x.lineWidth = 3; x.strokeRect(38, -5, 74, h + 10); for (let y = h - 10, i = 0; y > 0; y -= 20, i++) { x.lineWidth = i % 5 ? 2 : 4; seg(x, 38, y, 38 + (i % 5 ? 16 : 34), y); if (i % 5 === 0 && i) { x.fillStyle = '#0B2452'; text(x, String(i * 4), 78, y + 8, '20px "Share Tech Mono",monospace', '#0B2452'); } } },
  rock(x, w, h, r) { for (const [c, o] of [['#1C0B05', 0], ['#3A1A0E', 9]]) { x.fillStyle = c; x.beginPath(); x.moveTo(w, 0); for (let y = 0; y <= h; y += 54) x.lineTo(38 + o + (floor(y / 54) % 2 ? 24 : 0) + r() * 12, y); x.lineTo(w, h); x.closePath(); x.fill(); } x.strokeStyle = '#7A3A1C'; x.lineWidth = 3; for (let i = 0; i < 16; i++) { const y = r() * h; seg(x, 72 + r() * 20, y, 92 + r() * 30, y + 26 + r() * 30); } },
  orbit(x, w, h, r) { let p = null; for (let y = 10, i = 0; y < h; y += 92, i++) { const q = [i % 2 ? 48 : 84 + r() * 14, y]; if (p) { x.strokeStyle = 'rgba(255,227,161,.8)'; x.lineWidth = 3.4; seg(x, ...p, ...q); } p = q; } p = null; for (let y = 10, i = 0; y < h; y += 92, i++) { const a = i % 2 ? 48 : 92; x.drawImage(glow('#FFC24A'), a - 40, y - 40, 80, 80); x.fillStyle = '#fff'; path(x, Array.from({ length: 10 }, (_, k) => { const an = -PI / 2 + k * PI / 5, R = k % 2 ? 7 : 17; return [a + cos(an) * R, y + sin(an) * R]; }), 1); x.fill(); } x.strokeStyle = 'rgba(255,227,161,.35)'; x.lineWidth = 2; x.setLineDash([3, 8]); seg(x, 40, 0, 40, h); x.setLineDash([]); },
  magnet(x, w, h, r) { const L = 'NOPEBEDTIME!', C = ['#E0302A', '#2F8FE0', '#FFB300', '#58B947', '#8E44C9']; for (let y = h - 92, i = 0; y > -90; y -= 92, i++) { x.save(); x.translate(82, y + 46); x.rotate((r() - .5) * .28); text(x, L[(L.length - 1 - i % L.length)], 4, 40, '900 112px Overpass,sans-serif', 'rgba(60,50,40,.3)', 0, 'center'); text(x, L[(L.length - 1 - i % L.length)], 0, 35, '900 112px Overpass,sans-serif', C[i % 5], 0, 'center'); x.restore(); } },
  frame(x, w, h) { x.fillStyle = '#5A2E14'; x.fillRect(38, 0, 84, h); x.fillStyle = '#C99B3A'; x.fillRect(48, 0, 10, h); x.fillRect(102, 0, 10, h); x.strokeStyle = '#C99B3A'; x.lineWidth = 4; for (let y = 30; y < h; y += 96) { x.beginPath(); x.moveTo(80, y); x.bezierCurveTo(50, y + 20, 110, y + 46, 80, y + 66); x.stroke(); circ(x, 80, y + 80, 6); x.stroke(); } x.strokeStyle = '#2b1408'; x.lineWidth = 3; seg(x, 38, 0, 38, h); seg(x, 122, 0, 122, h); },
  torn(x, w, h, r) { x.fillStyle = 'rgba(60,50,30,.25)'; x.beginPath(); x.moveTo(w, 0); for (let y = 0; y <= h; y += 16) x.lineTo(32 + r() * 14, y); x.lineTo(w, h); x.fill(); x.fillStyle = '#8E2A12'; x.globalAlpha = .9; x.beginPath(); x.moveTo(w, 0); for (let y = 0; y <= h; y += 16) x.lineTo(46 + r() * 15, y); x.lineTo(w, h); x.fill(); x.globalAlpha = 1; x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath(); for (let y = 0; y <= h; y += 16) x.lineTo(41 + r() * 13, y); x.stroke(); },
  paint(x, w, h, r) { const C = ['#E0302A', '#2F8FE0', '#58B947', '#8E44C9', '#FF7A1A']; for (let i = 0; i < 5; i++) { x.fillStyle = C[i]; const a = 38 + i * 19; x.beginPath(); x.moveTo(a, 0); for (let y = 0; y <= h; y += 40) x.lineTo(a + r() * 7, y); x.lineTo(a + 24, h); for (let y = h; y >= 0; y -= 40) x.lineTo(a + 20 + r() * 9, y); x.fill(); } },
  crayons(x, w, h) { const C = ['#E0302A', '#FFB300', '#2F8FE0', '#58B947']; for (let y = h, i = 0; y > -40; y -= 236, i++) for (let k = 0; k < 2; k++) { const a = 38 + k * 42, c = C[(i + k * 2) % 4], Y = y - k * 110; x.fillStyle = c; x.fillRect(a, Y - 196, 38, 196); path(x, [[a + 3, Y - 196], [a + 35, Y - 196], [a + 24, Y - 232], [a + 14, Y - 232]], 1); x.fill(); x.fillStyle = 'rgba(0,0,0,.24)'; x.fillRect(a, Y - 180, 38, 8); x.fillRect(a, Y - 22, 38, 8); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(a + 5, Y - 190, 7, 186); } },
};
})();
// ---- a hint, drawn in the air by whoever is watching: only when a fight has gone nowhere for a while
(() => {
'use strict';
const { TAU, clamp, EASE } = window.Rig, { circ } = window.Worlds, P = window.GameClass.prototype, { abs, sin, min } = Math;
P.hints = function (dt) {
  const b = this.boss; if (this.tip) { this.tip.t += dt; if (this.tip.t > this.tip.d || !b || !b.live || b.open > 0) this.tip = null; } if (!b || !b.live || !b.K.tip || this.tip || b.open > 0) return; const bot = this.bot && this.bot.up ? this.bot : null, wait = (bot ? 13 : 24) + (b.told || 0) * 9; if (b.shutT < wait) return; b.told = (b.told || 0) + 1; b.shutT = 0; this.tip = { t: 0, d: 4.2, p: bot || this.me, k: b.k }; window.sfx('pop', this.tip.p.x); if (bot && bot.ground && bot.state === 'free') { bot.go('emote', 'point', { blend: .12 }); bot.express('shock', 2); }
};
P.hintPic = function (x, t) {
  const T = this.tip, b = this.boss; if (!T || !b) return; const p = T.p, k = EASE.B(clamp(T.t * 4)) * clamp((T.d - T.t) * 5), z = 1 / Math.max(.55, this.c.z); x.save(); x.translate(p.x, p.y - 172); x.scale(k * z * .92, k * z * .92); x.fillStyle = '#fff'; x.strokeStyle = '#111'; x.lineWidth = 4; if (p === this.me) { for (const [q, v, r] of [[0, 14, 5], [6, 2, 8]]) { circ(x, q, v, r); x.fill(); x.stroke(); } } else { x.beginPath(); x.moveTo(-12, -14); x.lineTo(0, 18); x.lineTo(16, -16); x.fill(); x.stroke(); } x.beginPath(); x.ellipse(0, -78, 92, 72, 0, 0, TAU); x.fill(); x.stroke(); if (p !== this.me) { x.beginPath(); x.moveTo(-10, -12); x.lineTo(1, 10); x.lineTo(14, -14); x.fill(); } x.translate(0, -78); x.beginPath(); x.ellipse(0, 0, 88, 68, 0, 0, TAU); x.clip(); x.lineCap = x.lineJoin = 'round'; b.pic(x, t); x.restore();
};
})();
