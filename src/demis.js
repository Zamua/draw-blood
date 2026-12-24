// The owners of the ten weapons. Each keeps to its own room, fights with the thing you came for, and has one habit you can use against it.
(() => {
'use strict';
const { D, TAU, lerp, clamp, rng, EASE, CLIPS, HEAD, STYLE, glow, wax, ribbon, curve } = window.Rig;
const { KIT, GUNS } = window.Fight, M = window.World, { W, kasa, circ, seg, path, text } = window.Worlds, { HAND, MONO, print } = window.Art, FXR = window.FXR, sfx = window.sfx, KINDS = window.BOSSK, { over, giant, gp, gu, eye } = window.BossKit;
const { sin, cos, abs, min, max, hypot, atan2, floor, PI, sign, round, sqrt } = Math, F = 1 / 60, r2 = v => round(v * 100) / 100;

// ---- things they throw or fire --------------------------------------------------------------------------------------------
const XS = window.XSHOT = {
  pel: (g, o) => g.shoot({ team: 1, x: o.x, y: o.y, vx: o.vx, vy: o.vy, life: .62, len: 40, w: 6, dmg: o.dmg, pow: .5, R: 4, color: '#2540B8' }),
  slug: (g, o) => g.shoot({ team: 1, x: o.x, y: o.y, vx: o.vx, vy: o.vy, life: 1.5, len: 52, w: 4.6, dmg: o.dmg, pow: .4, R: 4, color: '#E0302A' }),
  ray: (g, o) => { g.shoot({ team: 1, x: o.x, y: o.y, vx: o.vx, vy: o.vy, life: .9, len: 420, w: 9, dmg: o.dmg, pow: 1.1, up: 380, R: 8, uncut: 1, color: '#FFF6DA' }); g.muzzle(o.x, o.y, atan2(o.vy, o.vx), 2.4); },
  chalk: (g, o) => g.shoot({ team: 1, x: o.x, y: o.y, vx: o.vx, vy: o.vy, g: 700, life: 3, dmg: o.dmg, pow: .5, R: 9, draw(c, b, t) { c.save(); c.translate(b.x, b.y); c.rotate(b.t * 14); c.fillStyle = o.c || '#F6F3E6'; c.beginPath(); c.roundRect(-20, -6, 40, 12, 5); c.fill(); c.restore(); }, end(b, s) { s.puff(b.x, b.y, 4); } }),
  wax: (g, o) => g.shoot({ team: 1, x: o.x, y: o.y, vx: o.vx, vy: o.vy, g: 1100, life: 3, dmg: o.dmg, pow: .8, R: 14, uncut: 0, draw(c, b) { c.save(); c.translate(b.x, b.y); c.rotate(b.t * 11); c.fillStyle = ['#2F8FE0', '#58B947', '#FF9F1A'][(o.vx | 0) % 3 & 3] || '#2F8FE0'; c.fillRect(-34, -9, 56, 18); path(c, [[22, -9], [38, -2], [38, 2], [22, 9]], 1); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-28, -9, 5, 18); c.fillRect(12, -9, 5, 18); c.restore(); } }),
  glob: (g, o) => g.shoot({ team: 1, x: o.x, y: o.y, vx: o.vx, vy: o.vy, g: 1200, life: 4, dmg: o.dmg, pow: .7, R: 16, draw(c, b, t) { c.fillStyle = o.c || '#E0302A'; const v = hypot(b.vx, b.vy) || 1; c.beginPath(); c.ellipse(b.x, b.y, 17, 25, atan2(b.vy, b.vx) - PI / 2, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; circ(c, b.x - 5, b.y - 7, 5); c.fill(); }, end(b, s) { s.splat(b.x, M.floorAt(b.x, b.y - 60, 60), 70, o.c || '#E0302A', 4); sfx('blot', b.x); } }),
  arc: (g, o) => g.shoot({ team: 1, x: o.x, y: o.y, vx: o.vx, vy: 0, life: 1.5, dmg: o.dmg, pow: .9, R: 34, uncut: 0, draw(c, b) { const f = sign(b.vx); c.fillStyle = '#0D0C0C'; c.beginPath(); c.moveTo(b.x - f * 18, b.y - 74); c.quadraticCurveTo(b.x + f * 62, b.y, b.x - f * 18, b.y + 60); c.quadraticCurveTo(b.x + f * 26, b.y, b.x - f * 18, b.y - 74); c.fill(); } }),
};

// ---- what a person-shaped one has in common with the others -------------------------------------------------------------------
const lead = (x, y, p, t, g) => [(p.x + p.vx * .25 - x) / t, (p.y - 56 - y) / t - g * t / 2];
const man = o => ({
  demi: 1, zoom: .92, wcol: o.wcol, warn: o.warn, hp: o.hp, arm: o.arm ?? .3, poke: o.poke, on: o.on, feel: o.feel, props: o.props, gear: o.gear, tip: o.tip, hello: o.hello,
  init(b) { b.a = giant(b, { s: o.s, face: -1, look: { ...o.look }, clip: o.idle || 'idle', blade: o.blade ? { ...KIT[o.blade], type: o.blade, lv: 3, ...(o.bl || {}) } : null, gun: o.gun || null, gunLv: 3, front: o.front, back: o.back, hatCol: o.hatCol }); b.up_ = 0; b.rush = 0; b.mode = 0; b.v = [0, 0, 0, 0]; if (o.init) o.init(b); },
  brain: o.brain,
  tick(b, dt) { const a = b.a, g = b.g; if (!g.host && b.sx !== undefined && b.live) { b.x = lerp(b.x, b.sx, 1 - 2e-5 ** dt); b.up_ = lerp(b.up_, b.su || 0, 1 - 2e-5 ** dt); } b.y = b.floor(b.x); a.x = b.x; a.y = b.y - b.up_; a.air = !!b.air; a.step(dt); if (b.rush && b.live && g.rnd() < .8) g.ghost(a, o.look.color, .18); if (o.tick) o.tick(b, dt); },
  harm(b, p, dt) { if (b.rush) { const was = p.state === 'dodge' || p.state === 'air'; if (abs(p.x - b.x) < 44 * o.s && abs(p.y - (b.y - b.up_)) < 84 * o.s) { if (!p.hurt(b.rush * (.7 + b.tr * .3), sign(p.x - b.x) || b.a.face, { pow: 1.1, up: 420 }) && was && o.evade) o.evade(b, p); } } if (o.harm) o.harm(b, p, dt); },
  touch: (b, x, y, R) => { const J = b.a.J, s = o.s, n = (p, r) => hypot(x - p[0], y - p[1]) < r + R; return n(J.head, 15 * s) || n([(J.hip[0] + J.neck[0]) / 2, (J.hip[1] + J.neck[1]) / 2], 25 * s) || n([(J.kF[0] + J.kB[0]) / 2, J.kF[1]], 17 * s); },
  weak: b => b.a.J.mid, top: b => [b.a.J.head[0], b.a.J.head[1] - 26 * o.s], focus: b => [b.x, b.y - b.up_ * .5 - 90 * o.s], danger: o.danger,
  pack: b => [...gp(b.a), round(b.up_), b.rush, b.mode, b.air ? 1 : 0, b.v.map(q => round(q))], unpack(b, d) { b.sx = d[0]; gu(b.a, d); b.su = d[6]; b.rush = d[7]; b.mode = d[8]; b.air = !!d[9]; b.v = d[10]; },
  draw(b, x, t) { const a = b.a, l = a.look; if (o.under) o.under(b, x, t); if (b.flinch > .5) a.look = { ...l, color: '#E3262E', ...(l.fill ? { fill: '#FFD9D6' } : {}) }; a.render(x); a.look = l; if (o.draw) o.draw(b, x, t); },
  daze(b) { b.rush = 0; b.mode = 0; b.air = false; b.line = null; b.a.aim = null; b.a.play('stagger', { blend: .05, rate: .6 }); if (o.daze) o.daze(b); b.sink = 1; if (b.up_ > 0 && b.g.host) { const u0 = b.up_; b.a.play('flail', { blend: .05 }); b.g.run((function* () { yield* over(.32, u => { b.up_ = u0 * (1 - u * u); }); b.up_ = 0; b.a.play('down', { blend: .06 }); b.g.puff(b.x, b.y, 9); sfx('land', b.x); })()); } else b.g.run((function* () { yield .4; if (b.open > 0) b.a.play('kneel', { blend: .2 }); })()); },
  *wake(b, g) { b.a.play('getup', { rate: 1.6, blend: .1 }); yield .45; b.a.play(o.idle || 'idle', { blend: .12 }); },
  end(b) { b.rush = 0; b.mode = 0; b.up_ = 0; b.a.aim = null; b.a.play('slip', { blend: .1, rate: .6 }); if (o.end) o.end(b); }, fall(b, dt) { b.a.step(dt); },
});
const turn = (b, p) => { b.a.face = sign(p.x - b.x) || b.a.face; }, lo = (b, m = 80) => b.B.a[0] + m, hi = (b, m = 80) => b.B.a[1] - m, into = (b, x, m) => clamp(x, lo(b, m), hi(b, m));
function* pace(b, x, v, t1 = 1.4, clip = 'walk', stop = 16) { const a = b.a; x = into(b, x); a.play(clip, { keep: true, blend: .12 }); a.rate = v / ({ walk: 76, run: 428 }[clip] || 300) / (a.s / 1.25); let t = 0; while (abs(x - b.x) > stop && t < t1) { const dt = (yield 0) || F; t += dt; a.face = sign(x - b.x); b.x += a.face * v * dt; } a.rate = 1; }
function* leap(b, x1, h, d, clip = 'jump', to = 0) { const a = b.a, x0 = b.x, u0 = b.up_; x1 = into(b, x1); a.play(clip, { blend: .05 }); a.rate = clip === 'flip' ? .6 / d : 1; b.air = true; b.g.puff(b.x, b.y - u0, 5); sfx('leap', b.x); yield* over(d, u => { b.x = lerp(x0, x1, u); b.up_ = lerp(u0, to, u) + 4 * h * u * (1 - u); }); a.rate = 1; b.up_ = to; b.air = false; }

// little pictures of what to do, for a friend who has been watching
const X = x => { x.strokeStyle = '#E3262E'; x.lineCap = 'round'; x.lineWidth = 6; }, arrow = (x, a, b, c, d, col = '#E3262E') => { const q = atan2(d - b, c - a); x.strokeStyle = col; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 5; seg(x, a, b, c, d); path(x, [[c - cos(q - .6) * 13, d - sin(q - .6) * 13], [c, d], [c - cos(q + .6) * 13, d - sin(q + .6) * 13]]); x.stroke(); };
const wallP = x => { x.fillStyle = '#111'; x.fillRect(42, -36, 9, 72); }, body = (x, a, y, c = '#111', s = 1) => { x.strokeStyle = x.fillStyle = c; x.lineCap = 'round'; x.lineWidth = 5 * s; circ(x, a, y - 21 * s, 7 * s); x.fill(); seg(x, a, y - 14 * s, a, y + 4 * s); seg(x, a, y + 4 * s, a - 8 * s, y + 22 * s); seg(x, a, y + 4 * s, a + 8 * s, y + 22 * s); seg(x, a - 10 * s, y - 2 * s, a, y - 9 * s); seg(x, a + 10 * s, y - 2 * s, a, y - 9 * s); };

// ---- The Straightedge: everything in a line, as long as the line does not end in a wall ------------------------------------------
KINDS.d_ruler = man({
  s: 1.85, hp: 640, look: { kind: 'ink', color: '#F6F3E6', trail: '#F6F3E6' }, blade: 'ruler', bl: { len: 66 }, wcol: '#F6F3E6', warn: '#FF9A92', idle: 'stand',
  *brain(b, g) {
    const a = b.a, p = b.prey(); if (!p) { yield .4; return; } turn(b, p); const near = abs(p.x - b.x) < 260;
    if (near && g.rnd() < .5) { a.play('over', { rate: .62, blend: .1 }); yield .77; const x = b.x + a.face * 150; b.land(x, b.floor(x), 120, 17); b.wave(x, b.floor(x), 11, 600, 520); yield .85; a.play('stand', { blend: .2 }); yield .3; return; }
    const n = b.rage ? 3 : 2; for (let i = 0; i < n; i++) {
      const q = b.prey() || p; turn(b, q); const f = a.face, x1 = into(b, q.x + f * 430, 46), y1 = clamp(q.y - b.B.y, -420, 0), wall = x1 === b.B.a[0] + 46 || x1 === b.B.a[1] - 46; a.play('point', { blend: .08 }); b.mode = 1; b.v = [b.x, b.up_, x1, q.y < b.y - 60 ? -(q.y - b.y) : 0]; sfx('draw', b.x); yield b.rage ? .62 : .82; b.mode = 2; b.rush = 17; a.play('thrust', { rate: 1.2, blend: .02 }); const x0 = b.x, u0 = b.up_, u1 = b.v[3]; sfx('dash', b.x); g.streak(x0, b.y - 100 - u0, x1, b.y - 100 - u1, '#F6F3E6', 12); yield* over(.2, u => { b.x = lerp(x0, x1, u); b.up_ = lerp(u0, u1, u); }); b.rush = 0; b.mode = 0;
      if (wall) { sfx('slam', b.x); g.quake(12, b.x, b.y); b.v = [f, 0, 0, 0]; b.crack(2.9, 'wall'); return; } if (b.up_) { yield .12; const u2 = b.up_; yield* over(.22, u => { b.up_ = u2 * (1 - u * u); }); b.up_ = 0; } yield .28;
    } a.play('crossarms', { blend: .2 }); yield .7;
  },
  under(b, x, t) { if (b.mode === 1) { const [x0, u0, x1, u1] = b.v, y = b.y - 78; x.strokeStyle = '#FFE58A'; x.lineCap = 'round'; x.lineWidth = 5; const k = clamp((b.a.ct || 0) / .45), X = lerp(x0, x1, k), Y = lerp(y - u0, y - u1, k); seg(x, x0, y - u0, X, Y); x.lineWidth = 2; for (let i = 0; i < 14 * k; i++) { const u = i / 14; seg(x, lerp(x0, x1, u), lerp(y - u0, y - u1, u), lerp(x0, x1, u), lerp(y - u0, y - u1, u) + (i % 2 ? 10 : 18)); } x.fillStyle = '#FFE58A'; circ(x, X, Y, 7); x.fill(); } },
  front(x, J, a) { const [hx, hy] = J.head, s = a.s; x.strokeStyle = '#1C332B'; x.lineWidth = 1.6 * s; for (const q of [1, 8]) { circ(x, hx + a.face * q * s, hy - 1 * s, 3 * s); x.stroke(); } x.fillStyle = a.look.color; circ(x, hx - a.face * 6 * s, hy - 10 * s, 6 * s); x.fill(); },
  danger: (b, p) => b.mode === 2 || (b.mode === 1 && b.mt > (b.rage ? .4 : .6)) ? { x: p.x, r: 400, jump: 1 } : b.a.clip === 'over' && b.a.ct < .5 ? { x: b.x + b.a.face * 150, r: 160, now: b.a.ct > .36 } : null,
  tip: (x, t) => { wallP(x); const u = (t * .8) % 1; body(x, 22, 6, '#1E7BE0', .8); arrow(x, -46, 6, -2, 6, '#111'); },
});

// ---- King Doodle: two barrels, and then he has to look for the shells -------------------------------------------------------------
KINDS.d_shotgun = man({
  s: 2.1, hp: 1100, look: { kind: 'scribble', color: '#2540B8', trail: '#2540B8' }, gun: 'shotgun', idle: 'stand', wcol: '#2540B8',
  *brain(b, g) {
    const a = b.a, p = b.prey(); if (!p) { yield .4; return; } turn(b, p); const d = abs(p.x - b.x);
    if (d < 210) { a.play('swipe', { rate: 1.2, blend: .1 }); yield .64; const x = b.x + a.face * 130; b.land(x, b.floor(x), 130, 15, { h: 160 }); yield .45; }
    if (d > 760) yield* pace(b, p.x - a.face * 560, 210, 1.3); else if (g.rnd() < .5) { const x1 = p.x < (b.B.a[0] + b.B.a[1]) / 2 ? hi(b, 170) : lo(b, 170); if (abs(x1 - b.x) > 420) { a.play('land', { blend: .1 }); yield .3; yield* leap(b, x1, 400, .95, 'jump'); b.land(b.x, b.floor(b.x), 170, 18); b.wave(b.x, b.floor(b.x), 11, 600, 620); a.play('land'); yield .45; } }
    for (let i = 0; i < (b.rage ? 3 : 2); i++) { const q = b.prey() || p; turn(b, q); a.play('stand', { keep: true, blend: .1 }); b.mode = 1; let t = 0; const w = b.rage ? .62 : .85; while (t < w) { t += (yield 0) || F; if (t < w - .2) { turn(b, q); const s0 = a.J.sh; a.aim = clamp(atan2(abs(q.x - s0[0]), q.y - 60 - s0[1]) / D, 40, 150); } } b.mode = 0; const h = a.J.hF, an = a.aim * D, ux = a.face * sin(an), uy = cos(an), A = atan2(uy, ux); a.rec = 1; sfx('shotgun', b.x); g.quake(8, b.x, b.y); FXR.muz && FXR.muz(g, h[0] + ux * 60, h[1] + uy * 60, A, 2.4); for (let k = 0; k < 8; k++) { const r = A + (k / 7 - .5) * .52; b.shoot({ k: 'pel', x: h[0] + ux * 56, y: h[1] + uy * 56, vx: cos(r) * 1250, vy: sin(r) * 1250, dmg: 8 }); } yield .42; }
    a.aim = null; b.mode = 3; yield* b.spent(b.rage ? 2 : 2.5, 'look', { rate: 1 }); b.mode = 0; a.play('stand', { blend: .15 }); yield .35;
  },
  under(b, x, t) { if (b.mode === 1 && b.a.aim !== null) { const J = b.a.J, an = b.a.aim * D, A = atan2(cos(an), b.a.face * sin(an)); x.fillStyle = `rgba(211,18,27,${.1 + .05 * sin(t * 26)})`; path(x, [J.hF, [J.hF[0] + cos(A - .26) * 740, J.hF[1] + sin(A - .26) * 740], [J.hF[0] + cos(A + .26) * 740, J.hF[1] + sin(A + .26) * 740]], 1); x.fill(); } },
  back(x, J, a) { const s = a.s, f = a.face, t = a.sc.t; x.fillStyle = '#C8323A'; x.strokeStyle = '#2540B8'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(J.neck[0], J.neck[1]); x.quadraticCurveTo(J.hip[0] - f * 30 * s, J.hip[1] - 20 * s, J.hip[0] - f * (34 + 5 * sin(t * 3)) * s, J.hip[1] + 44 * s); x.lineTo(J.hip[0] - f * 2 * s, J.hip[1] + 40 * s); x.quadraticCurveTo(J.hip[0] - f * 2 * s, J.hip[1], J.neck[0] + f * 4 * s, J.neck[1] + 4 * s); x.fill(); x.stroke(); },
  front(x, J, a) { const [hx, hy] = J.head, s = a.s; x.fillStyle = '#FFD84A'; x.strokeStyle = '#2540B8'; x.lineWidth = 2.6; path(x, [[hx - 12 * s, hy - 8 * s], [hx - 15 * s, hy - 25 * s], [hx - 6 * s, hy - 16 * s], [hx, hy - 29 * s], [hx + 6 * s, hy - 16 * s], [hx + 15 * s, hy - 25 * s], [hx + 12 * s, hy - 8 * s]], 1); x.fill(); x.stroke(); },
  draw(b, x, t) { if (b.mode === 3) { const J = b.a.J, u = (t * 1.4) % 1; x.fillStyle = '#C8323A'; x.strokeStyle = '#111'; x.lineWidth = 2; for (let i = 0; i < 2; i++) { x.save(); x.translate(b.x + b.a.face * (54 + i * 26), b.y - 8 - abs(sin(t * 5 + i)) * 26); x.rotate(t * 7 + i); x.fillRect(-11, -6, 22, 12); x.strokeRect(-11, -6, 22, 12); x.restore(); } } },
  danger: (b, p) => b.mode === 1 ? { x: p.x, r: 400, jump: b.a.ct > .4 ? 1 : 0 } : b.a.clip === 'swipe' && b.a.ct < .77 ? { x: b.x + b.a.face * 130, r: 170, now: b.a.ct > .6 } : null,
  tip: (x, t) => { for (const q of [-34, -10]) { x.fillStyle = '#C8323A'; x.fillRect(q - 8, -14, 16, 26); x.fillStyle = '#FFD84A'; x.fillRect(q - 8, 6, 16, 8); X(x); seg(x, q - 11, -18, q + 11, 16); } arrow(x, 50, 0, 18, 0, '#1E7BE0'); },
});

// ---- The Painted Hunter: lives on ledges. A jump is a long time to be nowhere -------------------------------------------------------
KINDS.d_spear = man({
  s: 1.75, hp: 1400, look: { kind: 'pigment', color: '#7B1F0C', trail: '#7B1F0C', tex: 0 }, blade: 'spear', bl: { tassel: '#E3262E', len: 70 }, idle: 'shield', wcol: '#5B1A0B', warn: '#FFE08A',
  *brain(b, g) {
    const a = b.a, p = b.prey(); if (!p) { yield .4; return; } turn(b, p); const S = b.B.steps, fly = function* (x, h, d, to) { a.play('stomp', { blend: .1, rate: 1.2 }); yield .34; b.mode = 1; yield* leap(b, x, h, d, 'flip', to); b.mode = 0; };
    if (g.rnd() < .62) {
      const T = S.filter(s => abs((s[0] + s[1]) / 2 - b.x) > 200).sort((s, q) => abs((q[0] + q[1]) / 2 - p.x) - abs((s[0] + s[1]) / 2 - p.x))[0], c = clamp((T[0] + T[1]) / 2, T[0] + 60, T[1] - 60); yield* fly(c, 170, .95, b.y - T[2]); a.play('land'); yield .25;
      for (let i = 0; i < (b.rage ? 4 : 3); i++) { const q = b.prey() || p; turn(b, q); a.play('throw', { rate: .85, blend: .1 }); yield .55; const h = a.J.hF, v = lead(h[0], h[1], q, .55, 260); b.shoot({ k: 'spear', x: h[0], y: h[1], vx: v[0], vy: v[1], dmg: 13 }); sfx('whoosh', b.x); yield b.rage ? .3 : .46; }
      const q = b.prey() || p, x1 = q.x + q.vx * .3; turn(b, q); yield* fly(x1, 210, .92, 0); b.land(b.x, b.floor(b.x), 125, 19); b.wave(b.x, b.floor(b.x), 12, 600, 560); a.play('thrust', { at: .19, rate: 0 }); yield* b.spent(1.2, 'thrust', { at: .19, rate: .02 }); a.play('shield', { blend: .15 }); yield .4;
    } else { if (abs(p.x - b.x) > 420) yield* pace(b, p.x - a.face * 340, 330, .9, 'run'); turn(b, p); a.play('thrust', { rate: .3, blend: .1 }); yield .55; const x0 = b.x, x1 = into(b, b.x + a.face * 520); b.rush = 17; a.play('dash', { blend: .02 }); sfx('dash', b.x); yield* over(.24, u => { b.x = lerp(x0, x1, u); }); b.rush = 0; a.play('land'); yield .6; a.play('shield', { blend: .15 }); yield .3; }
  },
  feel(b, o) { if (b.mode === 1 && b.up_ > 50) { sfx('smack', b.x); b.crack(3, 'air'); } },
  danger: (b, p) => b.mode === 1 && abs(p.x - b.x) < 240 ? { x: b.x, r: 260, now: b.up_ < 150 } : b.rush || (b.a.clip === 'thrust' && b.a.rate < .5 && b.a.ct > .1 && b.open <= 0) ? { x: p.x, r: 400, jump: 1 } : null,
  tip: (x, t) => { const u = .5 + .5 * sin(t * 3); x.setLineDash([6, 6]); x.strokeStyle = '#111'; x.lineWidth = 3; x.beginPath(); x.arc(0, 26, 44, PI, TAU); x.stroke(); x.setLineDash([]); body(x, 0, -14, '#8E2A12', .7); arrow(x, -40, 34, -14, 4, '#1E7BE0'); },
});

// ---- Fingers: a lot of paint and no plan. Flowers bounce ------------------------------------------------------------------------------
const PAINT = ['#E0302A', '#2F8FE0', '#58B947', '#8E44C9'];
KINDS.d_launcher = {
  demi: 1, zoom: .92, hp: 2300, arm: .3, wcol: '#8E44C9', top: b => [b.x, b.y - b.up_ - 210],
  init(b) { b.up_ = 0; b.sq = 0; b.fl = 0; b.vy_ = 0; b.v = [0, 0]; b.spring = M.SPRINGS.find(s => s.room === b.B.art); },
  *brain(b, g) {
    const p = b.prey(); if (!p) { yield .4; return; } if (g.rnd() < .3) { yield* over(.5, u => { b.sq = .35 * sin(u * PI * 3) ** 2; }); for (let i = 0; i < (b.rage ? 6 : 4); i++) { const q = b.prey() || p, t = g.r(.75, 1), v = lead(b.x, b.y - 170, q, t, 1200); b.shoot({ k: 'glob', x: b.x, y: b.y - 170, vx: v[0] + g.r(-150, 150), vy: v[1], dmg: 11, c: PAINT[i % 4] }); sfx('blot', b.x); b.sq = -.2; yield .2; } b.sq = 0; yield .6; return; }
    for (let i = 0; i < (b.rage ? 4 : 3); i++) { const q = b.prey() || p; yield* over(b.rage ? .3 : .42, u => { b.sq = .4 * u; }); const x0 = b.x, x1 = into(b, clamp(q.x + q.vx * .12, b.x - 700, b.x + 700), 130); sfx('leap', b.x); yield* over(.82, u => { b.x = lerp(x0, x1, u); b.up_ = 4 * 330 * u * (1 - u); b.sq = -.22 * sin(u * PI); }); b.up_ = 0; const s = b.spring; if (s && abs(b.x - s.x) < 105) { yield* this.boing(b, g); return; } b.land(b.x, b.B.y, 160, 19); g.splat(b.x, b.B.y, 150, PAINT[i % 4], 5); yield* over(.24, u => { b.sq = .42 * (1 - u); }); yield b.rage ? .22 : .4; } yield .7;
  },
  *boing(b, g) { const x0 = b.x, x1 = into(b, b.x + (b.x < (b.B.a[0] + b.B.a[1]) / 2 ? 260 : -260), 150); b.ev('boing'); yield* over(1.05, u => { b.x = lerp(x0, x1, u); b.up_ = 4 * 520 * u * (1 - u); b.fl = u * 3.5 * TAU / 2; b.sq = -.2; }); b.up_ = 0; b.fl = PI; b.sq = .3; sfx('slam', b.x); g.quake(14, b.x, b.y); b.crack(3.4, 'flip'); },
  on: { boing(b) { if (b.spring) b.spring.t = 0; sfx('boing', b.x); } }, daze(b) { b.fl = PI; b.up_ = 0; }, *wake(b) { yield* over(.4, u => { b.fl = PI * (1 - u); b.up_ = 120 * sin(PI * u); }); b.fl = b.up_ = 0; },
  tick(b, dt) { if (!b.g.host && b.sx !== undefined && b.live) { const k = 1 - 1e-5 ** dt; b.x = lerp(b.x, b.sx, k); b.up_ = lerp(b.up_, b.su, k); } b.y = b.floor(b.x); }, harm(b, p) { if (b.up_ > 30 && b.open <= 0) b.contact(p, b.x, b.y - b.up_ - 90, 86, 15); },
  touch: (b, x, y, R) => hypot((x - b.x) / 1.08, y - (b.y - b.up_ - 92)) < 98 + R, weak: b => [b.x, b.y - b.up_ - 92], focus: b => [b.x, b.y - 160 - b.up_ * .4], danger: (b, p) => b.up_ > 20 && abs(p.x - b.x) < 260 ? { x: b.x, r: 230, now: b.up_ < 150 } : null,
  pack: b => [round(b.x), round(b.up_), r2(b.sq), r2(b.fl)], unpack(b, d) { b.sx = d[0]; b.su = d[1]; b.sq = d[2]; b.fl = d[3]; },
  draw(b, x, t) {
    const R = 98, f = floor(t * 8), col = b.flinch > .5 ? '#FFB3AE' : '#FF9F1A'; x.save(); x.translate(b.x, b.y - b.up_ - R * (1 - b.sq * .5)); x.rotate(b.fl); x.scale(1 + b.sq * .7, 1 - b.sq * .6); x.lineCap = 'round'; const r = rng(7); x.fillStyle = col; x.beginPath(); for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU, q = R * (1 + .05 * sin(i * 3 + t * 5)); x.lineTo(cos(a) * q * 1.06, sin(a) * q); } x.fill();
    for (let i = 0; i < 46; i++) { const a = r() * TAU, q = sqrt(r()) * R * .86; x.fillStyle = ['rgba(255,255,255,.28)', 'rgba(200,90,0,.28)', 'rgba(224,48,42,.35)', 'rgba(255,210,31,.6)'][i % 4]; x.beginPath(); x.ellipse(cos(a) * q, sin(a) * q, 9, 12, a, 0, TAU); x.fill(); }
    for (const [d, c] of [[-1, '#E0302A'], [1, '#2F8FE0']]) { x.save(); x.translate(d * R * 1.02, -8); x.rotate(d * (.9 + .3 * sin(t * 6 + d) - b.sq)); x.scale(2.1, 2.1); x.strokeStyle = x.fillStyle = c; x.lineWidth = 8; seg(x, 0, 26, 0, 8); x.beginPath(); x.ellipse(0, 0, 13, 14, 0, 0, TAU); x.fill(); x.lineWidth = 6.4; for (const [q, l] of [[-.6, 27], [-.2, 32], [.2, 31], [.6, 26]]) seg(x, sin(q) * 9, -cos(q) * 9, sin(q) * l, -cos(q) * l); x.restore(); }
    const la = eye(b, b.x, b.y - 100) - b.fl; for (const q of [-28, 22]) { x.fillStyle = '#fff'; circ(x, q, -20, 21); x.fill(); x.lineWidth = 4; x.strokeStyle = '#3a2412'; x.stroke(); if (b.open > 0) { x.lineWidth = 5; x.beginPath(); for (let a = 0; a < 11; a += .4) x.lineTo(q + cos(a + t * 6) * a * 1.4, -20 + sin(a + t * 6) * a * 1.4); x.stroke(); } else { circ(x, q + cos(la) * 9, -20 + sin(la) * 9, 8); x.fillStyle = '#3a2412'; x.fill(); } } x.strokeStyle = '#3a2412'; x.lineWidth = 7; x.beginPath(); if (b.open > 0) x.arc(-3, 48, 17, PI, TAU); else x.arc(-3, 24, 30, .25, PI - .25); x.stroke(); x.restore();
  },
  end(b) { b.sq = .8; }, fall(b, dt) { b.sq = min(1.5, b.sq + dt); b.up_ = max(0, b.up_ - 900 * dt); },
  tip: (x, t) => { x.save(); x.translate(0, 42); x.scale(.62, .62); M.flower(x, 0, 0, .3 * sin(t * 8), '#FF7A1A', 1); x.restore(); arrow(x, 0, -44, 0, -20, '#111'); },
};

// ---- Big Sister: three big ones, and then her arms hurt -----------------------------------------------------------------------------------
KINDS.d_crayon = man({
  s: 2.2, hp: 2600, look: { kind: 'crayon', color: '#D5338B', trail: '#D5338B', paper: '#FFFDF5' }, blade: 'crayon', bl: { len: 70 }, idle: 'idle', wcol: '#D5338B',
  *brain(b, g) {
    const a = b.a, p = b.prey(); if (!p) { yield .4; return; } turn(b, p); if (abs(p.x - b.x) > 900 && g.rnd() < .5 || g.rnd() < .22) { a.play('facepalm', { blend: .1 }); yield .3; for (let i = 0; i < (b.rage ? 5 : 3); i++) { const q = b.prey() || p; turn(b, q); a.play('throw', { rate: 1.1, blend: .08 }); yield .4; const h = a.J.hF, v = lead(h[0], h[1], q, .75, 1100); b.shoot({ k: 'wax', x: h[0], y: h[1], vx: v[0], vy: v[1], dmg: 13 }); yield .18; } a.play('idle', { blend: .15 }); yield .5; return; }
    yield* pace(b, p.x - a.face * 190, b.rage ? 470 : 380, 1.7, 'run', 30); const n = b.rage ? 4 : 3; for (let i = 0; i < n; i++) { const q = b.prey() || p, last = i === n - 1; turn(b, q); a.play('over', { rate: last ? .62 : .82, blend: .08 }); const w = .48 / (last ? .62 : .82), x0 = b.x, x1 = into(b, clamp(q.x - a.face * 150, b.x - 240, b.x + 240)); yield* over(w, u => { b.x = lerp(x0, x1, EASE.S(clamp(u * 1.3 - .3))); }); const x = b.x + a.face * 165; b.land(x, b.floor(x), last ? 190 : 135, last ? 24 : 17); if (last) b.wave(x, b.floor(x), 14, 680, 900); yield last ? .34 : .3; }
    yield* b.spent(b.rage ? 2.1 : 2.6, 'kneel', { rate: .8 }); a.play('getup', { rate: 1.5 }); yield .45; a.play('idle', { blend: .15 }); yield .3;
  },
  front(x, J, a) { const [hx, hy] = J.head, s = a.s, t = a.sc.t, R = HEAD * 1.3 * s; x.lineCap = 'round'; x.strokeStyle = wax('#E8A21A', .82, 2); x.lineWidth = 4.5 * s; for (const d of [-1, 1]) { x.beginPath(); x.moveTo(hx + d * R * .8, hy - R * .3); x.quadraticCurveTo(hx + d * R * 1.9, hy - R * .7 + sin(t * 5 + d) * 5, hx + d * R * 1.8, hy + R * .8 + sin(t * 4) * 8); x.stroke(); x.fillStyle = '#E0302A'; circ(x, hx + d * R * 1.05, hy - R * .42, 3.6 * s); x.fill(); } x.strokeStyle = wax('#E8A21A', .8, 2); x.lineWidth = 3 * s; for (let i = 0; i < 5; i++) seg(x, hx - R * .7 + i * R * .34, hy - R * .95, hx - R * .5 + i * R * .32, hy - R * .5); const n = J.hip; x.fillStyle = wax('#8E44C9', .8, 2); path(x, [[n[0] - 7 * s, n[1] - 9 * s], [n[0] + 7 * s, n[1] - 9 * s], [n[0] + 20 * s, n[1] + 15 * s], [n[0] - 20 * s, n[1] + 15 * s]], 1); x.fill(); },
  danger: (b, p) => b.a.clip === 'over' && b.a.ct < .5 ? { x: b.x + b.a.face * 165, r: 200, now: b.a.ct > .34 } : null,
  tip: (x, t) => { for (let i = 0; i < 3; i++) { x.strokeStyle = '#111'; x.lineWidth = 5; x.lineCap = 'round'; seg(x, -44 + i * 22, -26, -36 + i * 22, 22); } arrow(x, 22, 0, 50, 0, '#1E7BE0'); },
});

// ---- The Foreman: a very big sign, and always the same side of it ----------------------------------------------------------------------------
KINDS.d_sign = man({
  s: 2.05, hp: 1500, look: { kind: 'sign', color: '#0E0E0E', trail: '#0E0E0E' }, blade: 'sign', idle: 'block', wcol: '#0E0E0E',
  arm: (b, o) => (o.x - b.x) * b.a.face > -10 && !b.stuck_ ? .04 : .85,
  *brain(b, g) {
    const a = b.a, p = b.prey(); if (!p) { yield .4; return; } b.stuck_ = 0; a.play('block', { keep: true, blend: .15 }); const f = sign(p.x - b.x) || 1; if (f !== a.face) { yield b.rage ? .55 : .95; a.face = f; sfx('foot', b.x); yield .25; return; }
    if (g.rnd() < .45) { sfx('whistle', b.x, { v: .6 }); a.play('stomp', { blend: .1, rate: 1.3 }); yield .6; a.play('block', { blend: .06 }); b.rush = 16; let t = 0, past = 0; const v = b.rage ? 760 : 620; while (t < 2.6) { const dt = (yield 0) || F; t += dt; b.x += a.face * v * dt; if (g.rnd() < .5) g.puff(b.x - a.face * 40, b.y, 1, a.face); if (b.x < lo(b, 60) || b.x > hi(b, 60)) { b.x = into(b, b.x, 60); b.rush = 0; sfx('slam', b.x); g.quake(16, b.x, b.y); b.crack(2.8, 'wall'); return; } if ((p.x - b.x) * a.face < -90) past += dt; if (past > (b.rage ? .5 : .3)) break; } b.rush = 0; yield .5; return; }
    if (abs(p.x - b.x) > 260) yield* pace(b, p.x - a.face * 200, 190, 1.2); a.play('over', { rate: b.rage ? .72 : .58, blend: .1 }); yield .48 / (b.rage ? .72 : .58); const x = b.x + a.face * 180; b.land(x, b.floor(x), 150, 22); if (b.rage) b.wave(x, b.floor(x), 13, 640, 700); b.stuck_ = 1; yield* b.spent(b.rage ? 1.6 : 2.1, 'tug'); b.stuck_ = 0; a.play('block', { blend: .2 }); yield .35;
  },
  front(x, J, a) { const s = a.s, dx = J.head[0] - J.neck[0], dy = J.head[1] - J.neck[1], h = [J.head[0] + dx * .42, J.head[1] + dy * .42]; x.fillStyle = '#FFC814'; x.strokeStyle = '#0E0E0E'; x.lineWidth = 2; x.save(); x.translate(...h); x.scale(a.face * s, s); x.beginPath(); x.arc(0, -3, 12, PI, 0); x.lineTo(18, -3); x.lineTo(18, 0); x.lineTo(-12, 0); x.closePath(); x.fill(); x.stroke(); x.restore(); x.strokeStyle = '#FFC814'; x.lineWidth = 3.4 * s; x.lineCap = 'butt'; for (const q of [.3, .62]) seg(x, lerp(J.neck[0], J.hip[0], q) - 8 * s, lerp(J.neck[1], J.hip[1], q), lerp(J.neck[0], J.hip[0], q) + 8 * s, lerp(J.neck[1], J.hip[1], q)); },
  danger: (b, p) => b.rush ? (p.x - b.x) * b.a.face > -40 && abs(p.x - b.x) < 260 ? { x: p.x, r: 400, jump: 1 } : null : b.a.clip === 'over' && b.a.ct < .5 ? { x: b.x + b.a.face * 180, r: 190, now: b.a.ct > .36 } : null,
  tip: (x, t) => { x.fillStyle = '#D0121B'; path(x, Array.from({ length: 8 }, (_, i) => [-14 + cos((i + .5) * PI / 4) * 19, sin((i + .5) * PI / 4) * 19]), 1); x.fill(); body(x, 14, 6, '#111', .8); x.setLineDash([5, 5]); x.strokeStyle = '#1E7BE0'; x.lineWidth = 4; x.beginPath(); x.arc(4, 12, 42, PI * 1.05, PI * 1.92); x.stroke(); x.setLineDash([]); arrow(x, 42, -2, 34, 14, '#1E7BE0'); },
});

// ---- The Quiet One: one flash, one cut. Be somewhere else in between ------------------------------------------------------------------------------
KINDS.d_katana = man({
  s: 1.62, hp: 2200, look: { kind: 'brush', color: '#0D0C0C', trail: '#0D0C0C' }, blade: 'katana', bl: { wrap: '#C2242A' }, idle: 'crossarms', hatCol: '#C2242A', wcol: '#0D0C0C',
  *brain(b, g) {
    const a = b.a, p = b.prey(); if (!p) { yield .4; return; } turn(b, p); const k = g.rnd();
    if (k < .58) { if (abs(p.x - b.x) < 260) { yield* leap(b, b.x - a.face * 460, 150, .5, 'backflip'); a.play('land'); yield .2; } const n = b.rage ? 3 : 1 + (g.rnd() < .4); for (let i = 0; i < n; i++) { const q = b.prey() || p; turn(b, q); a.play('bowdown', { blend: .12, rate: .7 }); yield i ? .28 : g.r(.5, 1.1); b.mode = 1; sfx('glint', b.x); yield b.rage ? .3 : .38; b.mode = 2; const x0 = b.x, x1 = into(b, q.x + a.face * 380, 60); b.rush = 24; a.play('dash', { blend: .01 }); sfx('dash', b.x); g.streak(x0, b.y - 74, x1, b.y - 74, '#0D0C0C', 13, .5); yield* over(.17, u => { b.x = lerp(x0, x1, u); }); b.rush = 0; b.mode = 0; yield .16; sfx('slash', b.x); yield i < n - 1 ? .2 : .7; } a.play('crossarms', { blend: .2 }); yield .5; }
    else if (k < .82) { if (abs(p.x - b.x) > 230) yield* pace(b, p.x - a.face * 170, 430, .8, 'run', 24); for (const [c, w, r] of [['slashA', .5, .42], ['slashB', .36, .5], ['over', .72, .66]]) { turn(b, b.prey() || p); a.play(c, { rate: r, blend: .08 }); const x0 = b.x, x1 = into(b, b.x + a.face * 90); yield* over(w - .1, u => { b.x = lerp(x0, x1, u); }); yield .1; const x = b.x + a.face * 115; b.land(x, b.floor(x), 110, c === 'over' ? 21 : 14, { style: 3, h: 150 }); sfx('slash', b.x); yield .22; } yield* b.spent(1.3, 'land', { rate: .3 }); a.play('crossarms', { blend: .2 }); yield .3; }
    else { for (let i = 0; i < (b.rage ? 3 : 2); i++) { turn(b, b.prey() || p); a.play('over', { rate: .8, blend: .1 }); yield .6; b.shoot({ k: 'arc', x: b.x + a.face * 60, y: b.y - (i % 2 ? 150 : 62), vx: a.face * 820, vy: 0, dmg: 16 }); sfx('slash', b.x); yield .35; } a.play('crossarms', { blend: .2 }); yield .5; }
  },
  evade(b, p) { if (b.miss_ > b.t) return; b.miss_ = b.t + .5; b.crack(2.5, 'miss'); },
  front: (x, J, a) => { const s = a.s; x.save(); x.translate(J.head[0], J.head[1] - 5 * s); x.fillStyle = '#0D0C0C'; path(x, [[-23 * s, 2 * s], [0, -16 * s], [23 * s, 2 * s]], 1); x.fill(); x.strokeStyle = '#C2242A'; x.lineWidth = 2.4; seg(x, -10 * s, -4 * s, 10 * s, -4 * s); x.restore(); },
  draw(b, x, t) { if (b.mode === 1) { const h = b.a.J.hF, u = clamp(1 - abs((t * 6) % 2 - 1)), R = 74 + 40 * u; x.fillStyle = '#fff'; x.strokeStyle = '#C2242A'; x.lineWidth = 3; path(x, [[h[0], h[1] - R], [h[0] + 8, h[1] - 8], [h[0] + R, h[1]], [h[0] + 8, h[1] + 8], [h[0], h[1] + R], [h[0] - 8, h[1] + 8], [h[0] - R, h[1]], [h[0] - 8, h[1] - 8]], 1); x.fill(); x.stroke(); } },
  danger: (b, p) => b.mode === 1 ? { x: p.x, r: 400, now: 1 } : ['slashA', 'slashB', 'over'].includes(b.a.clip) && b.open <= 0 ? { x: b.x + b.a.face * 115, r: 150, now: 1 } : null,
  tip: (x, t) => { const u = (t * 1.2) % 1, R = 14 + 8 * sin(t * 9); x.fillStyle = '#F6B81A'; path(x, [[-34, -R], [-31, -3], [-34 + R, 0], [-31, 3], [-34, R], [-37, 3], [-34 - R, 0], [-37, -3]], 1); x.fill(); arrow(x, -14, 0, 4, 0, '#111'); x.strokeStyle = '#1E7BE0'; x.lineWidth = 6; x.beginPath(); x.arc(32, 0, 15, t * 7, t * 7 + 4.6); x.stroke(); },
});

// ---- The Inspector: measures twice, sprays once -----------------------------------------------------------------------------------------------------
KINDS.d_smg = man({
  s: 1.7, hp: 1800, look: { kind: 'outline', color: '#1D55AE', fill: '#F6FAFF', trail: '#1D55AE' }, gun: 'smg', idle: 'stand', wcol: '#12306B', warn: '#E0302A',
  *brain(b, g) {
    const a = b.a, p = b.prey(); if (!p) { yield .4; return; } turn(b, p); const d = abs(p.x - b.x);
    if (d < 330) { a.play('stomp', { blend: .1, rate: 1.5 }); yield .28; yield* leap(b, p.x < (b.B.a[0] + b.B.a[1]) / 2 ? hi(b, 150) : lo(b, 150), 380, .9, 'backflip'); a.play('land'); yield .25; turn(b, b.prey() || p); }
    if (g.rnd() < .34) { a.play('point', { blend: .1 }); sfx('whistle', b.x, { v: .5 }); yield .3; for (let i = 0; i < (b.rage ? 5 : 3); i++) { const q = b.prey() || p, x = into(b, q.x + q.vx * .35, 60); b.omen(x, b.floor(x), .78, 105, 18, 'stamp'); yield b.rage ? .34 : .5; } yield .6; a.play('stand', { blend: .15 }); yield .3; return; }
    a.play('stand', { keep: true, blend: .1 }); for (let k = 0; k < (b.rage ? 2 : 1); k++) { const up = g.rnd() < .5 !== !!k, A0 = up ? 97 : 66, A1 = up ? 66 : 97; b.mode = up ? 1 : 2; a.aim = A0; sfx('equip', b.x); let t = 0; while (t < .75) { t += (yield 0) || F; turn(b, p); a.aim = A0; } let n = 0; t = 0; const T = 1.45; while (t < T) { t += (yield 0) || F; a.aim = lerp(A0, A1, clamp(t / T)); while (n < t / .085) { n++; const h = a.J.hF, an = a.aim * D, ux = a.face * sin(an), uy = cos(an); b.shoot({ k: 'slug', x: h[0] + ux * 40, y: h[1] + uy * 40, vx: ux * 1150, vy: -uy * -1150, dmg: 9 }); a.rec = .7; sfx('smg', b.x); } } b.mode = 0; yield .2; }
    a.aim = null; b.mode = 3; yield* b.spent(b.rage ? 1.9 : 2.4, 'shake'); b.mode = 0; a.play('stand', { blend: .15 }); yield .3;
  },
  under(b, x, t) { if ((b.mode === 1 || b.mode === 2) && b.a.aim !== null) { const h = b.a.J.hF, an = b.a.aim * D, ux = b.a.face * sin(an), uy = cos(an); x.strokeStyle = 'rgba(224,48,42,.7)'; x.lineWidth = 2.4; x.setLineDash([13, 9]); seg(x, h[0], h[1], h[0] + ux * 1500, h[1] + uy * 1500); x.setLineDash([]); const q = atan2(uy, ux); x.lineWidth = 3; x.beginPath(); x.arc(h[0], h[1], 150, b.a.face > 0 ? min(q, -.42) : q, b.a.face > 0 ? .14 : q + .5, false); x.stroke(); } },
  front: (x, J, a) => { window.Foes.helmet(x, J, a); const s = a.s, f = a.face; x.strokeStyle = '#1D55AE'; x.fillStyle = '#F6FAFF'; x.lineWidth = 2; const h = J.hB; x.save(); x.translate(h[0], h[1]); x.rotate(.2 * f); x.fillRect(-9 * s, -13 * s, 18 * s, 25 * s); x.strokeRect(-9 * s, -13 * s, 18 * s, 25 * s); for (let i = 0; i < 4; i++) seg(x, -6 * s, (-7 + i * 5) * s, 6 * s, (-7 + i * 5) * s); x.restore(); },
  draw(b, x, t) { if (b.mode === 3) { const h = b.a.J.hF; x.drawImage(glow('#FF5A2A'), h[0] - 60, h[1] - 60, 120, 120); x.strokeStyle = 'rgba(120,140,170,.7)'; x.lineWidth = 5; x.lineCap = 'round'; for (let i = 0; i < 3; i++) { const u = (t * .9 + i / 3) % 1; x.globalAlpha = 1 - u; x.beginPath(); x.moveTo(h[0] - 14 + i * 14, h[1] - 20 - u * 90); x.quadraticCurveTo(h[0] - 30 + i * 16, h[1] - 40 - u * 90, h[0] - 10 + i * 12, h[1] - 60 - u * 90); x.stroke(); } x.globalAlpha = 1; } },
  danger: (b, p) => { for (const m of b.omens) if (!m.done && abs(m.x - p.x) < 140) return { x: m.x, r: 130, now: m.t > m.d - .22 }; return b.mode === 1 || b.mode === 2 ? { x: p.x, r: 400, jump: 1 } : null; },
  tip: (x, t) => { x.fillStyle = '#fff'; x.strokeStyle = '#111'; x.lineWidth = 4; x.fillRect(-6, -8, 34, 40); x.strokeRect(-6, -8, 34, 40); seg(x, -6, -8, 28, 32); seg(x, 28, -8, -6, 32); body(x, 44, 12, '#1E7BE0', .7); x.strokeStyle = '#E3262E'; x.setLineDash([8, 7]); for (const q of [-18, 2, 20]) seg(x, -54, q, -14, q); x.setLineDash([]); },
});

// ---- The Lookout: very good at far away. Not at all good at near ---------------------------------------------------------------------------------------
KINDS.d_rifle = man({
  s: 1.6, hp: 2700, look: { kind: 'star', color: '#FFD0DE', glow: '#FF5C8E' }, gun: 'rifle', idle: 'kneel', wcol: '#FFE9B8', warn: '#FF9DB8', arm: .22,
  *brain(b, g) {
    const a = b.a, p = b.prey(); if (!p) { yield .4; return; } turn(b, p); if (abs(p.x - b.x) < 380) { a.play('gasp', { blend: .05 }); yield .42; b.mode = 4; yield* leap(b, p.x < (b.B.a[0] + b.B.a[1]) / 2 ? hi(b, 150) : lo(b, 150), 470, 1.7, 'flip'); b.mode = 0; a.play('land'); yield .3; return; }
    for (let i = 0; i < 3; i++) { const q = b.prey() || p; if (abs(q.x - b.x) < 340) return; a.play('kneel', { keep: true, blend: .15 }); b.mode = 1; sfx('tick', b.x); let t = 0; const w = b.rage ? .95 : 1.3; while (t < w) { t += (yield 0) || F; if (t < w - .32) { turn(b, q); const s0 = a.J.sh; a.aim = clamp(atan2(abs(q.x - s0[0]), q.y - 62 - s0[1]) / D, 20, 165); } else b.mode = 2; } const h = a.J.hF, an = a.aim * D, ux = a.face * sin(an), uy = cos(an); a.rec = 1; b.mode = 0; sfx('rifle', b.x); g.quake(9, b.x, b.y); b.shoot({ k: 'ray', x: h[0] + ux * 50, y: h[1] + uy * 50, vx: ux * 4300, vy: uy * 4300, dmg: 24 }); yield b.rage ? .3 : .5; }
    a.aim = null; b.mode = 3; yield* b.spent(b.rage ? 1.6 : 2.1, 'look'); b.mode = 0; yield .2;
  },
  feel(b, o) { if (!o.shot && !o.quiet && b.mode !== 3 || b.mode === 4) b.crack(2.8, 'near'); },
  under(b, x, t) { if ((b.mode === 1 || b.mode === 2) && b.a.aim !== null) { const h = b.a.J.hF, an = b.a.aim * D, ux = b.a.face * sin(an), uy = cos(an); let l = 60; while (l < 2400 && !M.solid(h[0] + ux * l, h[1] + uy * l)) l += 24; x.strokeStyle = b.mode === 2 ? '#fff' : 'rgba(255,92,142,.75)'; x.lineWidth = b.mode === 2 ? 5 : 2.4; seg(x, h[0], h[1], h[0] + ux * l, h[1] + uy * l); circ(x, h[0] + ux * l, h[1] + uy * l, 9); x.fillStyle = '#FF5C8E'; x.fill(); } },
  danger: (b, p) => b.mode === 2 ? { x: p.x, r: 400, now: 1 } : null,
  tip: (x, t) => { x.fillStyle = '#6E7379'; for (const q of [-30, 6]) { x.beginPath(); x.roundRect(q - 8, -8, 18, 40, 6); x.fill(); } body(x, -48, 12, '#1E7BE0', .6); arrow(x, -40, -22, 34, -22, '#1E7BE0'); body(x, 46, 12, '#FF5C8E', .6); },
});

// ---- The Understudy: has watched you the whole way here -------------------------------------------------------------------------------------------------------
const wells = b => [b.B.a[0] + 250, b.B.a[1] - 250];
KINDS.d_quill = man({
  s: 1.45, hp: 3800, look: { kind: 'ink', color: '#3A1B0B', trail: '#3A1B0B' }, blade: 'quill', idle: 'idle', wcol: '#3A1B0B', arm: .4,
  init(b) { b.wells = [2, 2]; b.a.band = '#8b8878'; b.a.tail = [0, 1].map(() => Array.from({ length: 7 }, (_, i) => ({ x: b.x - i * 4, y: b.y - 120, px: b.x, py: b.y - 120 }))); },
  *brain(b, g) {
    const a = b.a, p = b.prey(); if (!p) { yield .4; return; } turn(b, p); const k = g.rnd(), W = b.wells.map((n, i) => [n, i]).filter(q => q[0] > 0);
    if (b.hp < b.max * .7 && W.length && (b.drank || 0) < b.t) { const i = W.sort((q, r) => abs(wells(b)[q[1]] - p.x) < abs(wells(b)[r[1]] - p.x) ? 1 : -1)[0][1], x = wells(b)[i]; b.drank = b.t + 14; yield* leap(b, clamp(x, b.x - 700, b.x + 700), 260, .7, 'flip'); yield* pace(b, x, 520, 2, 'run', 20); a.play('kneel', { blend: .1 }); b.mode = 5; b.ev('well', i); let t = 0; while (t < 2.6) { const dt = (yield 0) || F; t += dt; b.hp = min(b.max, b.hp + b.max * .055 * dt); } b.mode = 0; a.play('cheer', { blend: .1 }); yield .6; return; }
    if (k < .45) { yield* pace(b, p.x - a.face * 420, 440, .8, 'run', 30); turn(b, p); a.play('thrust', { rate: .5, blend: .06 }); yield .36; b.rush = 0; yield* leap(b, p.x + p.vx * .35, 330, .74, 'flip'); b.land(b.x, b.floor(b.x), 118, 21); if (b.rage) b.wave(b.x, b.floor(b.x), 13, 660, 640); yield* b.spent(b.rage ? 1.1 : 1.5, 'tug'); a.play('idle', { blend: .12 }); yield .25; }
    else if (k < .8) { if (abs(p.x - b.x) > 200) yield* pace(b, p.x - a.face * 150, 480, .8, 'run', 24); for (const [c, w, r] of [['slashA', .42, .5], ['slashA', .3, .7], ['slashB', .52, .42]]) { turn(b, b.prey() || p); a.play(c, { rate: r, blend: .06 }); const x0 = b.x, x1 = into(b, b.x + a.face * 100); yield* over(w, u => { b.x = lerp(x0, x1, u); }); const x = b.x + a.face * 118; b.land(x, b.floor(x), 112, 15, { style: 3, h: 150 }); sfx('slash', b.x); yield .16; } yield .5; a.play('idle', { blend: .12 }); }
    else { b.rush = 0; a.play('roll', { rate: 1.1, blend: .04 }); const x0 = b.x, x1 = into(b, p.x + a.face * 260); sfx('roll', b.x); yield* over(.42, u => { b.x = lerp(x0, x1, u); }); turn(b, p); yield .15; a.play('throw', { rate: 1.3 }); yield .3; const h = a.J.hF, v = lead(h[0], h[1], p, .5, 260); b.shoot({ k: 'spear', x: h[0], y: h[1], vx: v[0], vy: v[1], dmg: 16 }); yield .5; a.play('idle', { blend: .12 }); yield .2; }
  },
  feel(b, o) { if (b.mode === 5) { b.mode = 0; b.crack(3.2, 'well'); } }, on: { well(b, i) { b.wells[i]--; sfx('drop', b.x); } },
  gear(b, x, t) { wells(b).forEach((q, i) => { const y = b.floor(q), n = b.wells[i]; x.fillStyle = 'rgba(58,27,11,.25)'; x.fillRect(q - 44, y - 6, 96, 8); x.fillStyle = 'rgba(190,220,235,.5)'; x.strokeStyle = '#2A1408'; x.lineWidth = 4; x.beginPath(); x.roundRect(q - 42, y - 66, 84, 66, 12); x.fill(); if (n > 0) { x.fillStyle = '#1B1030'; x.beginPath(); x.roundRect(q - 38, y - 4 - 28 * n, 76, 28 * n, 9); x.fill(); } x.beginPath(); x.roundRect(q - 42, y - 66, 84, 66, 12); x.stroke(); x.fillStyle = '#C9A76B'; x.fillRect(q - 26, y - 80, 52, 15); x.strokeRect(q - 26, y - 80, 52, 15); if (b.mode === 5 && abs(b.x - q) < 60) { x.strokeStyle = '#1B1030'; x.lineWidth = 5; for (let k = 0; k < 4; k++) { const u = (t * 1.3 + k / 4) % 1; circ(x, lerp(q, b.x, u) + sin(k * 9) * 20, lerp(y - 70, y - 150, u), 6 * (1 - u) + 2); x.fillStyle = '#1B1030'; x.fill(); } } }); },
  danger: (b, p) => b.air && abs(p.x - b.x) < 260 ? { x: b.x, r: 220, now: b.up_ < 140 } : ['slashA', 'slashB'].includes(b.a.clip) && b.open <= 0 ? { x: b.x + b.a.face * 118, r: 150, now: 1 } : null,
  tip: (x, t) => { x.fillStyle = 'rgba(190,220,235,.6)'; x.strokeStyle = '#111'; x.lineWidth = 4; x.beginPath(); x.roundRect(-4, -6, 40, 34, 7); x.fill(); x.stroke(); x.fillStyle = '#1B1030'; x.fillRect(0, 8, 32, 16); body(x, 16, -22, '#3A1B0B', .6); arrow(x, -46, 8, -14, 8, '#1E7BE0'); },
});
})();
