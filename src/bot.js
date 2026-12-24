// The other one, when nobody is holding him: he keeps up, he picks fights, he shows off, and he comes back for you.
(() => {
'use strict';
const { clamp, lerp } = window.Rig, M = window.World, { WEAPONS, SKILLS } = window.Gear;
const { abs, sign, hypot, floor, min, max } = Math;

class Bot {
  constructor(g, p, o = {}) { Object.assign(this, { g, p, hot: false, plan: 'follow', t: 0, react: .3, lead: o.lead || null, helping: null, jumpT: 0, idleT: 0, stuck: 0, lx: 0 }, o); }
  // the buttons he would be pressing
  think(dt) {
    const { g, p } = this, L = this.lead ? this.lead() : g.me, I = this.I = { mx: 0, touch: true, ax: p.x + p.face * 300, ay: p.y - 60 }; this.t += dt; this.react -= dt; this.helping = null; if (!p.up) { if (p.state === 'down') I.mx = sign(L.x - p.x) * (abs(L.x - p.x) > 60 ? 1 : 0); return I; } if (!this.lead) this.keepUp(L);
    const dx = L.x - p.x, dy = L.y - p.y, d = hypot(dx, dy); if (this.restNear(I, L)) return I; if (L.state === 'down' && !this.lead && !p.used) { if (this.go(I, L.x - sign(dx) * 40, L.y, dt) || d < 80) { I.mx = 0; this.helping = L; } return I; }
    if (L.state === 'ride' && !this.lead) { if (p.state !== 'ride') { if (p.ground) I.horseP = true; } else { const w = L.x - sign(L.vx || L.face) * 120 - p.x; I.mx = abs(w) > 40 ? sign(w) : L.vx ? sign(L.vx) : 0; if (L.vy < -500 && p.ground) I.jumpP = true; I.jump = p.vy < 0; } this.gun(I); return I; } if (p.state === 'ride' && !this.lead) { I.horseP = true; return I; } if (p.state === 'hook') { if (L.state !== 'hook' && this.t % 1 < dt && L.y > p.y - 60) I.jumpP = true; return I; }
    const F = this.foe(), B = g.boss && g.boss.live && g.boss.seen ? g.boss : null; if (B && this.lead) this.lead_boss(I, B, L, dt); else if (B) this.boss(I, B, L, dt); else if (F && (d < 900 || this.lead)) this.fight(I, F, dt); else { const far = this.lead ? 30 : 130; if (d > far + 40 || abs(dy) > 160) this.go(I, L.x - (this.lead ? 0 : sign(dx) * 95), L.y, dt); else this.idle(I, L, dt); } this.duck(I); return I;
  }
  keepUp(L) { const { p, g } = this, far = abs(L.x - p.x) > 1250 || abs(L.y - p.y) > 820; this.lost = far || (hypot(L.x - p.x, L.y - p.y) > 420 && this.stuck > 1.6) ? (this.lost || 0) + 1 / 60 : 0; if (this.lost > .5 && L.up && (L.ground || L.state === 'ride' || L.state === 'hook') && !g.cine) { this.lost = 0; this.stuck = 0; if (L.state === 'hook') return; g.puff(p.x, p.y - 40, 8); g.bring(p); } }
  restNear(I, L) { const { p, g } = this; if (L.state !== 'rest' || !p.restAt) return false; const x = p.restAt.x - sign(L.x - p.restAt.x) * 70, d = x - p.x; if (p.state === 'rest') return true; if (abs(d) > 26) I.mx = sign(d) * .7; else if (p.ground) { p.face = sign(p.restAt.x - p.x) || 1; p.go('rest', 'sit', { blend: .2 }); } return true; }
  foe() { const { p, g } = this; let b = null, s = 9e9; for (const f of g.foes) { if (f.dead || f.draw < .8) continue; const dx = abs(f.x - p.x), dy = abs(f.y - p.y), q = dx + dy * 1.6 + (f.calm ? 260 : 0); if (q < s && dx < 760 && dy < 420) { s = q; b = f; } } return b; }
  // walk, jump and climb towards a place; true when there
  go(I, x, y, dt) {
    const p = this.p, dx = x - p.x, dy = y - p.y; if (abs(dx) > 34) I.mx = sign(dx); else if (abs(dy) < 60) return true; const d = I.mx || p.face; this.stuck = abs(p.x - this.lx) < 60 * dt && I.mx ? this.stuck + dt : max(0, this.stuck - dt * 2); this.lx = p.x; this.jumpT -= dt;
    if (p.ground) { const gap = M.floorAt(p.x + d * 60, p.y, 34) - p.y > 90 && dy < 200, wall = M.solid(p.x + d * 40, p.y - 60) || p.wall, up = dy < -110 && abs(dx) < 420; if ((gap && I.mx || wall || up) && this.jumpT <= 0) { I.jumpP = true; this.jumpT = .3; } if (dy > 120 && abs(dx) < 260 && M.platAt(p.x, p.y)) { I.down = true; I.jumpP = this.t % .5 < dt; } } else { I.jump = true; const over = M.floorAt(p.x + d * 30, p.y, 10) - p.y > 260; if (p.vy > 40 && p.jumps < 1 && (dy < -30 || over) && !I.down) I.jumpP = true; if (p.vy > 200 && p.jumps > 0 && over && dy < 60 && !p.dashed) I.dodgeP = true; if (p.prof.glide && over) I.jump = true; if (p.state === 'wall') { if (p.wallT > .3) I.jumpP = true; } }
    return false;
  }
  // when there is somebody to help: a few blows, then a breather, and more noise than damage
  mate(I, f, dt) {
    const { p, g } = this, dx = f.x - p.x, c = f.core(); I.ax = c[0]; I.ay = c[1]; this.beat = (this.beat ?? g.r(1, 2)) - dt; if (this.beat <= 0) { this.on = !this.on; this.beat = this.on ? g.r(.7, 1.5) : g.r(1.6, 3); if (!this.on && p.ground && p.state === 'free' && abs(dx) > 150 && g.rnd() < .5) { p.face = sign(dx) || 1; p.go('emote', g.pick(['come', 'wave', 'laugh', 'point']), { blend: .1 }); p.express('smug', 1.6); for (const q of g.foes) if (!q.dead && abs(q.x - p.x) < 520 && g.rnd() < .6) q.prey = p; } }
    if (this.on) return false; const gap = abs(dx); if (gap < 190) I.mx = -sign(dx) * .8; else if (gap > 430) this.go(I, f.x - sign(dx) * 300, f.y, dt); else if (p.ground && p.state === 'free') p.face = sign(dx) || p.face; return true;
  }
  fight(I, f, dt) {
    if (!this.lead && this.mate(I, f, dt)) return;
    const { p, g } = this, dx = f.x - p.x, dy = f.y - p.y, ad = abs(dx), c = f.core(); I.ax = c[0]; I.ay = c[1]; const armed = p.ammo[p.prof.gun] >= 1; if (this.react <= 0) { this.react = g.r(.5, 1.3); this.plan = f.fly || abs(dy) > 130 ? 'shoot' : ad > 330 ? (g.rnd() < .6 && armed ? 'shoot' : 'close') : g.rnd() < .82 ? 'hit' : 'shoot'; }
    if (this.plan === 'shoot' && armed) { I.shoot = true; I.shootP = this.t % .3 < dt; if (ad < 160) I.mx = -sign(dx); else if (ad > 560) I.mx = sign(dx); if (g.rnd() < .006 && p.ground) I.jumpP = true; } else { const reach = f.d.shield && !f.frozen ? 40 : 105; if (ad > reach || abs(dy) > 120) this.go(I, f.x - sign(dx) * 70, f.y, dt); else { if (abs(dx) > 14) p.face = sign(dx); I.hit = true; if (this.t % .16 < dt) I.hitP = true; if (g.rnd() < .01) I.up = true; } if (f.d.shield && f.guardUp && ad < 170 && p.ground && this.jumpT <= 0) { I.jumpP = true; this.jumpT = 1.2; I.mx = sign(dx); } }
    if (p.prof.skill && p.focus >= SKILLS[p.prof.skill].cost && g.rnd() < .01) I.skillP = true;
  }
  // against the big ones he keeps its attention, stays alive, and tells you what he has seen
  boss(I, B, L, dt) {
    const { p, g } = this, w = B.weak(), dx = w[0] - p.x, z = B.danger ? B.danger(p) : null; I.ax = w[0]; I.ay = w[1]; if (z && this.dread(I, z)) return; const A = g.arena, side = A ? (L.x < B.x ? 1 : -1) : -sign(dx) || 1; let x = B.x + side * 420; if (A) x = clamp(x, A.x0 + 120, A.x1 - 120); if (abs(x - p.x) > 90 && !(abs(dx) < 260 && sign(dx) === sign(x - p.x) && g.rnd() < .98)) I.mx = sign(x - p.x);
    this.beat = (this.beat ?? 2) - dt; if (this.beat <= 0) { this.on = !this.on; this.beat = this.on ? g.r(.5, 1.1) : g.r(1.6, 2.8); if (!this.on && p.ground && p.state === 'free' && g.rnd() < .35 && B.open <= 0) { p.face = sign(dx) || 1; p.go('emote', g.pick(['come', 'wave', 'laugh']), { blend: .1 }); p.express('smug', 1.5); } }
    if (this.on || B.open > 0) { if (B.open > 0 && B.reachable && !B.reachable(p)) I.mx = sign(dx); if (B.reachable && B.reachable(p)) { p.face = sign(dx) || p.face; I.hit = true; if (this.t % .3 < dt) I.hitP = true; } else if (p.ammo[p.prof.gun] >= 1) { I.shoot = true; I.shootP = this.t % .5 < dt; } }
  }
  dread(I, z) { const { p, g } = this, away = sign(p.x - z.x) || 1; if (abs(p.x - z.x) >= z.r + 40) return false; I.mx = z.jump ? 0 : away; if (z.jump) this.hop(I); else if (z.now && p.dodgeCd <= 0 && g.rnd() < .5) I.dodgeP = true; return true; }
  hop(I) { const p = this.p; if (p.ground) { if ((this.hopT || 0) < this.t) { I.jumpP = true; this.hopT = this.t + .95; } } else { I.jump = true; if (p.vy > 0 && p.jumps < 1) I.jumpP = true; } }
  lead_boss(I, B, L, dt) {
    const { p, g } = this, w = B.weak(), dx = w[0] - p.x, z = B.danger ? B.danger(p) : null; I.ax = w[0]; I.ay = w[1]; if (z) { const away = sign(p.x - z.x) || 1; if (abs(p.x - z.x) < z.r + 40) { I.mx = z.jump ? 0 : away; if (z.jump) this.hop(I); else if (z.now && p.dodgeCd <= 0 && g.rnd() < .5) I.dodgeP = true; return; } } if (p.hp < p.max * .4 && p.tapes > 0 && p.ground && !z) { I.healP = true; return; }
    const near = B.reachable ? B.reachable(p) : abs(dx) < 150; if (near && g.rnd() < .9 && !B.shy) { I.hit = true; if (this.t % .16 < dt) I.hitP = true; if (abs(dx) > 70) I.mx = sign(dx); if (w[1] < p.y - 190 && p.ground && g.rnd() < .05) I.jumpP = true; } else if (p.ammo[p.prof.gun] >= 1) { I.shoot = true; I.shootP = this.t % .3 < dt; const want = 300 + 60 * Math.sin(this.t); if (abs(dx) > want + 160) I.mx = sign(dx); else if (abs(dx) < want - 120) I.mx = -sign(dx); } else if (abs(dx) > 120) I.mx = sign(dx); if (p.prof.skill && p.focus >= SKILLS[p.prof.skill].cost && g.rnd() < .02) I.skillP = true; if (g.rnd() < .004 && p.ground) I.jumpP = true;
  }
  duck(I) {                                                             // somebody is winding up, or something is coming in fast
    const { p, g } = this; if (p.dodgeCd > 0 || this.nerve > this.t) return; for (const f of g.foes) if (f.token && f.prey === p && f.tell > 0 && f.tell < .16 && abs(f.x - p.x) < 150) { this.nerve = this.t + .5; if (g.rnd() < (this.lead ? .62 : .8)) { I.dodgeP = true; I.mx = g.rnd() < .5 ? sign(p.x - f.x) || 1 : sign(f.x - p.x) || 1; } return; } for (const b of g.shots) if (b.team && hypot(b.x - p.x, b.y - p.y + 60) < 130) { this.nerve = this.t + .4; if (g.rnd() < .45) I.dodgeP = true; return; }
  }
  gun(I) { const f = this.foe(); if (f && this.p.ammo[this.p.prof.gun] >= 1) { const c = f.core(); I.ax = c[0]; I.ay = c[1]; I.shoot = true; I.shootP = this.t % .3 < .02; } }
  idle(I, L, dt) {
    const { p, g } = this; this.idleT += dt; if (L.vx) this.idleT = 0; p.face = p.state === 'free' && this.idleT > .3 && this.idleT < .4 ? sign(L.x - p.x) || p.face : p.face; if (p.hp < p.max * .5 && p.tapes > 0) { I.healP = true; return; }
    if (this.idleT > 1.4 && !this.lead && p.state === 'free' && p.ground && (this.showT || 0) < this.t && !(g.region && g.region.room)) { const W = [...M.CHESTS.filter(c => !g.has('chests', c.id)), ...M.DOORS.filter(d => !g.has('flags', 'door:' + d.id))].filter(q => abs(q.x - p.x) < 900 && abs(q.y - p.y) < 620).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0]; if (W) { this.showT = this.t + g.r(9, 15); p.face = sign(W.x - p.x) || 1; p.go('emote', 'point', { blend: .15 }); p.express('shock', 2.4); return; } }
    if (this.idleT > 5 && p.state === 'free' && p.ground && !this.lead) { this.idleT = -g.r(3, 7); const k = g.pick(['tap', 'dance', 'sit', 'look', 'shrug', 'crossarms', 'laugh', 'point']); p.face = sign(L.x - p.x) || 1; p.go('emote', k, { blend: .15 }); p.express(k === 'laugh' || k === 'dance' ? 'happy' : k === 'tap' || k === 'crossarms' ? 'smug' : 'dots', 3); }
  }
}
window.Bot = Bot;
})();
