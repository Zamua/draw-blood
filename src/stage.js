// Everything that is alive, flying or fading on the paper right now, and the clock it runs on.
(() => {
'use strict';
const { D, TAU, lerp, clamp, rng, EASE, Ragdoll, STYLE, HEAD, wax, glow, ribbon } = window.Rig;
const { circ, seg, path, W } = window.Worlds;
const { ART, droplet } = window.Art, M = window.World;
const { sin, cos, abs, min, max, hypot, atan2, floor, PI, sign } = Math;
const sfx = (n, x, o) => window.Snd && window.Snd.play(n, x, o);
const PAL = {}; for (const r of M.REG) { const w = W[ART[r.art].world]; PAL[r.art] = { blood: w.blood, spark: w.spark || '#fff', edge: w.sparkEdge || '#111', dust: w.dust || '#999', bullet: w.bullet || '#111', flash: w.flash || '#FFC21A', shell: w.shellColor || '#D59B16', look: w.look }; } PAL.vista = PAL.notebook;

// everything on the paper moves a little slower than the clock on the wall: it gives a blow its weight
const PACE = .88;

class Stage {
  constructor() { Object.assign(this, { t: 0, clock: 0, nid: 1, rnd: Math.random, slow: 1, slowT: 0, slowK: 1, stop: 0, shake: 0, acc: 0, foes: [], rags: [], fx: [], shots: [], decals: [], drops: [], pools: [], players: [], co: [], boss: null, c: { x: 0, y: 200, z: 1 }, tint: null }); }
  r(a = 1, b) { return b === undefined ? this.rnd() * a : a + this.rnd() * (b - a); }
  pick(a) { return a[floor(this.rnd() * a.length)]; }
  pal(x, y) { return PAL[M.regAt(x, y - 40).art]; }
  floor(x, y) { return M.floorAt(x, y === undefined ? -5000 : y, 24); }
  mine() { return this.players.filter(p => p.local); }                 // the ones simulated on this machine: you, and Blue when you are alone
  near(x, y, list = this.players) { let b = null, d = 9e9; for (const p of list) { if (!p.up) continue; const q = hypot(p.x - x, (p.y - y) * 1.2); if (q < d) { d = q; b = p; } } return b; }
  see(x, y, m = 900) { return abs(x - this.c.x) < m + 200 && abs(y - this.c.y) < m; }
  hold(t) { this.stop = max(this.stop, t); }
  quake(k, x = this.c.x, y = this.c.y) { const d = hypot(x - this.c.x, y - this.c.y); this.shake = max(this.shake, k * clamp(1.5 - d / 1100, 0, 1)); }
  slowmo(t, k = .25) { if (this.net && this.net.on) t = min(t, .16); this.slowT = max(this.slowT, t); this.slowK = k; }
  run(g, owner) { const c = { g, wait: 0, owner }; this.co.push(c); return c; }
  runs(list, dt) { for (const c of [...list]) { if (c.dead) continue; c.wait -= dt; let n = 0; while (c.wait <= 0 && n++ < 40) { const r = c.g.next(dt); if (r.done) { c.dead = true; break; } if (!r.value) { c.wait = 1e-9; break; } c.wait += r.value; } } return list.filter(c => !c.dead); }

  // one slice of real time; returns how much game time passed
  tick(real) {
    if (this.stop > 0) { this.stop -= real; this.shake *= .9; return 0; }
    let dt = real; if (this.slowT > 0) { this.slowT -= real; this.slow = lerp(this.slow, this.slowK, .4); } else this.slow = lerp(this.slow, 1, .16); dt *= this.slow * (this.cine === 'story' ? 1 : PACE); this.t += dt; return dt;
  }
  loose(dt) {                                                           // whatever nobody controls
    this.co = this.runs(this.co, dt); this.acc += dt; let n = 0; while (this.acc > 1 / 60 && n++ < 4) { this.acc -= 1 / 60; for (const r of this.rags) { const y = r.rag.p[2].y - 26, memo = r.memo = {}, g = M.regAt(r.rag.p[2].x, y).grav || 1; r.rag.step(x => { const k = floor(x / 12); return memo[k] ?? (memo[k] = M.floorAt(x, y, 20)); }, 1900 * g); if (r.fly) this.bowl(r); } }
    for (const r of this.rags) if (r.rag.still > .25 || r.rag.t > 2.8) r.fade = (r.fade || 0) + dt / .55; this.rags = this.rags.filter(r => (r.fade || 0) < 1); if (this.rags.length > 14) this.rags.splice(0, this.rags.length - 14);
    for (const b of this.shots) this.fly(b, dt); this.shots = this.shots.filter(b => !b.dead);
    for (const f of this.fx) { f.t += dt; if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.g ?? 0) * dt; if (f.land && f.vy > 0) { const q = M.floorAt(f.x, f.y - 14, 20); if (f.y > q) { f.y = q; f.land(f); } } } } this.fx = this.fx.filter(f => f.t < f.life); if (this.fx.length > 260) this.fx.splice(0, this.fx.length - 260);
    if (this.decals.length > 110) this.decals.splice(0, this.decals.length - 110); this.shake *= .88; this.soak(dt);
    for (const p of this.pools) p.t += dt; this.pools = this.pools.filter(p => p.t < p.life);
  }
  bowl(r) {                                                             // somebody hit hard enough to knock over other people
    const p = r.rag.p[2]; if (r.rag.t > 1.1) { r.fly = null; return; } for (const f of this.foes) if (!f.dead && !r.fly.hit.has(f) && hypot(f.x - p.x, f.y - 60 - p.y) < 70) { r.fly.hit.add(f); r.fly.by.strike(f, { dmg: r.fly.dmg, pow: 1.1, dir: sign(p.x - p.px) || 1, up: 300 }); }
  }

  // ---- marks on the paper
  burst(x, y, k = 1, ang = null) {
    if (!this.see(x, y)) return; const r = this.rnd, n = 9, spikes = Array.from({ length: n * 2 }, (_, i) => (i % 2 ? .34 + r() * .12 : .75 + r() * .5)), a0 = r() * TAU, { spark: col, edge } = this.pal(x, y);
    this.fx.push({ t: 0, life: .13, draw(c) { const u = this.t / this.life, R = 34 * k * (u < .3 ? .7 + u : 1.05); c.save(); c.translate(x, y); if (ang !== null) { c.rotate(ang); c.scale(1.4, .85); } c.beginPath(); spikes.forEach((q, i) => { const a = a0 + i / spikes.length * TAU; c.lineTo(cos(a) * R * q, sin(a) * R * q); }); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.lineJoin = 'miter'; c.strokeStyle = edge; c.stroke(); c.restore(); } });
    const lines = Array.from({ length: 8 }, () => [r() * TAU, .8 + r() * .9]);
    this.fx.push({ t: 0, life: .2, draw(c) { const u = this.t / this.life; c.strokeStyle = edge; c.lineWidth = 3 * (1 - u) + .4; c.lineCap = 'round'; c.beginPath(); for (const [a, l] of lines) { const R0 = (36 + 60 * EASE.O(u)) * k, R1 = R0 + 26 * l * k * (1 - u); c.moveTo(x + cos(a) * R0, y + sin(a) * R0); c.lineTo(x + cos(a) * R1, y + sin(a) * R1); } c.stroke(); } });
  }
  bleed(x, y, dir, n = 8, pow = 1, col0) {
    if (!this.see(x, y)) return; const sc = this, col = col0 || this.pal(x, y).blood; if (!col) { this.twinkle(x, y, n); return; } if (this.fx.length > 170) n = min(n, 3);
    for (let i = 0; i < n; i++) { const R = 1.4 + this.r(3.2) * pow; this.fx.push({ t: 0, life: 1.4, x, y, vx: dir * this.r(80, 460) * pow, vy: this.r(-380, 60) * pow, g: 1500, draw(c) { const v = hypot(this.vx, this.vy), a = atan2(this.vy, this.vx); c.save(); c.translate(this.x, this.y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, R + v * .012, R * .8, 0, 0, TAU); c.fill(); c.restore(); }, land(f) { f.t = 9; sc.decals.push([f.x, f.y + 1, R * 1.9, R * .55, col]); } }); }
  }
  twinkle(x, y, n = 6, col = '#FFE9A8') { for (let i = 0; i < n; i++) { const s = this.r(8, 20); this.fx.push({ t: 0, life: this.r(.3, .7), x, y, vx: this.r(-220, 220), vy: this.r(-260, 60), g: 260, draw(c) { const u = 1 - this.t / this.life; c.globalAlpha = u; c.drawImage(glow(col), this.x - s, this.y - s, s * 2, s * 2); c.globalAlpha = 1; } }); } }
  puff(x, y, n = 4, dir = 0, col) { if (!this.see(x, y)) return; col = col || this.pal(x, y).dust; for (let i = 0; i < n; i++) { const R = this.r(5, 12), vx = this.r(-70, 70) - dir * this.r(30, 130); this.fx.push({ t: 0, life: this.r(.28, .5), x, y: y - 4, vx, vy: this.r(-60, -8), g: 0, draw(c) { const u = this.t / this.life; c.globalAlpha = .85 * (1 - u); c.strokeStyle = col; c.lineWidth = 2.2; c.beginPath(); c.arc(this.x, this.y, R * (.4 + u), 0, TAU); c.stroke(); c.globalAlpha = 1; } }); } }
  muzzle(x, y, a, k = 1) { const col = this.pal(x, y).flash, r = this.rnd(); this.fx.push({ t: 0, life: .05, draw(c) { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.fillStyle = col; c.beginPath(); c.moveTo(0, -4); c.lineTo(12, -11 - r * 4); c.lineTo(16, -4); c.lineTo(42 + r * 16, 0); c.lineTo(16, 4); c.lineTo(12, 11 + r * 4); c.lineTo(0, 4); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(9, 0, 11, 3.6, 0, 0, TAU); c.fill(); c.restore(); } }); }
  shell(x, y, f) { const col = this.pal(x, y).shell, w = this.r(-20, 20); this.fx.push({ t: 0, life: 1.1, x, y, vx: -f * this.r(60, 170), vy: this.r(-330, -210), g: 1500, n: 0, draw(c) { c.save(); c.translate(this.x, this.y); c.rotate(this.t * w); c.fillStyle = col; c.fillRect(-4, -1.6, 8, 3.2); c.restore(); }, land(q) { if (q.n++ > 1) { q.vx = q.vy = q.g = 0; } else { q.vy = -abs(q.vy) * .36; q.vx *= .5; } } }); }
  streak(x0, y0, x1, y1, col = '#111', w = 7, life = .34) { this.fx.push({ t: 0, life, draw(c) { const u = this.t / this.life, dx = x1 - x0, dy = y1 - y0, l = hypot(dx, dy) || 1, nx = -dy / l * w * (1 - u), ny = dx / l * w * (1 - u); c.fillStyle = col; c.globalAlpha = .85 * (1 - u); c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + nx, (y0 + y1) / 2 + ny, x1, y1); c.quadraticCurveTo((x0 + x1) / 2 - nx, (y0 + y1) / 2 - ny, x0, y0); c.fill(); c.globalAlpha = 1; } }); }
  ring(x, y, R, col = '#111', life = .4, w = 7, flat = 1) { this.fx.push({ t: 0, life, draw(c) { const u = this.t / this.life; c.globalAlpha = 1 - u; c.strokeStyle = col; c.lineWidth = w * (1 - u) + 1; c.beginPath(); c.ellipse(x, y, R * EASE.O(u), R * EASE.O(u) * flat, 0, flat < 1 ? PI : 0, TAU); c.stroke(); c.globalAlpha = 1; } }); }
  ghost(a, col, life = .22) { const J = {}; for (const k in a.J) J[k] = Array.isArray(a.J[k]) ? [...a.J[k]] : a.J[k]; const s = a.s; this.fx.push({ t: 0, life, back: 1, draw(c) { c.globalAlpha = .32 * (1 - this.t / this.life); STYLE.ink(c, J, { color: col }, { s, t: 0 }); c.globalAlpha = 1; } }); }
  splat(x, y, R, col = '#D3121B', life = 5) { const r = rng(floor(x)), q = Array.from({ length: 22 }, (_, i) => (i % 2 ? 1 : .74) * (1 + r() * .2)); this.pools.push({ x, y, R, col, t: 0, life, q }); }
  mark(x, y, k, col, life = .9) { this.fx.push({ t: 0, life, draw(c) { const u = this.t / this.life, s = u < .16 ? EASE.B(u / .16) : 1; c.save(); c.translate(x, y - 26 * u); c.scale(s, s); c.globalAlpha = u > .7 ? (1 - u) / .3 : 1; k(c, col); c.restore(); c.globalAlpha = 1; } }); }

  // ---- ink that comes out of people and wants to be yours
  spill(x, y, value, col = '#D3121B', n = clamp(floor(value / 5), 3, 12)) { for (let i = 0; i < n; i++) this.drops.push({ x, y, vx: this.r(-210, 210), vy: this.r(-560, -240), t: -i * .02, col, r: this.r(5, 9), v: value / n }); }
  soak(dt) {
    const me = this.me; for (const o of this.drops) { o.t += dt; if (o.t > .65 && me && me.up) { const dx = me.x - o.x, dy = me.y - 70 - o.y, d = hypot(dx, dy); if (d < 40) { o.dead = 1; if (this.gain) this.gain(o.v); sfx('drop', o.x, { p: 1 + this.r(.4) }); continue; } if (d < 1500) { const v = 420 + (o.t - .65) * 1700; o.x += dx / d * v * dt; o.y += dy / d * v * dt; continue; } } o.vy += 1500 * dt; o.x += o.vx * dt; o.y += o.vy * dt; const f = M.floorAt(o.x, o.y - 14, 16) - o.r; if (o.y > f) { o.y = f; o.vy *= -.35; o.vx *= .7; } }
    this.drops = this.drops.filter(o => { if (o.t > 9 && !o.dead) { if (this.gain) this.gain(o.v); return false; } return !o.dead; });
  }

  // ---- things in the air. team 0 is ours. own: this machine decides whether it hits
  shoot(o) { const b = { t: 0, life: .8, len: 62, w: 3, g: 0, dmg: 1, pow: .5, team: 0, own: true, hits: null, ...o }; this.shots.push(b); return b; }
  fly(b, dt) {
    const x0 = b.x, y0 = b.y; b.t += dt; if (b.think) b.think(b, dt, this); b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; b.life -= dt; if (b.life < 0) { b.dead = true; if (b.end) b.end(b, this, null); return; }
    const near = (px, py, R) => { const dx = b.x - x0, dy = b.y - y0, l = dx * dx + dy * dy || 1, u = clamp(((px - x0) * dx + (py - y0) * dy) / l); return hypot(x0 + dx * u - px, y0 + dy * u - py) < R + (b.R || 0); };
    if (b.team === 0) {
      for (const f of this.foes) { if (f.dead || f.draw < .6 || (b.hits && b.hits.has(f)) || !f.touch(near)) continue; if (b.own) { if (f.guards && f.guards(b)) { if (!b.end) { b.dead = true; this.burst(b.x, b.y, .4); sfx('clang', b.x); return; } } else if (!b.end) b.by.strike(f, { dmg: b.dmg, pow: b.pow, dir: sign(b.vx) || 1, shot: true, x: clamp(b.x, f.x - 20, f.x + 20), y: b.y, up: b.up, burn: b.burn, freeze: b.freeze }); } if (b.pierce) { (b.hits = b.hits || new Set()).add(f); continue; } if (b.end) { b.dead = true; b.end(b, this, f); return; } if (b.bounce && b.own) { b.bounce--; (b.hits = b.hits || new Set()).add(f); const n = this.foes.filter(q => !q.dead && !b.hits.has(q) && hypot(q.x - f.x, q.y - f.y) < 620).sort((p, q) => hypot(p.x - f.x, p.y - f.y) - hypot(q.x - f.x, q.y - f.y))[0]; if (n) { const c = n.core(), a = atan2(c[1] - b.y, c[0] - b.x), v = hypot(b.vx, b.vy); b.vx = cos(a) * v; b.vy = sin(a) * v; b.life = .5; sfx('ping', b.x); return; } } b.dead = true; return; }
      const B = this.boss; if (B && B.live && b.own !== false && b.by && b.by.local && B.poke(b.x, b.y, max(10, b.R || 0), b.by, 1)) { this.burst(b.x, b.y, .42); if (!b.pierce || b.end) { b.dead = true; if (b.end) b.end(b, this, null); return; } } if (B && B.live && !(b.hits && b.hits.has(B)) && B.touch(b.x, b.y, b.R || 6)) { if (b.end) { b.dead = true; b.end(b, this, B); return; } this.burst(b.x, b.y, .42); if (b.own) b.by.strike(B, { dmg: b.dmg, pow: b.pow, dir: sign(b.vx) || 1, shot: true, x: b.x, y: b.y }); if (b.pierce) (b.hits = b.hits || new Set()).add(B); else b.dead = true; return; }
      if (b.own) for (const r of this.rags) if (!r.fade) for (let i = 0; i < 3; i++) if (near(r.rag.p[i].x, r.rag.p[i].y, 17) && this.t - (r.pt ?? -1) > .05 && !b.end) { r.pt = this.t; r.rag.push(b.vx * .1, -190, i); this.bleed(r.rag.p[i].x, r.rag.p[i].y, sign(b.vx), 3); b.dead = true; return; }
    } else for (const p of this.players) { if (!p.up || !near(p.x, p.y - 66, 34)) continue; if (!p.local) { if (!b.end) { b.dead = true; } continue; } const res = p.meet(b); if (res === 'cut') { b.dead = true; return; } if (res === 'miss') continue; if (res === 'back') return; b.dead = true; if (b.end) b.end(b, this, p); return; }
    if (!b.ghost && M.solid(b.x, b.y)) { if (b.skip && b.skip > 0) { b.skip--; b.vy = -abs(b.vy) * .7; b.y = y0; return; } b.dead = true; if (b.end) b.end(b, this, null); else { this.puff(b.x, min(b.y, M.floorAt(b.x, y0 - 20)), 2); if (b.stick) this.stuck(b); } }
  }
  stuck(b) { const a = atan2(b.vy, b.vx), { x, y } = b, d = b.draw; if (d) this.fx.push({ t: 0, life: 2.4, draw(c) { c.globalAlpha = min(1, (2.4 - this.t) * 2); d(c, { x, y, vx: cos(a), vy: sin(a), t: 0 }); c.globalAlpha = 1; } }); }
  drawShots(x) {
    x.lineCap = 'round'; for (const b of this.shots) { if (!this.see(b.x, b.y, 1100)) continue; if (b.draw) { b.draw(x, b, this.t); continue; } const v = hypot(b.vx, b.vy), l = min(b.len, b.t * v + 6); x.strokeStyle = b.color || this.pal(b.x, b.y).bullet; x.lineWidth = b.w; x.beginPath(); x.moveTo(b.x - b.vx / v * l, b.y - b.vy / v * l); x.lineTo(b.x, b.y); x.stroke(); }
  }
  drawPools(x, a, b) {
    for (const d of this.decals) if (d[0] > a && d[0] < b) { x.fillStyle = d[4]; x.beginPath(); x.ellipse(d[0], d[1], d[2], d[3], 0, 0, TAU); x.fill(); }
    for (const p of this.pools) if (p.x > a - 200 && p.x < b + 200) { const u = EASE.O(clamp(p.t / .2)) * clamp((p.life - p.t) / .5); x.fillStyle = p.col; x.beginPath(); p.q.forEach((q, i) => { const A = i / 22 * TAU; x.lineTo(p.x + cos(A) * p.R * q * u, p.y + 4 + sin(A) * p.R * .2 * q); }); x.closePath(); x.fill(); }
  }
  drawFx(x) { for (const f of this.fx) if (!f.back) { x.globalAlpha = 1; f.draw(x); } x.globalAlpha = 1; for (const o of this.drops) if (o.t > 0) droplet(x, o, this.t); }
}
window.Stage = Stage; window.Pal = PAL; window.sfx = sfx;
})();
