// The game itself: who is where, what wakes up when you come near, what you have found, and where you wake up when it goes wrong.
(() => {
'use strict';
const { TAU, lerp, clamp, rng, EASE, glow, STYLE, solve, evalClip } = window.Rig;
const M = window.World, { ART, V, pin, droplet, HAND, stalker, spr } = window.Art, { W, circ, seg, path, text } = window.Worlds, { WEAPONS, MELEE, GUNL, COST, SKILLS, HATL } = window.Gear, View = window.View, sfx = window.sfx;
const { sin, cos, abs, min, max, hypot, atan2, floor, PI, sign, round } = Math;
const CALM = { notebook: ['drawing', 'sleep', 'dance', 'sit', 'laugh', 'stand'], fridge: ['dance', 'wave', 'sit', 'cheer'], cave: ['drawing', 'sit', 'laugh', 'dance'], signs: ['stand', 'tap', 'point', 'crossarms'], ink: ['crossarms', 'sit', 'bowdown', 'stand'], blueprint: ['crossarms', 'look', 'sleep', 'facepalm', 'sit'], vista: ['look', 'sit'], stars: ['dance', 'look', 'sit'], parchment: ['stand', 'crossarms', 'look', 'point'], blank: ['stand'] };
const fresh = () => ({ run: 1, pins: [], chests: [], bosses: [], seen: [], map: [], flags: [], lv: { fists: 1, pistol: 1 }, ink: 0, lead: 0, tape: 0, melee: 'fists', gun: 'pistol', skill: null, hat: null, hats: [], pin: 'n0', blot: null, tapes: 2, time: 0, kills: 0, deaths: 0, done: 0 });
const CELL = 1000;

class Game extends window.Stage {
  constructor(o = {}) {
    super(); Object.assign(this, { mode: 'title', host: true, net: null, camps: new Map(), cleared: new Set(), save: o.save || fresh(), card: null, use: null, cine: null, bars: 0, red: 0, nope: 0, got: 0, beat: 0, music: 'notebook', msg: null, stopT: 0, ghosts: [], items: [], lastHurt: -99, snap: true, hudT: 0, flash: 0 }, o); if (window.Story) this.story = new window.Story(this); this.loot = []; this.arena = null; this.onKill = f => { this.save.kills++; this.spoil(f); if (this.story) this.story.kill(f); };
  }
  has(k, v) { return this.save[k].includes(v); }
  add(k, v) { if (!this.save[k].includes(v)) { this.save[k].push(v); this.dirty = true; return true; } return false; }
  gain(v) { this.pend = (this.pend || 0) + v; const n = floor(this.pend); if (n) { this.pend -= n; this.save.ink += n; this.got = .25; this.dirty = true; } }
  alone(p) { return !this.players.some(q => q !== p && q.up && !q.used); }                    // the pencil's helper can redraw you once between two rests

  // ---- getting going
  begin(o = {}) {
    const s = this.save, P = M.PINS.find(p => p.id === s.pin) || M.PINS[0]; this.players = []; this.foes = []; this.rags = []; this.fx = []; this.shots = []; this.drops = []; this.pools = []; this.co = []; this.camps.clear(); this.boss = null; this.unseal(); this.loot = []; this.mode = 'play'; this.host = o.host !== false; const who = o.who || 0;
    const me = this.me = new window.Player(this, { id: o.id || 1, who, x: P.x + 70, y: P.y, face: 1 }); this.players.push(me); this.outfit(me); me.onDead = () => this.lost(me); me.hp = me.max; me.tapes = clamp(s.tapes ?? 2, 1, me.prof.tapes); this.pinAt = P; if (!o.solo0) this.friend(); this.c.x = me.x; this.c.y = me.y - 190; this.snap = true; this.card = null; this.region = null;
  }
  outfit(p) { const s = this.save, f = p.prof; f.melee = s.melee; f.gun = s.gun; f.lv = s.lv; f.skill = s.skill; f.hat = s.hat; f.glide = this.has('flags', 'glide'); f.horse = this.has('flags', 'horse'); f.tapes = 2 + s.tape; const m = 100 + 20 * s.lead; if (p.max !== m) { p.hp = round(p.hp * m / p.max); p.max = m; } }
  friend() {                                                            // the other one: a person if there is one, otherwise the pencil draws him in
    if (this.bot || (this.net && this.net.peers() > 0)) return; const me = this.me, b = this.bot = new window.Player(this, { id: 90 + (me.who ? 0 : 1), who: me.who ? 0 : 1, bot: true, soft: .45, x: me.x - 130, y: me.y, face: 1, draw: 0 }); this.players.push(b); this.kit(b); b.brain = new window.Bot(this, b); b.onDead = () => { b.wait = 9; };
  }
  unfriend() { if (!this.bot) return; this.puff(this.bot.x, this.bot.y - 40, 12); this.players = this.players.filter(p => p !== this.bot); this.bot = null; }
  kit(b) {                                                              // he carries whatever you do not
    const s = this.save, own = k => s.lv[k], m = MELEE.filter(k => own(k) && k !== s.melee && k !== 'fists').pop() || (s.melee === 'fists' && own('ruler') ? 'ruler' : 'fists'), g = GUNL.filter(k => own(k) && k !== s.gun).pop() || 'pistol', f = b.prof; f.melee = m; f.gun = g; f.lv = { ...s.lv, [m]: own(m) || 1, [g]: own(g) || 1 }; f.horse = this.has('flags', 'horse'); f.glide = this.has('flags', 'glide'); const h = s.hats.filter(k => k !== s.hat); f.hat = h.length ? h[(this.hatN || 0) % h.length] : null; b.max = 100 + 20 * s.lead; b.hp = min(b.hp, b.max); if (b.hp <= 0 || b.max === b.hp) b.hp = b.max; b.tapes = 0;
  }

  // ---- time
  frame(real, inp) {
    if (this.mode !== 'play') return; const net = this.net && this.net.on ? this.net : null, two = !!net && net.peers() > 0; let left = min(real, .1); if (this.paused && !two) { if (net) net.tick(left); this.look(real); return; }
    const pin = this.menu === 'pin', wait = two && net.pinned() && this.cine !== 'story'; this.waiting = wait && !pin; if (pin || wait) { if (net) net.tick(left); this.still(left, inp, pin); this.look(real); return; } if (this.hurry && this.cine === 'boss') left *= 9; this.clock += left; if (this.net) this.net.tick(left);
    while (left > 1e-5) { const q = min(left, 1 / 60); left -= q; const dt = this.tick(q); if (dt > 0) this.sim(dt, inp); inp.clear && inp.clear(); } this.look(real);
  }
  still(dt, inp, pin) {                                                 // somebody is at a pin: the whole page waits, for both of you
    const me = this.me; for (const p of this.players) if (!p.local && !p.bot) p.puppet(dt); if (pin) { me.step(dt, inp.none(this, me)); if (this.bot) this.botStep(this.bot, dt); return; }
    const I = inp.read(this, me), P = !this.menu && !this.cine && me.up && M.PINS.find(p => abs(p.x - me.x) < 74 && abs(p.y - me.y) < 70); this.use = P ? { k: 'pin', o: P, x: P.x, y: P.y - 92 } : null; if (P && I.useP) this.rest(P); inp.clear && inp.clear();
  }
  sim(dt, inp) {
    const me = this.me; this.save.time += dt; const free = !this.cine && !this.menu; me.step(dt, free ? inp.read(this, me) : inp.none(this, me)); for (const p of this.players) if (p !== me) { if (p.bot) this.botStep(p, dt); else if (!p.local) p.puppet(dt); }
    this.direct(dt); this.free_(dt); const held = this.cine === 'story'; if (!held) { for (const f of this.foes) f.step(dt); this.crowd(dt); } this.foes = this.foes.filter(f => !f.dead && !f.gone); if (this.boss && (!held || this.boss.dying)) { this.boss.step(dt); if (this.boss.gone) this.boss = null; } this.loose(dt); if (this.arena) { this.arena.t += dt; if (this.boss !== this.arena.b) this.unseal(); } this.pickup(dt); this.hints(dt); if (this.story) this.story.step(dt); this.world(dt, inp, free); if (this.stopT > 0) this.stopT -= dt;
  }
  // an introduction that lost its boss, or its way, gives the pencil back
  free_(dt) { if (this.cine !== 'boss') { this.cineT = 0; return; } const b = this.boss; this.cineT += dt; if (b && !b.dying && this.cineT < 22) return; this.cine = this.shot = null; this.hurry = false; if (b && !b.live && !b.dying) { this.join_(b); if (this.host) b.think(); } }
  crowd(dt) { const A = this.foes; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j]; if (a.fly || b.fly || a.air || b.air || a.clip === 'dash' || b.clip === 'dash' || abs(a.y - b.y) > 40) continue; const gap = 48 * (a.s + b.s) / 2.5, d = b.x - a.x; if (abs(d) >= gap) continue; const m = (gap - abs(d)) * min(1, dt * 6) * (d < 0 ? -1 : 1) / 2; if (!M.solid(a.x - m * 4, a.y - 46)) a.x -= m; if (!M.solid(b.x + m * 4, b.y - 46)) b.x += m; } }
  botStep(b, dt) { if (b.state === 'dead') { b.step(dt, NONE); b.wait -= dt; if (b.wait <= 0 && this.me.up && this.calmNow()) { b.draw = 0; b.state = 'free'; b.hp = b.max * .6; this.bring(b); } return; } b.step(dt, this.cine ? NONE : b.brain.think(dt)); }
  bring(b) { const me = this.me; b.x = me.x - me.face * 110; if (M.solid(b.x, me.y - 60) || M.floorAt(b.x, me.y, 60) - me.y > 260) b.x = me.x; b.y = me.y - 6; b.vx = b.vy = 0; b.ground = false; b.draw = 0; b.inv = 1; if (b.state === 'ride') b.unhorse(); b.go('free', 'idle'); sfx('draw', b.x); }
  calmNow() { return !this.foes.some(f => !f.calm && hypot(f.x - this.me.x, f.y - this.me.y) < 900) && !(this.boss && this.boss.live); }

  // ---- who wakes up when
  direct(dt) {
    if (!this.host || this.cine) return; this.dirT = (this.dirT || 0) - dt; if (this.dirT > 0) return; this.dirT = .2; const P = this.players.filter(p => p.state !== 'dead' && !p.bot); this.press = this.boss && this.boss.live ? 1 : P.length > 1 ? 1 : this.bot ? 1 : 1; const tier = window.Foes.TIER[(this.region || {}).art] || 1; if (tier > 1.7) this.press = 2;
    for (const c of M.CAMPS) { if (this.cleared.has(c.id) || this.camps.has(c.id)) continue; if (this.foes.length > 15) break; for (const p of P) if (abs(c.x - p.x) < 1550 && abs(c.y - p.y) < 1000 && !this.inArena(c.x, c.y)) { this.wakeCamp(c); break; } }
    for (const [id, c] of this.camps) { const live = this.foes.filter(f => f.camp === id); if (!live.length) { this.camps.delete(id); this.cleared.add(id); continue; } if (P.every(p => abs(c.x - p.x) > 2700 || abs(c.y - p.y) > 1700) && live.every(f => P.every(p => hypot(f.x - p.x, f.y - p.y) > 1500))) { for (const f of live) f.gone = true; this.camps.delete(id); } }
    if (!this.boss && !this.cine && (this.lull || 0) < this.t) for (const L of [M.BOSSES, M.DEMIS]) for (const k in L) { const B = L[k]; if (B.weapon ? this.won(B.weapon) : this.has('bosses', k) || (k === 'original' && this.scraps() < 8)) continue; for (const p of P) if (p.up && p.x > B.a[0] + 170 && p.x < B.a[1] - 170 && p.y < B.y + 90 && p.y > B.y - B.up + 160) { this.meetBoss(k); return; } }
  }
  scraps() { return this.save.bosses.filter(b => b !== 'original').length; }
  inArena(x, y) { for (const k in M.BOSSES) { const B = M.BOSSES[k]; if (!this.has('bosses', k) && x > B.a[0] - 200 && x < B.a[1] + 200 && abs(y - B.y) < 700) return true; } return false; }
  wakeCamp(c) {
    this.camps.set(c.id, c); const reg = M.regAt(c.x, c.y - 40), calm = this.rnd() < .85, list = CALM[reg.from || reg.art] || CALM.notebook; let prev = null; const co = this.players.filter(p => !p.bot).length > 1 ? 1.35 : 1;
    c.list.forEach((type, i) => { const T = window.Foes.T[type]; let x = c.x + (i - (c.list.length - 1) / 2) * 92, y = M.floorAt(x, c.y - 30, 40); if (y - c.y > 160 || M.solid(x, y - 50)) { x = c.x + this.r(-20, 20); y = M.floorAt(x, c.y - 30, 40); } if (y > 8e5) return; if (T.fly) y -= 230 + 50 * i; const f = new window.Foe(this, type, x, y, { camp: c.id, calm: calm || T.fly, calmClip: list[floor(this.rnd() * list.length)], k: co, face: this.rnd() < .5 ? 1 : -1, draw: this.see(x, y, 900) ? 0 : 1 }); if (type === 'twin') { if (prev) { f.pair = prev; prev.pair = f; prev = null; } else prev = f; } this.foes.push(f); f.wake(); });
  }
  summon(type, x, y, o = {}) { const f = new window.Foe(this, type, x, y, { draw: 0, ...o }); this.foes.push(f); f.wake(); return f; }
  meetBoss(k) { const first = this.add('flags', 'met:' + k); this.boss = new window.Boss(this, k); this.boss.arrive(first); if (this.net) this.net.all(['b', k, 0, first ? 1 : 0]); }
  join_(b) { b.live = b.seen = true; b.act = b.pose = null; b.veil = undefined; this.seal(b); }                 // you walked in on a fight

  // ---- the world around you: pins, boxes, ink you dropped
  world(dt, inp, free) {
    const me = this.me, s = this.save, r = M.regAt(me.x, me.y - 40), art = ART[r.art]; if (r !== this.region) { this.region = r; if (art.title) { if (!this.has('seen', r.art) || this.t - (this.cardT || -99) > 60) { this.card = { t: 0, a: art.title }; this.cardT = this.t; sfx('card'); } this.add('seen', r.art); } this.music = r.from || r.art; } this.v0 = this.v0 || 0;
    if (this.card && (this.card.t += dt) > 3.4) this.card = null; const cell = floor(me.x / CELL) + ',' + floor(me.y / CELL); if (cell !== this.cell) { this.cell = cell; if (!r.room) this.add('map', cell); }
    this.use = null; if (free && me.up && me.ground && !me.busy && me.state !== 'ride') {
      for (const p of M.PINS) if (abs(p.x - me.x) < 74 && abs(p.y - me.y) < 70) this.use = { k: 'pin', o: p, x: p.x, y: p.y - 92 }; for (const c of M.CHESTS) if (!this.has('chests', c.id) && abs(c.x - me.x) < 70 && abs(c.y - me.y) < 70) this.use = { k: 'chest', o: c, x: c.x, y: c.y - 74 }; for (const p of this.players) if (p !== me && p.state === 'down' && hypot(p.x - me.x, p.y - me.y) < 90) this.use = { k: 'help', o: p, x: p.x, y: p.y - 134 }; this.use = this.spot(me) || this.use;
    }
    if (free && me.up) for (const p of M.PINS) if (s.pin !== p.id && this.pinWas !== p.id && abs(p.x - me.x) < 60 && abs(p.y - me.y) < 60) { this.pinWas = s.pin = p.id; this.pinAt = p; this.add('pins', p.id); this.twinkle(p.x, p.y - 60, 8, '#FF5A4E'); sfx('nail', p.x); this.keep(true); }
    const I = me.inp; if (this.use && I.useP) { const u = this.use; if (u.k === 'pin') this.rest(u.o); if (u.k === 'chest') this.open(u.o); if (u.k === 'door') this.door(u); if (u.k === 'prize') this.take(u.o); } this.helping(dt, I);
    if (s.blot && me.up && hypot(s.blot.x - me.x, s.blot.y - me.y) < 74) { this.spill(s.blot.x, s.blot.y - 40, s.blot.n, me.col, 14); this.ring(s.blot.x, s.blot.y - 40, 90, me.col, .4, 8); s.blot = null; this.dirty = true; me.express('happy', 2); sfx('blot'); }
    for (const f of M.SPRINGS) { f.t += dt; const y = f.y ?? M.G.fridge(f.x); for (const p of this.players) if (p.local && p.up && p.vy >= 0 && abs(p.x - f.x) < 40 && p.y > y - 84 && p.y < y - 40 && !p.ground) { p.vy = -1560; p.jumps = 0; p.dashed = false; p.ground = false; if (p.state !== 'ride') p.go('free', 'flip'); f.t = 0; sfx('boing', f.x); } }
    for (const m of M.MOVERS) if (m.k === 'ball') { const [a, b] = m.at(this.clock); for (const p of this.mine()) if (p.up && hypot(p.x - a, p.y - 66 - b) < m.R + 34) p.hurt(24, sign(p.x - a) || 1, { pow: 1.2, up: 380 }); }
    if (this.got > 0) this.got -= dt; if (this.nope > 0) this.nope -= dt * 3; if (this.red > 0) this.red -= dt * 2; this.autoT = (this.autoT || 0) + dt; if (this.autoT > 20 && this.dirty) this.keep();
  }
  // hold on and redraw your friend. Let go, drift apart, or lose him, and you are back on your feet: only the one who kneels can keep himself kneeling
  helping(dt, I) {
    const busy = new Set(); for (const q of this.mine()) {
      if (q.state !== 'help') q.lend = null; const wants = p => (q.bot ? q.brain.helping === p : I.use) && p !== q && p.state === 'down' && !(p.upT > this.t) && hypot(p.x - q.x, p.y - q.y) < (q.lend === p ? 130 : 95);
      if (q.lend && !q.bot && (I.jumpP || I.dodgeP || I.hitP)) { q.helpNo = this.t + .6; q.go('free', 'idle', { blend: .1 }); q.lend = null; continue; }
      if (q.lend && !(this.players.includes(q.lend) && wants(q.lend))) { q.go('free', 'idle', { blend: .1 }); q.lend = null; }
      if (!q.lend && q.up && !q.busy && q.ground && q.state !== 'ride' && !(q.helpNo > this.t)) { const p = this.players.find(p => p.ground && wants(p)); if (p) { q.go('help', 'helpup', { blend: .1 }); q.vx = 0; q.lend = p; } }
      const p = q.lend; if (!p) continue; busy.add(p); q.face = sign(p.x - q.x) || q.face; p.help = (p.help || 0) + dt; if (!p.local && this.net) this.net.help(p); if (p.help < 1.5) continue;
      q.go('free', 'cheer'); q.lend = null; if (q.bot) q.used = true; q.express('happy', 1.2); if (p.local) p.redraw(.5); else if (this.net) this.net.redraw(p); p.help = 0; p.upT = this.t + 1; busy.delete(p);
    }
    for (const p of this.players) if (p.help > 0 && !busy.has(p) && !(p.helpT > 0 && p.state === 'down')) p.help = 0;
  }
  rest(P) {
    const me = this.me, s = this.save; this.add('pins', P.id); s.pin = P.id; this.pinAt = P; me.x = P.x + (me.x > P.x ? 62 : -62); me.face = sign(P.x - me.x); me.go('rest', 'drawing', { blend: .2 }); me.hp = me.max; me.tapes = max(me.tapes, 1); me.focus = max(me.focus, 20); for (const k of GUNL) me.ammo[k] = max(me.ammo[k] || 0, WEAPONS[k].mag); if (this.bot) { if (!this.bot.up || hypot(this.bot.x - me.x, this.bot.y - me.y) > 260) { this.bot.state = 'free'; this.bring(this.bot); } this.bot.hp = this.bot.max; this.bot.used = false; this.bot.restAt = P; } if (this.host && !(this.net && this.net.peers() > 0)) this.reset(); sfx('rest'); this.twinkle(P.x, P.y - 60, 10, '#FF5A4E'); this.keep(true); this.menu = 'pin'; if (window.UI) window.UI.pin(this, P);
  }
  up() { this.menu = null; const me = this.me; if (me.state === 'rest') me.go('free', 'getup', { rate: 2, at: .3 }); if (this.bot) { this.bot.restAt = null; if (this.bot.state === 'rest') this.bot.go('free', 'idle'); this.kit(this.bot); } this.outfit(me); this.keep(true); }
  reset() { this.cleared.clear(); for (const f of this.foes) f.gone = true; this.foes = []; this.camps.clear(); this.dirT = .6; if (this.boss && !this.boss.dying) this.boss = null; }
  travel(P) { const me = this.me; this.pinAt = P; this.save.pin = P.id; this.wipe(() => { me.ar = false; this.loot = []; me.x = P.x + 62; me.y = P.y; me.face = -1; me.vx = me.vy = 0; me.ground = true; me.draw = 0; this.snap = true; if (this.bot) this.bring(this.bot); if (this.host && !(this.net && this.net.peers() > 0)) this.reset(); }); }
  wipe(fn) { this.turned(); this.wip = { t: 0, fn }; sfx('page'); } turned() { const w = this.wip, f = w && w.fn; if (f) { w.fn = null; f(); } }              // a page that was still turning lands first: what it was going to do is never lost

  open(c) {
    const me = this.me, [k, v] = c.item.split(':'), s = this.save; this.add('chests', c.id); me.go('cut', 'open', { blend: .1 }); me.vx = 0; me.face = sign(c.x - me.x) || me.face; sfx('box'); this.items.push({ t: 0, x: c.x, y: c.y, k, v }); this.run((function* (g) {
      yield .45; sfx('find'); g.twinkle(c.x, c.y - 60, 14, '#FFD84A'); me.express('shock', 1); if (WEAPONS[k]) { s.lv[k] = max(s.lv[k] || 0, 1); if (WEAPONS[k].gun) s.gun = k; else s.melee = k; } if (k === 'glide') g.add('flags', 'glide'); if (k === 'tape') s.tape = min(5, s.tape + 1); if (k === 'lead') s.lead++; if (k === 'ink') g.spill(c.x, c.y - 60, +v, '#D3121B', 14); if (k === 'hat') { g.add('hats', v); s.hat = v; } g.outfit(me); if (k === 'lead') me.hp = me.max; if (k === 'tape') me.tapes++; if (k === 'sup') g.supply(v, c.x, c.y); g.dirty = true; g.keep(true); yield .75; if (me.state === 'cut') me.go('free', 'idle', { blend: .1 }); if (g.bot) g.kit(g.bot); })(this));
  }
  // ---- going down for good
  lost(me) {
    const s = this.save, n = s.ink; s.deaths++; if (n > 0) { const f = M.floorAt(me.x, me.y - 20, 60), p = f < 8e5 ? [me.x, f] : me.safe || [me.x, me.y]; s.blot = { x: round(p[0]), y: round(p[1]), n }; s.ink = 0; } this.keep(true); this.over = { t: 0 }; sfx('lost'); this.run((function* (g) { yield 1.7; if (me.state === 'dead') g.back(me); })(this));
  }
  back(me) {                                                             // up again at the last pin
    const s = this.save, g = this; this.wipe(() => { const P = M.PINS.find(p => p.id === s.pin) || M.PINS[0]; me.state = 'free'; me.st = 0; me.x = P.x + 62; me.y = P.y; me.vx = me.vy = 0; me.ground = true; me.hp = me.max; me.tapes = max(me.tapes, 1); me.ar = false; for (const k of GUNL) me.ammo[k] = max(me.ammo[k] || 0, WEAPONS[k].mag); g.loot = []; me.draw = 0; me.inv = 2; me.focus = 0; me.a.play('idle'); g.over = null; g.snap = true; g.lull = g.t + 1.5; if (g.bot) { g.bot.hp = g.bot.max; g.bot.state = 'free'; g.bot.used = false; g.bring(g.bot); } if (g.boss && !g.boss.dying && !(g.net && g.net.peers() > 0)) g.boss = null; if (g.host && !(g.net && g.net.peers() > 0)) g.reset(); });
  }
  keep(now) { if (this.me) this.save.tapes = this.me.tapes; this.dirty = false; this.autoT = 0; if (this.store) this.store.put(this.save, now); }
  buy(k) { const s = this.save, l = s.lv[k]; if (!l || l > 3 || s.ink < COST[l]) return false; s.ink -= COST[l]; s.lv[k] = l + 1; this.keep(true); return true; }

  // ---- camera
  look(real) {
    if (this.wip) { this.wip.t += real; if (this.wip.t > .42) this.turned(); if (this.wip.t > .95) this.wip = null; } if (this.over) this.over.t += real; if (this.cut) { this.cut.t += real; if (this.cut.t > .5) this.cut = null; } this.bars = lerp(this.bars, this.cine ? 1 : 0, 1 - .01 ** real);
    const C = this.c, me = this.me; if (!me) return; const k = 1 - .035 ** real; let tx, ty, z = this.zoom || 1; if (this.shot) { [tx, ty, z] = this.shot; if (!this.shot[3]) z *= clamp(min(V.h / 860, V.w / 1300), .62, 1); } else {
      const fast = me.state === 'ride' || me.state === 'glide', a = me.a.aim !== null && !me.inp.touch ? clamp(((me.inp.ax ?? me.x) - me.x) * .22, -190, 190) : me.face * 120; this.ld = lerp(this.ld || 0, a + clamp(me.vx * (fast ? .34 : .2), -330, 330), 1 - .12 ** real); tx = me.x + this.ld; ty = me.y - V.h * (!me.inp.touch ? .17 : V.w > V.h ? .1 : .06) + (me.inp.down && me.ground && abs(me.vx) < 20 ? 170 : 0) + clamp(me.vy * .12, -60, 190); if (fast) z *= .86; const B = this.boss; if (B && B.live && B.seen) { const q = B.focus ? B.focus() : [B.x, B.y - 200]; const d = clamp((q[0] - me.x) * .34, -420, 420); tx = me.x + d; ty = lerp(ty, (q[1] + me.y) / 2 - 60, .3); z *= B.zoom || .82; }
      const A = this.arena; if (A && me.ar && B && !B.gone) { const top = me.inp.touch ? .19 : .27, w2 = V.w / 2; z = clamp(V.w / (A.x1 - A.x0 + 200), .58, B.zoom || .8); const q = B.focus ? B.focus() : [B.x, B.y]; tx = lerp(me.x, q[0], .42); const lo = A.x0 - 76 + w2 / z, hi = A.x1 + 76 - w2 / z; tx = lo < hi ? clamp(tx, lo, hi) : (A.x0 + A.x1) / 2; ty = min(A.y - V.h * top / z, me.y - 230 + V.h / 2 / z); } else for (const p of this.players) if (p !== me && !p.bot && p.up && hypot(p.x - me.x, p.y - me.y) < 1100) { tx = lerp(tx, (p.x + me.x) / 2, .3); ty = lerp(ty, (p.y + me.y) / 2 - 150, .2); z *= .92; }
    }
    tx = clamp(tx, M.BOUND[0] + V.w / 2, M.BOUND[1] - V.w / 2); const deep = me.x > -14600 && me.x < 5200 ? 4400 : 2800; const R = me.y > 8500 && this.roomOf(me); if (R) { tx = V.w / z < R.R - R.L ? clamp(tx, R.L + V.w / 2 / z - 20, R.R - V.w / 2 / z + 20) : (R.L + R.R) / 2; ty = min(ty, 10800 - V.h / 2 / z); } else ty = min(ty, deep - V.h / 2 / z); if (this.snap) { C.x = tx; C.y = ty; C.z = z; this.snap = false; } C.x = lerp(C.x, tx, k); C.y = lerp(C.y, ty, 1 - .02 ** real); C.z = lerp(C.z, z, 1 - .15 ** real);
  }

  // ---- picture
  render(x) {
    const C = this.c, sk = this.shake > .3 ? min(24, this.shake) : 0; x.save(); if (sk) x.translate(sin(this.t * 97) * sk, cos(this.t * 83) * sk * .7);
    const nb = this.has('bosses', 'scribble') ? null : this.boss && this.boss.k === 'scribble' ? null : { x: C.x * .45 + V.w / 2 + 260 * sin(this.clock * .07) + (6200 - C.x) * .12 };
    View.draw(x, { ...this, c: C, t: this.clock, actors: [] }, { stalker: nb, blank: this.story ? this.story.blank : null, lights: this.lamps(), things: (x, r, a, b, y0, y1) => this.things(x, r, a, b, y0, y1), mid: this.story ? (x, r) => this.story.mid(x, r) : null });
    x.save(); x.translate(V.w / 2, V.h / 2); x.scale(C.z, C.z); x.translate(-C.x, -C.y); this.drawShots(x); this.drawFx(x); if (this.story) this.story.top(x); this.hintPic(x, this.t); for (const it of this.items) this.item(x, it); x.restore(); x.restore();
  }
  lamps() { const L = [], A = this.arena || (this.cine === 'boss' && this.boss && this.boss.B && this.boss.B.a && { x0: this.boss.B.a[0], x1: this.boss.B.a[1], y: this.boss.B.y }); if (A && A.y > 1500) L.push([(A.x0 + A.x1) / 2, A.y - 220, (A.x1 - A.x0) * .52]); for (const p of this.players) if (p.y > 1500) L.push([p.x, p.y - 80, p.up ? 380 : 160]); for (const p of M.PINS) if (p.y > 1500) L.push([p.x, p.y - 60, 330]); for (const c of M.CHESTS) if (c.y > 1500 && !this.has('chests', c.id)) L.push([c.x, c.y - 30, 170]); for (const d of M.DOORS) if (d.y > 1500) L.push([d.x, d.y - 100, 260]); if (this.region && this.region.room) { const R = M.ROOM[this.region.room]; L.push([R.door.x, R.door.y - 90, 330]); if (this.won(R.k)) L.push([R.out.x, R.out.y - 90, 330], [R.px, R.py - 90, 420]); } for (const f of this.foes) if (f.y > 1500) L.push([f.x, f.y - 60, 120]); for (const b of this.shots) if (b.y > 1500) L.push([b.x, b.y, 200]); if (this.boss && this.boss.y > 1500) L.push([this.boss.x, this.boss.y - 200, 620]); return L; }
  things(x, r, a, b, y0, y1) {
    const look = window.Pal[r.art].look, see = (q, y, m = 160) => q > a - m && q < b + m && y > y0 - m && y < y1 + m + 60, t = this.t; this.drawPools(x, a, b); for (const f of this.fx) if (f.back) f.draw(x); this.quests(x, r, see, t);
    for (const p of M.PINS) if (see(p.x, p.y)) pin(x, p.x, p.y, t, this.save.pin === p.id || this.has('pins', p.id)); for (const c of M.CHESTS) if (see(c.x, c.y)) box(x, c, this.has('chests', c.id), t); const bl = this.save.blot; if (bl && see(bl.x, bl.y)) blot(x, bl, t); 
    if (this.boss && this.boss.behind) this.boss.render(x, t); for (const g of this.rags) if (see(g.rag.p[1].x, g.rag.p[1].y)) { const J = g.rag.joints(); J.w = 0; x.save(); x.globalAlpha = 1 - (g.fade || 0); STYLE[g.look.kind](x, J, g.look, { s: g.s, t, id: g.id, face: 1 }); if (g.hat) { const c = g.a.clip; g.a.clip = 'down'; g.hat(x, J, g.a, true); g.a.clip = c; } x.restore(); }
    if (this.boss && !this.boss.behind) this.boss.render(x, t); for (const f of this.foes) if (see(f.x, f.y, 260)) f.render(x); for (const p of this.players) if (p !== this.me && !p.hidden && see(p.x, p.y, 260)) p.render(x, look); if (this.me && !this.me.hidden && see(this.me.x, this.me.y, 260)) this.me.render(x, look); if (this.story) this.story.things(x, r, see);
  }
  item(x, it) { it.t += 1 / 60; const u = it.t; if (u < .45) return; if (u > 2.6) { this.items = this.items.filter(i => i !== it); return; } const k = EASE.B(clamp((u - .45) / .25)) * clamp((2.6 - u) / .2), y = it.y - 150 - 14 * EASE.O(clamp(u - .45)); x.save(); x.translate(it.x, y); x.scale(k, k); x.strokeStyle = '#F1C74A'; x.lineWidth = 5; x.lineCap = 'round'; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t0(this) * .4; seg(x, cos(a) * 78, sin(a) * 58, cos(a) * 98, sin(a) * 74); } x.fillStyle = 'rgba(255,250,228,.92)'; x.beginPath(); x.ellipse(0, 0, 66, 50, 0, 0, TAU); x.fill(); window.Icons.item(x, it.k, it.v, 1); x.restore(); }
}
const t0 = g => g.t;
const NONE = { mx: 0, none: true };
const box = (x, c, open, t) => {                                        // a pencil case
  const s = spr('case' + (open ? 1 : 0), 120, 90, x => { x.lineJoin = 'round'; x.strokeStyle = '#111'; x.lineWidth = 3; if (open) { x.fillStyle = '#A32025'; path(x, [[22, 48], [14, 14], [92, 6], [98, 46]], 1); x.fill(); x.stroke(); x.fillStyle = '#3b0d10'; x.fillRect(20, 46, 80, 14); } x.fillStyle = '#E3262E'; x.beginPath(); x.roundRect(16, open ? 50 : 40, 88, open ? 34 : 44, 9); x.fill(); x.stroke(); if (!open) { x.fillStyle = '#FF6B66'; x.fillRect(22, 45, 76, 6); x.strokeStyle = '#F6D36B'; x.lineWidth = 4; x.setLineDash([3, 3]); seg(x, 20, 58, 100, 58); x.setLineDash([]); x.fillStyle = '#F6D36B'; x.beginPath(); x.roundRect(82, 56, 9, 15, 3); x.fill(); } }); if (!open) { x.globalAlpha = .35 + .15 * sin(t * 3); x.drawImage(glow('#FFD84A'), c.x - 76, c.y - 104, 152, 152); x.globalAlpha = 1; } x.drawImage(s, c.x - 60, c.y - 84, 120, 90);
};
const blot = (x, b, t) => { const r = rng(5); x.fillStyle = '#D3121B'; x.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU, R = (i % 2 ? 54 : 41) * (1 + .03 * sin(t * 4 + i)); x.lineTo(b.x + cos(a) * R * (1 + r() * .16), b.y + 4 + sin(a) * R * .2); } x.fill(); const y = b.y - 62 - sin(t * 3) * 6; x.drawImage(glow('#FF5A4E'), b.x - 60, y - 60, 120, 120); droplet(x, { x: b.x, y: y + 10, r: 18, col: '#D3121B' }, t); text(x, String(b.n), b.x, y - 38, HAND(32), '#D3121B', 0, 'center'); };
window.GameClass = Game; window.freshSave = fresh; window.CELL = CELL;
})();
