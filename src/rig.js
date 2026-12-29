// Stick figure rig: poses, clips, inverse kinematics, ragdoll and the drawing styles.
// Rig space: units are roughly percent of body height, y points up, the figure faces +x.
// Limb angles: 0 = straight down, 90 = forward, 180 = up, -90 = back.
window.INAPP = () => !(document.fullscreenElement || document.webkitFullscreenElement) && (navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);   // opened from its icon
(() => {
'use strict';
const D = Math.PI / 180, TAU = Math.PI * 2;
const { sin, cos, abs, min, max, hypot, atan2, acos, floor, PI } = Math;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const EASE = {
  L: k => k, O: k => 1 - (1 - k) ** 3, I: k => k ** 3, S: k => k * k * (3 - 2 * k),
  X: k => k >= 1 ? 1 : 1 - 2 ** (-10 * k),
  B: k => 1 + 2.9 * (k - 1) ** 3 + 1.9 * (k - 1) ** 2, H: k => k < 1 ? 0 : 1,
};

const LEG = 50, ARM = 35, TORSO = 30, NECK = 12.2, HEAD = 9.6;
const BASE = { h: [0, 43], t: 9, c: .35, n: -6, F: [80, .72], B: [58, .6], f: [15, 0], b: [-17, 0], r: 0, w: 90 };
const P = (a, e) => ({ a, e });               // a leg given as angle + extension instead of a planted point

const toPolar = (h, l) => l.a !== undefined ? l : { a: atan2(l[0] - h[0], h[1] - l[1]) / D, e: hypot(l[0] - h[0], h[1] - l[1]) / LEG };
const near = (a, b) => { while (b - a > 180) b -= 360; while (b - a < -180) b += 360; return b; };

function mixLeg(h0, l0, h1, l1, u, blend) {
  if (Array.isArray(l0) && Array.isArray(l1)) {
    const d = hypot(l1[0] - l0[0], l1[1] - l0[1]);
    return [lerp(l0[0], l1[0], u), lerp(l0[1], l1[1], u) + (d > 5 ? sin(PI * u) * min(9, d * .28) : 0)];
  }
  const p = toPolar(h0, l0), q = toPolar(h1, l1);
  const qa = blend || Array.isArray(l0) || Array.isArray(l1) ? near(p.a, q.a) : q.a;
  return { a: lerp(p.a, qa, u), e: lerp(p.e, q.e, u) };
}
const mixGrip = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
function mix(p, q, u, blend) {
  const arm = (a, b) => [lerp(a[0], blend ? near(a[0], b[0]) : b[0], u), lerp(a[1], b[1], u), (u < .5 ? a : b)[2]];
  return {
    h: [lerp(p.h[0], q.h[0], u), lerp(p.h[1], q.h[1], u)],
    t: lerp(p.t, q.t, u), c: lerp(p.c, q.c, u), n: lerp(p.n, q.n, u),
    F: arm(p.F, q.F), B: arm(p.B, q.B),
    f: mixLeg(p.h, p.f, q.h, q.f, u, blend), b: mixLeg(p.h, p.b, q.h, q.b, u, blend),
    r: lerp(p.r, blend ? near(p.r, q.r) : q.r, u), w: lerp(p.w, blend ? near(p.w, q.w) : q.w, u),
    ...(p.K || q.K ? { K: mixGrip(p.K || q.K, q.K || p.K, u), ed: lerp(p.ed ?? 1, q.ed ?? 1, u), gap: lerp(p.gap ?? 10, q.gap ?? 10, u) } : 0),
  };
}

// Pose -> joints. Names: hip, mid (spine), neck, head, elbows eF/eB, hands hF/hB, knees kF/kB, feet fF/fB.
function solve(p) {
  const [hx, hy] = p.h, t = p.t * D, ux = sin(t), uy = cos(t);
  const J = { hip: [hx, hy], neck: [hx + ux * TORSO, hy + uy * TORSO] };
  J.mid = [hx + ux * TORSO * .5 - uy * p.c * 6, hy + uy * TORSO * .5 + ux * p.c * 6];
  const hd = (p.t + p.n + p.c * 14) * D;
  J.head = [J.neck[0] + sin(hd) * NECK, J.neck[1] + cos(hd) * NECK];
  const sh = [lerp(hx, J.neck[0], .93), lerp(hy, J.neck[1], .93)];
  const two = (o, a, e, len, sgn) => {
    const d = clamp(e, .1, .998), A = acos(d) * sgn, r = a * D;
    return [[o[0] + sin(r + A) * len / 2, o[1] - cos(r + A) * len / 2], [o[0] + sin(r) * d * len, o[1] - cos(r) * d * len]];
  };
  J.sh = sh;
  [J.eF, J.hF] = two(sh, p.F[0], p.F[1], ARM, p.F[2] || -1);
  [J.eB, J.hB] = two(sh, p.B[0], p.B[1], ARM, p.B[2] || -1);
  if (p.K) {                                   // K = where the leading hand grips, measured from the hip. The other hand sits further down the handle.
    const w = p.w * D, dir = [sin(w), -cos(w)];
    const to = (x, y) => { const dx = x - sh[0], dy = y - sh[1]; return two(sh, atan2(dx, -dy) / D, hypot(dx, dy) / ARM, ARM, -1); };
    [J.eF, J.hF] = to(hx + p.K[0], hy + p.K[1]); [J.eB, J.hB] = to(J.hF[0] - dir[0] * (p.gap ?? 10), J.hF[1] - dir[1] * (p.gap ?? 10));
  }
  const lf = toPolar(p.h, p.f), lb = toPolar(p.h, p.b);
  [J.kF, J.fF] = two(J.hip, lf.a, lf.e, LEG, 1);
  [J.kB, J.fB] = two(J.hip, lb.a, lb.e, LEG, 1);
  if (p.r) {
    const c = cos(p.r * D), s = sin(p.r * D);
    for (const k in J) { const q = J[k], x = q[0] - hx, y = q[1] - hy; J[k] = [hx + x * c + y * s, hy - x * s + y * c]; }
  }
  J.w = p.K ? p.w - p.r : p.w; J.r = p.r; J.ed = p.ed ?? 1; J.gap = p.gap ?? 10;
  return J;
}

// ---- Clips -------------------------------------------------------------------------------------
// A key inherits whatever it leaves out from the key before it. e = how the figure arrives at the key.
const CLIPS = {};
function clip(name, keys, o = {}) {
  let last = { ...BASE, ...(o.base || {}) };
  const ks = keys.map(([t, k = {}, e = 'S']) => { last = { ...last, ...k }; return { t, p: last, e }; });
  CLIPS[name] = { ks, dur: ks[ks.length - 1].t, ...o };
}
const cyc = (pts, u) => {                      // closed Catmull-Rom through [time, x, y] points
  const n = pts.length; u = (u % 1 + 1) % 1; let i = n - 1;
  for (let k = 0; k < n; k++) if (u >= pts[k][0]) i = k;
  const g = j => { const q = pts[(j % n + n) % n]; return q; };
  const a = g(i), b = g(i + 1), z = g(i - 1), c = g(i + 2);
  const t0 = a[0], t1 = b[0] + (i + 1 >= n ? 1 : 0), k = (u - t0) / (t1 - t0), k2 = k * k, k3 = k2 * k;
  return [1, 2].map(d => .5 * (2 * a[d] + (b[d] - z[d]) * k + (2 * z[d] - 5 * a[d] + 4 * b[d] - c[d]) * k2 + (3 * a[d] - z[d] - 3 * b[d] + c[d]) * k3));
};
function gait(name, dur, foot, o) {
  CLIPS[name] = {
    dur, loop: true, fn(u) {
      const a = cyc(foot, u), b = cyc(foot, u + .5), s = sin(TAU * (u - .02)), hy = o.hip + o.bob * cos(TAU * 2 * (u - o.bp));
      return {
        h: [0, hy], t: o.lean + 2.5 * cos(TAU * 2 * u), c: o.c ?? .3, n: o.n ?? -8,
        F: [o.am - o.aw * s, o.ae + .08 * s, -1], B: [o.am + o.aw * s, o.ae - .08 * s, -1],
        f: [a[0], max(0, a[1])], b: [b[0], max(0, b[1])], r: 0, w: 60 - 20 * s,
      };
    },
  };
}
gait('run', .5, [[0, 24, 3], [.1, 12, 0], [.24, -8, 0], [.38, -28, 6], [.48, -36, 20], [.6, -24, 31], [.74, 6, 25], [.88, 27, 14]],
  { hip: 44, bob: 3.4, bp: .96, lean: 21, am: 12, aw: 62, ae: .68, n: -14, c: .45 });
gait('walk', .86, [[0, 16, 1], [.15, 8, 0], [.32, -6, 0], [.5, -18, 2], [.62, -18, 10], [.78, 0, 9], [.92, 14, 5]],
  { hip: 46, bob: 1.3, bp: .25, lean: 5, am: 6, aw: 30, ae: .84 });
gait('sneak', .8, [[0, 20, 1], [.15, 11, 0], [.32, -4, 0], [.5, -17, 2], [.62, -18, 12], [.78, 2, 13], [.92, 18, 6]],
  { hip: 39, bob: 1.6, bp: .25, lean: 20, am: 48, aw: 16, ae: .62, c: .7 });

clip('idle', [[0], [.42, { h: [1, 40.6], t: 11, F: [75, .68], B: [52, .56] }], [.84, BASE]], { loop: true });
clip('stand', [[0, { h: [0, 48.5], t: 1, c: .1, n: 0, F: [8, .95], B: [-6, .95], f: [6, 0], b: [-7, 0] }], [.9, { h: [0, 47.6], F: [10, .93], B: [-8, .93] }], [1.8, { h: [0, 48.5], F: [8, .95], B: [-6, .95] }]], { loop: true });
clip('jab', [[0], [.045, { h: [-3, 42], t: 2, F: [66, .5], B: [40, .5] }, 'O'], [.095, { h: [10, 41], t: 20, F: [93, 1], B: [26, .46], f: [24, 0], b: [-18, 0], n: -14 }, 'X'], [.17, { h: [11, 41], t: 21 }], [.3, BASE]], { hit: .085, reach: 48, tr: ['F', .04, .11] });
clip('cross', [[0], [.07, { h: [-3, 41], t: -4, B: [-44, .55], F: [88, .7], n: 2 }, 'O'], [.125, { h: [15, 39], t: 30, c: .6, B: [95, 1], F: [8, .5], f: [27, 0], b: [-22, 1], n: -24 }, 'X'], [.23, { h: [16, 39], t: 31 }], [.38, BASE]], { hit: .115, reach: 54, tr: ['B', .07, .14] });
clip('upper', [[0], [.1, { h: [4, 27], t: 32, c: .8, B: [-12, .62], F: [70, .5], f: [16, 0], b: [-15, 0], n: -26 }, 'O'], [.165, { h: [11, 51], t: -12, c: -.5, B: [166, 1], F: [-24, .7], f: [15, 3], b: [-9, 0], n: 12 }, 'X'], [.29, { h: [12, 53], t: -14 }], [.46, BASE]], { hit: .15, reach: 47, tr: ['B', .1, .19] });
clip('round', [[0], [.1, { h: [0, 38], t: 24, c: .6, b: P(-52, .74), F: [30, .55], B: [104, .6], f: [8, 0], n: -16 }, 'O'], [.15, { h: [4, 45], t: -14, c: 0, b: P(24, .72), F: [-16, .8], B: [60, .8] }, 'L'], [.195, { h: [7, 47], t: -46, c: -.4, b: P(108, 1), F: [-58, .92], B: [28, .9], f: [6, 1], n: 34 }, 'X'], [.32, { b: P(111, 1), t: -47 }], [.56, BASE]], { hit: .185, reach: 52, tr: ['b', .1, .22] });
clip('sweep', [[0], [.1, { h: [-4, 24], t: 30, f: P(20, .62), b: [-10, 0], F: [30, .7], B: [-50, .9] }, 'O'], [.17, { h: [-6, 19], t: -30, f: P(86, 1), b: P(-6, .4), B: [-42, .95], F: [100, .7], n: 24 }, 'X'], [.28, {}], [.48, BASE]], { hit: .16, reach: 46, tr: ['f', .1, .2] });
clip('axe', [[0], [.12, { h: [4, 46], t: -22, b: P(172, .96), F: [-30, .8], B: [30, .8], f: [4, 0], n: 16 }, 'O'], [.19, { h: [10, 40], t: 26, b: P(66, 1), F: [-50, .85], B: [-20, .8], f: [2, 0], n: -20 }, 'X'], [.32, {}], [.5, BASE]], { hit: .18, reach: 46, tr: ['b', .11, .21] });
clip('fly', [[0, { h: [0, 30], t: 28, F: [-40, .7], B: [-60, .7], f: [10, 0], b: [-8, 0] }], [.12, { h: [0, 46], t: -8, f: P(62, .6), b: P(28, .5), F: [60, .7], B: [-20, .7], n: 4 }, 'O'], [.2, { t: -44, f: P(96, 1), b: P(46, .46), F: [-46, .95], B: [44, .8], c: -.3, n: 36 }, 'X'], [.6, {}]], { hit: .28, reach: 56, tr: ['f', .12, .24] });
clip('knee', [[0], [.08, { h: [0, 38], t: 16, b: P(-40, .8), F: [100, .8], B: [96, .8] }, 'O'], [.14, { h: [10, 49], t: -10, b: P(80, .55), F: [40, .5], B: [36, .5], f: [6, 2], c: -.3, n: 8 }, 'X'], [.24, {}], [.38, BASE]], { hit: .13, reach: 41, tr: ['b', .08, .15] });
clip('hit', [[0, { h: [-7, 41], t: -26, c: -.9, n: -22, F: [42, .85], B: [-8, .85], f: [12, 0], b: [-20, 0] }], [.14, { h: [-9, 40], t: -20 }, 'O'], [.4, BASE]], {});
clip('hitlow', [[0, { h: [-6, 36], t: 48, c: 1, n: 14, F: [20, .8], B: [4, .8], f: [10, 0], b: [-18, 0] }], [.18, { h: [-7, 35], t: 44 }, 'O'], [.44, BASE]], {});
clip('block', [[0], [.05, { h: [-5, 39], t: -4, F: [116, .55], B: [104, .5], n: 8, b: [-22, 0] }, 'X'], [.24, { h: [-7, 39] }], [.36, BASE]], {});
clip('jump', [[0, { h: [0, 32], t: 20, F: [-30, .8], B: [-50, .8], f: [8, 0], b: [-8, 0] }], [.1, { h: [0, 50], t: 4, F: [150, .85], B: [120, .8], f: P(24, .8), b: P(-26, .92) }, 'O'], [.3, { f: P(58, .56), b: P(14, .66), F: [96, .8], B: [60, .7], t: 12 }], [.6, { f: P(22, .9), b: P(-8, .84), F: [120, .8], B: [-60, .8] }]], {});
clip('flip', [[0, { h: [0, 34], t: 18, F: [-30, .8], B: [-50, .8], f: [8, 0], b: [-8, 0] }], [.1, { h: [0, 48], r: 20, F: [150, .8], B: [140, .8], f: P(10, .85), b: P(-20, .9) }, 'O'], [.22, { r: 130, t: 34, c: 1, F: [50, .5], B: [44, .5], f: P(80, .5), b: P(66, .46), n: 16 }, 'L'], [.42, { r: 300 }, 'L'], [.56, { r: 360, t: 8, c: .2, F: [110, .85], B: [-60, .85], f: P(26, .86), b: P(-10, .8), n: -6 }, 'O']], {});
clip('backflip', [[0, { h: [0, 32], t: 10, F: [-40, .9], B: [-60, .9], f: [6, 0], b: [-8, 0] }], [.1, { h: [0, 48], t: -14, F: [168, .95], B: [176, .95], f: P(8, .95), b: P(-6, .95), c: -.6 }, 'O'], [.24, { r: -130, c: .6, F: [60, .6], B: [54, .6], f: P(86, .5), b: P(76, .5) }, 'L'], [.42, { r: -290 }, 'L'], [.58, { r: -360, t: 14, c: .3, F: [84, .8], B: [-70, .8], f: P(24, .86), b: P(-4, .82) }, 'O']], {});
clip('roll', [[0, { h: [0, 34], t: 40, c: 1, F: [40, .8], B: [30, .8] }], [.1, { h: [0, 21], r: 70, t: 30, f: P(80, .5), b: P(70, .46), F: [50, .5], B: [44, .5], n: 26 }, 'L'], [.34, { h: [0, 19], r: 290 }, 'L'], [.46, { h: [0, 34], r: 360, t: 22, c: .5, f: [14, 0], b: [-12, 0], n: -8 }, 'O']], {});
clip('slide', [[0, { h: [0, 34], t: 0, f: [18, 0], b: [-8, 0] }], [.1, { h: [0, 15], t: -48, c: -.2, f: P(82, 1), b: P(64, .5), B: [-38, .72], F: [90, .95], n: 44 }, 'O'], [.62, {}]], {});
clip('land', [[0, { h: [0, 29], t: 34, c: .9, F: [10, .85], B: [-60, .9], f: [15, 0], b: [-14, 0], n: -16 }], [.1, { h: [0, 27] }, 'O'], [.3, BASE]], {});
clip('slashA', [[0, { w: 60 }], [.09, { h: [-4, 42], t: -14, F: [-176 + 360, .82], B: [196, .7], w: 262, n: 8, b: [-20, 0] }, 'O'], [.15, { h: [14, 37], t: 34, c: .6, F: [58, 1], B: [40, .86], w: 34, f: [27, 0], b: [-22, 0], n: -24 }, 'X'], [.27, { h: [15, 37], w: 28 }], [.44, { ...BASE, w: 60 }]], { hit: .14, reach: 70, tr: ['w', .09, .17] });
clip('slashB', [[0, { w: 34 }], [.08, { h: [-2, 34], t: 26, F: [-34, .9], B: [-14, .7], w: -70, n: -14, c: .7 }, 'O'], [.145, { h: [12, 45], t: -8, c: -.3, F: [132, 1], B: [110, .8], w: 158, f: [22, 0], b: [-20, 0], n: 0 }, 'X'], [.26, { w: 164 }], [.42, { ...BASE, w: 60 }]], { hit: .135, reach: 70, tr: ['w', .08, .165] });
clip('thrust', [[0, { w: 90 }], [.14, { h: [-10, 38], t: -6, F: [-60, .6, 1], B: [40, .8], w: 92, b: [-22, 0], n: 6 }, 'O'], [.2, { h: [18, 34], t: 36, F: [86, 1], B: [-50, .9], w: 90, f: [32, 0], b: [-24, 0], c: .3, n: -28 }, 'X'], [.36, {}], [.54, { ...BASE, w: 60 }]], { hit: .19, reach: 82, tr: ['w', .15, .21] });
clip('throw', [[0, { w: 90, F: [60, .7] }], [.26, { h: [-8, 42], t: -18, F: [226, .92], B: [84, .95], w: 98, f: [18, 0], b: [-20, 0], n: 14 }, 'O'], [.4, { w: 98 }], [.47, { h: [14, 39], t: 34, F: [62, 1], B: [-40, .8], w: 80, f: [26, 0], b: [-24, 2], c: .5, n: -22 }, 'X'], [.62, {}], [.8, BASE]], { hit: .45, reach: 400, tr: ['F', .4, .49] });
clip('cup', [[0, { h: [0, 40] }], [.18, { h: [0, 27], t: 34, c: .7, F: [34, .94], B: [26, .94], f: [17, 0], b: [-15, 0], n: 6 }, 'O'], [.44, {}], [.53, { h: [2, 51], t: -10, c: -.5, F: [172, 1], B: [164, 1], f: [10, 2], b: [-11, 0], n: 22 }, 'X'], [.75, {}], [1, BASE]], { tr: ['F', .44, .55] });
clip('down', [[0, { h: [0, 9], t: -86, c: 0, n: 8, F: [-96, .9], B: [-60, .9], f: P(88, .98), b: P(80, .9) }], [1, {}]], { loop: true });
clip('getup', [[0, { h: [0, 9], t: -86, c: 0, n: 8, F: [-96, .9], B: [-60, .9], f: P(88, .98), b: P(80, .9) }], [.22, { h: [0, 16], t: -34, c: .6, F: [30, .8], B: [-50, .95], f: [22, 0], b: [10, 0] }], [.46, { h: [4, 28], t: 34, c: .8, F: [30, .8], B: [10, .8], f: [16, 0], b: [-10, 0] }], [.7, BASE]], {});
clip('slip', [[0, { h: [0, 45], t: 6, f: [18, 0], b: [-12, 0] }], [.16, { h: [6, 42], t: -30, f: P(84, 1), b: P(40, .9), F: [150, .9], B: [-120, .9], c: -.5, n: -10 }, 'O'], [.34, { h: [12, 46], t: -78, f: P(118, 1), b: P(98, .95), F: [172, .95], B: [-150, .95], n: -14 }], [.5, { h: [16, 9], t: -88, f: P(96, 1), b: P(74, .8), F: [-110, .95], B: [-70, .95], n: 4, c: 0 }, 'I'], [.56, { h: [17, 13], f: P(112, .95), b: P(92, .86) }, 'O'], [.66, { h: [18, 9], f: P(88, 1), b: P(78, .9) }, 'I'], [1.1, {}]], {});
clip('hug', [[0, { h: [0, 48], t: 0, F: [80, .9], B: [100, .9], f: [7, 0], b: [-8, 0] }], [.5, { h: [0, 46], t: -8, F: [150, 1], B: [-150, 1], n: -6 }], [.62, { h: [10, 44], t: 22, F: [94, 1], B: [84, 1] }, 'X'], [1, {}], [1.3, { h: [0, 48], t: 0, F: [80, .9], B: [100, .9] }]], {});
clip('shield', [[0, { h: [0, 39], t: 14, F: [86, .7], B: [50, .6], f: [16, 0], b: [-18, 0] }], [.5, { h: [1, 37.4], F: [86, .68] }], [1, { h: [0, 39], F: [86, .7] }]], { loop: true });
// ---- Swords. K is the grip, w the blade's angle, ed which way the edge faces (1 = the way a downward cut travels).
// A sword clip named k-<x> stands in for <x> whenever the figure is holding one.
const GUARD = { h: [0, 40], t: 5, c: .2, n: -3, f: [17, 0], b: [-18, 0], K: [22, 10], w: 116, ed: 1, gap: 10 };   // middle guard: hands by the belt, point at the other one's throat
clip('k-idle', [[0], [.5, { h: [1, 38.6], K: [22.6, 9], w: 113 }], [1, GUARD]], { loop: true, base: GUARD });
clip('k-stand', [[0, { h: [0, 48], t: 1, c: .1, n: 2, f: [6, 0], b: [-7, 0], K: [9, 0], w: 34 }], [.9, { h: [0, 47.2] }], [1.8, { h: [0, 48] }]], { loop: true, base: GUARD });
clip('k-slashA', [[0], [.05, { h: [-2, 42], t: -4, K: [10, 44], w: 196, b: [-20, 0] }, 'O'], [.09, { h: [-3, 43], t: -9, c: -.2, K: [2, 52], w: 232, n: 4 }, 'O'], [.118, { h: [7, 41], t: 14, c: .3, K: [33, 34], w: 138, f: [24, 3], n: -12 }, 'I'], [.15, { h: [14, 37], t: 30, c: .6, K: [28, 1], w: 60, f: [28, 0], b: [-22, 0], n: -22 }, 'O'], [.27, { h: [15, 37], K: [27, -1], w: 54 }], [.44, GUARD]], { hit: .13, reach: 66, tr: ['w', .09, .155], base: GUARD });
clip('k-slashB', [[0, { h: [14, 37], t: 30, c: .6, K: [27, 0], w: 54, f: [27, 0], b: [-22, 0], n: -20 }], [.07, { h: [2, 35], t: 24, K: [4, 2], w: -48, ed: -1, n: -16 }, 'O'], [.108, { h: [9, 40], t: 10, c: .2, K: [31, 14], w: 62 }, 'I'], [.145, { h: [12, 45], t: -8, c: -.2, K: [17, 48], w: 168, f: [22, 0], b: [-20, 0], n: 2 }, 'O'], [.26, { K: [14, 50], w: 182 }], [.42, GUARD]], { hit: .125, reach: 66, tr: ['w', .07, .15], base: GUARD });
clip('k-thrust', [[0], [.13, { h: [-10, 38], t: -4, K: [-4, 20], w: 96, b: [-22, 0], n: 4 }, 'O'], [.19, { h: [18, 34], t: 34, c: .3, K: [42, 16], w: 90, f: [32, 0], b: [-24, 0], n: -26 }, 'X'], [.36, {}], [.54, GUARD]], { hit: .18, reach: 82, tr: ['w', .14, .2], base: GUARD });
// drawn from the hip on the way past, then held out low with the other one still standing behind
clip('k-dash', [[0, { h: [4, 32], t: 40, c: .5, K: [-8, 6], w: -62, f: [26, 0], b: [-28, 4], n: -28 }], [.05, { h: [10, 32], t: 34, K: [34, 20], w: 74 }, 'I'], [.09, { h: [14, 31], t: 24, c: .4, K: [34, 26], w: 122, ed: -1, f: [32, 0], b: [-28, 0], n: -18 }, 'O'], [.5, { h: [14, 30], w: 126 }], [.62, { h: [6, 40], t: 8, K: [26, 18], w: 100, ed: 1 }], [.68, { K: [27, 5], w: 48 }, 'X'], [.95, {}]], { hit: .05, reach: 60, tr: ['w', 0, .09], base: GUARD });
clip('k-spin', [[0, { h: [0, 40], t: 14, K: [-6, 12], w: -80, ed: -1, f: [16, 0], b: [-18, 0] }], [.1, { h: [2, 38], t: 10, K: [30, 18], w: 90, f: [12, 0], b: [-12, 6] }, 'I'], [.2, { h: [4, 39], t: 6, K: [-24, 18], w: 270, f: [-10, 3], b: [14, 0] }, 'L'], [.3, { h: [6, 38], t: 12, K: [30, 16], w: 450, f: [22, 0], b: [-16, 0] }, 'L'], [.5, { K: [28, 6], w: 418 }, 'O'], [.62, {}]], { hit: .1, reach: 62, tr: ['w', .02, .32], base: GUARD });
clip('k-over', [[0], [.2, { h: [-4, 44], t: -12, c: -.4, K: [0, 54], w: 244, n: 8, f: [15, 0], b: [-20, 0] }, 'O'], [.42, { h: [-5, 43], K: [-1, 54], w: 250 }], [.47, { h: [8, 40], t: 18, K: [34, 30], w: 130, f: [28, 2] }, 'I'], [.51, { h: [18, 32], t: 40, c: .7, K: [27, -3], w: 56, f: [34, 0], b: [-24, 0], n: -26 }, 'O'], [.85, {}], [1.05, GUARD]], { hit: .48, reach: 66, tr: ['w', .42, .52], base: GUARD });
for (const [n, K, w, sw] of [['run', [-9, 3], -66, 5], ['sneak', [16, 12], 118, 3], ['walk', [12, 2], 40, 2]]) { const g = CLIPS[n]; CLIPS['k-' + n] = { ...g, fn: u => ({ ...g.fn(u), K: [K[0] + sw * .6 * sin(TAU * u), K[1] + sw * .4 * cos(TAU * 2 * u)], w: w + sw * sin(TAU * u), ed: 1, gap: 10 }) }; }

// ---- Long weapons: hands wide apart
const PIKE = { ...GUARD, K: [17, 14], w: 99, gap: 25 };
clip('p-idle', [[0], [.5, { h: [1, 38.6], K: [18, 13], w: 97 }], [1, PIKE]], { loop: true, base: PIKE });
clip('p-slashA', [[0], [.1, { h: [-8, 38], t: -6, K: [-2, 20], w: 93, b: [-22, 0] }, 'O'], [.15, { h: [14, 35], t: 28, c: .3, K: [33, 20], w: 91, f: [30, 0], b: [-24, 0], n: -20 }, 'X'], [.24, {}], [.4, PIKE]], { hit: .14, reach: 92, tr: ['w', .1, .16], base: PIKE });
clip('p-slashB', [[0], [.1, { h: [-3, 38], t: -10, K: [4, 26], w: 214, b: [-20, 0] }, 'O'], [.18, { h: [10, 37], t: 24, c: .5, K: [28, 8], w: 66, f: [26, 0], b: [-22, 0], n: -14 }, 'X'], [.3, { w: 58 }], [.46, PIKE]], { hit: .165, reach: 84, tr: ['w', .1, .19], base: PIKE });
clip('p-spin', [[0], [.12, { h: [0, 41], t: 0, K: [10, 40], w: 190, gap: 14 }, 'O'], [.9, { w: 190 + 1080 }, 'L'], [1, { h: [8, 38], t: 16, K: [28, 16], w: 1172, gap: 25 }, 'O'], [1.3, {}]], { hit: .3, reach: 84, tr: ['w', .12, .92], base: { ...PIKE, ed: -1 } });
for (const [n, K, w, sw] of [['run', [10, 16], 104, 4], ['sneak', [16, 14], 98, 2], ['walk', [12, 12], 110, 2]]) { const g = CLIPS[n]; CLIPS['p-' + n] = { ...g, fn: u => ({ ...g.fn(u), K: [K[0] + sw * .5 * sin(TAU * u), K[1] + sw * .4 * cos(TAU * 2 * u)], w: w + sw * .5 * sin(TAU * u), ed: 1, gap: 25 }) }; }
// ---- Heavy things: carried on the shoulder, swung with the whole body
const HEAVY = { ...GUARD, h: [0, 41], t: 3, K: [15, 21], w: 226, gap: 13, n: 2 };
clip('h-idle', [[0], [.6, { h: [1, 39.6], K: [15, 19.6], w: 224 }], [1.2, HEAVY]], { loop: true, base: HEAVY });
clip('h-slashA', [[0], [.2, { h: [-6, 43], t: -18, c: -.6, K: [-2, 50], w: 262, gap: 20, b: [-22, 0], n: 10 }, 'O'], [.3, { h: [-7, 43], w: 268 }], [.35, { h: [6, 42], t: 14, K: [32, 34], w: 140, f: [26, 4] }, 'I'], [.385, { h: [17, 31], t: 46, c: .8, K: [30, 1], w: 72, f: [32, 0], b: [-24, 0], n: -26 }, 'O'], [.75, {}], [1, HEAVY]], { hit: .375, reach: 66, tr: ['w', .3, .39], base: HEAVY });
clip('h-slashB', [[0], [.18, { h: [-9, 36], t: -8, K: [-14, 18], w: -96 + 360, gap: 18, b: [-24, 0], f: [14, 0], n: 4 }, 'O'], [.26, { h: [-10, 36] }], [.31, { h: [8, 38], t: 10, K: [32, 20], w: 100, f: [26, 0] }, 'I'], [.36, { h: [14, 40], t: -14, K: [12, 44], w: 196, f: [28, 0], b: [-18, 0], ed: -1 }, 'O'], [.6, { w: 206 }], [.85, HEAVY]], { hit: .305, reach: 64, tr: ['w', .26, .37], base: HEAVY });
for (const [n, K, w, sw] of [['run', [13, 22], 236, 7], ['sneak', [14, 20], 228, 3], ['walk', [14, 21], 228, 3]]) { const g = CLIPS[n]; CLIPS['h-' + n] = { ...g, fn: u => ({ ...g.fn(u), t: g.fn(u).t * .6, K: [K[0], K[1] + sw * .4 * cos(TAU * 2 * u)], w: w + sw * .5 * sin(TAU * 2 * u), ed: 1, gap: 13 }) }; }

for (const n of ['dash', 'spin', 'over']) CLIPS[n] = CLIPS['k-' + n];

clip('ride', [[0, { h: [0, 4], t: 14, c: .3, n: -8, F: [62, .82], B: [54, .8], f: P(52, .8), b: P(40, .82) }], [.14, { h: [0, 9], t: 20, F: [66, .8], B: [58, .78], f: P(48, .84), b: P(36, .86) }], [.3, { h: [0, 4], t: 14, F: [62, .82], B: [54, .8], f: P(52, .8), b: P(40, .82) }]], { loop: true });
clip('surf', [[0, { h: [0, 34], t: 16, c: .4, n: -6, F: [96, .9], B: [-84, .92], f: [22, 0], b: [-22, 0] }], [.6, { h: [0, 31], t: 20, F: [104, .9], B: [-92, .92] }], [1.2, { h: [0, 34], t: 16, F: [96, .9], B: [-84, .92] }]], { loop: true });
clip('dangle', [[0, { h: [0, 0], t: 4, n: 6, c: 0, F: [176, 1], B: [-18, .9], f: P(8, .96), b: P(-14, .9) }], [.7, { t: -3, f: P(-6, .95), b: P(10, .92), B: [-10, .92] }], [1.4, { t: 4, f: P(8, .96), b: P(-14, .9), B: [-18, .9] }]], { loop: true });
clip('kneel', [[0, { h: [0, 22], t: 6, c: .5, n: 10, F: [40, .7], B: [20, .8], f: [14, 0], b: [-16, 1] }], [.8, { h: [0, 21], t: 8 }], [1.6, { h: [0, 22], t: 6 }]], { loop: true });

clip('cheer', [[0, { h: [0, 48], t: -2, F: [165, .9], B: [195, .9], f: [8, 0], b: [-9, 0], c: -.2, n: 0 }], [.2, { h: [0, 40], F: [140, .7], B: [220, .7] }], [.4, { h: [0, 48], F: [165, .9], B: [195, .9] }]], { loop: true });

function evalClip(name, t) {
  const c = CLIPS[name];
  if (c.fn) return c.fn((t / c.dur) % 1);
  if (c.loop) t %= c.dur; else t = min(t, c.dur);
  const ks = c.ks; let i = 0;
  while (i < ks.length - 2 && t >= ks[i + 1].t) i++;
  if (ks.length < 2) return ks[0].p;
  const a = ks[i], b = ks[i + 1];
  return mix(a.p, b.p, EASE[b.e](clamp((t - a.t) / (b.t - a.t))));
}

// ---- Ragdoll (verlet) -------------------------------------------------------------------------
const RN = ['head', 'neck', 'hip', 'eF', 'hF', 'eB', 'hB', 'kF', 'fF', 'kB', 'fB'];
const RL = [[0, 1, NECK], [1, 2, TORSO], [1, 3, ARM / 2], [3, 4, ARM / 2], [1, 5, ARM / 2], [5, 6, ARM / 2], [2, 7, LEG / 2], [7, 8, LEG / 2], [2, 9, LEG / 2], [9, 10, LEG / 2]];
const RM = [[0, 2, TORSO + 5], [2, 8, 24], [2, 10, 24], [1, 7, 24], [1, 9, 24], [0, 4, 12], [0, 6, 12], [8, 10, 7]]; // keep at least this far apart
class Ragdoll {
  constructor(J, s, vx, vy, spin, rnd) {
    this.s = s; this.t = 0; this.still = 0;
    this.p = RN.map(n => { const q = J[n], d = (J.hip[1] - q[1]) / (60 * s); return { x: q[0], y: q[1], px: q[0] - (vx * (.55 + .5 * d) + spin * d * 90 + (rnd() - .5) * (n.length < 3 ? 420 : 40)) / 60, py: q[1] - (vy + (rnd() - .5) * (n.length < 3 ? 420 : 40)) / 60 }; });
  }
  push(vx, vy, i) { this.p.forEach((q, k) => { const f = i === undefined ? 1 : k === i ? 1.6 : .5; q.px -= vx * f / 60; q.py -= vy * f / 60; }); this.still = 0; }
  step(floor, g, wall) {                       // fixed 1/60 s
    const s = this.s, r = 3.4 * s; let mv = 0;
    for (const q of this.p) { const vx = (q.x - q.px) * .996, vy = (q.y - q.py) * .996; q.px = q.x; q.py = q.y; q.x += vx; q.y += vy + g / 3600; mv += abs(vx) + abs(vy); }
    for (let it = 0; it < 7; it++) {
      for (const [a, b, l] of RL) this.link(a, b, l * s, false);
      for (const [a, b, l] of RM) this.link(a, b, l * s, true);
      this.p.forEach((q, i) => {
        const R = i ? r : HEAD * s, fy = floor(q.x) - R;
        if (q.y > fy) { const vy = q.y - q.py; q.y = fy; q.py = q.y + vy * .22; q.px = lerp(q.px, q.x, .16); }
        if (wall && q.x < wall[0]) { q.x = wall[0]; q.px = q.x + (q.x - q.px) * .3; } if (wall && q.x > wall[1]) { q.x = wall[1]; q.px = q.x + (q.x - q.px) * .3; }
      });
    }
    this.t += 1 / 60; this.still = mv < 3.2 ? this.still + 1 / 60 : 0;
  }
  link(a, b, l, soft) {
    const p = this.p[a], q = this.p[b], dx = q.x - p.x, dy = q.y - p.y, d = hypot(dx, dy) || .01;
    if (soft && d >= l) return;
    const k = (d - l) / d * .5; p.x += dx * k; p.y += dy * k; q.x -= dx * k; q.y -= dy * k;
  }
  joints() { const J = {}; RN.forEach((n, i) => J[n] = [this.p[i].x, this.p[i].y]); J.mid = [(J.hip[0] + J.neck[0]) / 2, (J.hip[1] + J.neck[1]) / 2]; J.sh = [lerp(J.hip[0], J.neck[0], .93), lerp(J.hip[1], J.neck[1], .93)]; return J; }
}

// ---- Drawing -----------------------------------------------------------------------------------
const texCache = new Map();
function wax(color, cover = .72, size = 2, seed = 5) {      // grainy pattern for crayon, chalk and pigment
  const key = color + cover + size + seed; if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'), n = 128; c.width = c.height = n; const x = c.getContext('2d'), r = rng(seed);
  x.fillStyle = color; x.fillRect(0, 0, n, n); x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < n * n / (size * size) * (1 - cover) * 1.6; i++) { x.globalAlpha = .35 + r() * .65; const s = size * (.4 + r() * 1.1); x.fillRect(r() * n, r() * n, s * (1 + r()), s); }
  const p = x.createPattern(c, 'repeat'); texCache.set(key, p); return p;
}
function limb(x, a, b, c, k = .62) {           // a line through a slightly rounded joint
  x.moveTo(a[0], a[1]); x.lineTo(lerp(a[0], b[0], k), lerp(a[1], b[1], k));
  x.quadraticCurveTo(b[0], b[1], lerp(c[0], b[0], k), lerp(c[1], b[1], k)); x.lineTo(c[0], c[1]);
}
const curve = (a, b, c, n = 9) => { const o = []; for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u; o.push([v * v * a[0] + 2 * u * v * b[0] + u * u * c[0], v * v * a[1] + 2 * u * v * b[1] + u * u * c[1]]); } return o; };
function ribbon(x, pts, w) {                    // variable width stroke, w(u) = half width
  const L = [], R = [], n = pts.length - 1;
  pts.forEach((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = hypot(dx, dy) || 1, h = w(i / n, i); L.push([p[0] - dy / d * h, p[1] + dx / d * h]); R.push([p[0] + dy / d * h, p[1] - dx / d * h]); });
  x.beginPath(); L.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); R.reverse().forEach(p => x.lineTo(p[0], p[1])); x.closePath(); x.fill();
}
const elbow = (a, b, c) => { const e = [2 * b[0] - (a[0] + c[0]) / 2, 2 * b[1] - (a[1] + c[1]) / 2]; return curve(a, [lerp(b[0], e[0], .55), lerp(b[1], e[1], .55)], c); };
const glowCache = {};
function glow(color) {
  if (glowCache[color]) return glowCache[color];
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, color); g.addColorStop(.25, color.length === 7 ? color + '88' : color); g.addColorStop(1, color.slice(0, 7) + '00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return glowCache[color] = c;
}
const all = (x, J) => { x.beginPath(); limb(x, J.sh, J.eB, J.hB); limb(x, J.hip, J.kB, J.fB); x.moveTo(J.hip[0], J.hip[1]); x.quadraticCurveTo(2 * J.mid[0] - (J.hip[0] + J.neck[0]) / 2, 2 * J.mid[1] - (J.hip[1] + J.neck[1]) / 2, J.neck[0], J.neck[1]); limb(x, J.hip, J.kF, J.fF); limb(x, J.sh, J.eF, J.hF); };
const jit = (J, amp, seed) => { const r = rng(seed), o = {}; for (const k in J) o[k] = Array.isArray(J[k]) ? [J[k][0] + (r() - .5) * amp, J[k][1] + (r() - .5) * amp] : J[k]; return o; };
const smile = (x, h, R, f) => { x.beginPath(); x.arc(h[0], h[1] + R * .05, R * .58, .25, PI - .25); x.stroke(); x.beginPath(); x.arc(h[0] - R * .32, h[1] - R * .3, R * .1, 0, TAU); x.arc(h[0] + R * .32, h[1] - R * .3, R * .1, 0, TAU); x.fillStyle = f; x.fill(); };

// Every style draws the same skeleton. o = { s: scale, t: time, face, id }
const STYLE = {
  ink(x, J, c, o) { x.strokeStyle = x.fillStyle = c.color; x.lineWidth = 7 * o.s * (c.w || 1); x.lineCap = x.lineJoin = 'round'; all(x, J); x.stroke(); x.beginPath(); x.arc(J.head[0], J.head[1], HEAD * o.s, 0, TAU); x.fill(); },
  outline(x, J, c, o) {
    x.lineCap = x.lineJoin = 'round'; all(x, J); x.lineWidth = 9 * o.s; x.strokeStyle = c.color; x.stroke();
    x.beginPath(); x.arc(J.head[0], J.head[1], (HEAD + .8) * o.s, 0, TAU); x.fillStyle = c.color; x.fill();
    all(x, J); x.lineWidth = 9 * o.s - 4.4; x.strokeStyle = c.fill; x.stroke(); x.beginPath(); x.arc(J.head[0], J.head[1], (HEAD + .8) * o.s - 2.2, 0, TAU); x.fillStyle = c.fill; x.fill();
    x.strokeStyle = c.color; x.lineWidth = 1.2; x.beginPath(); for (const k of ['eF', 'eB', 'kF', 'kB', 'hip']) { x.moveTo(J[k][0] + 2 * o.s, J[k][1]); x.arc(J[k][0], J[k][1], 1.7 * o.s, 0, TAU); }
    x.moveTo(J.head[0] - 5 * o.s, J.head[1]); x.lineTo(J.head[0] + 5 * o.s, J.head[1]); x.moveTo(J.head[0], J.head[1] - 5 * o.s); x.lineTo(J.head[0], J.head[1] + 5 * o.s); x.stroke();
  },
  sign(x, J, c, o) {                            // road sign pictogram: heavy capsules, floating head
    const s = o.s; x.strokeStyle = x.fillStyle = c.color; x.lineCap = x.lineJoin = 'round';
    x.lineWidth = 9.4 * s; x.beginPath(); limb(x, J.sh, J.eB, J.hB); limb(x, J.sh, J.eF, J.hF); x.stroke();
    x.lineWidth = 12 * s; x.beginPath(); limb(x, J.hip, J.kB, J.fB); limb(x, J.hip, J.kF, J.fF); x.stroke();
    x.lineWidth = 17 * s; x.beginPath(); x.moveTo(J.hip[0], J.hip[1]); x.lineTo(lerp(J.hip[0], J.neck[0], .82), lerp(J.hip[1], J.neck[1], .82)); x.stroke();
    const dx = J.head[0] - J.neck[0], dy = J.head[1] - J.neck[1]; x.beginPath(); x.arc(J.head[0] + dx * .42, J.head[1] + dy * .42, HEAD * 1.02 * s, 0, TAU); x.fill();
  },
  pigment(x, J, c, o) {                         // swelling shapes, rough edge
    const s = o.s, q = jit(J, 1.4 * s, (o.id || 1) * 31 + floor(o.t * 5)); x.fillStyle = c.tex ? wax(c.color, c.tex, 2, 3) : c.color;
    const r = rng((o.id || 1) * 17), rough = Array.from({ length: 12 }, () => .82 + r() * .36), w = (a, b, m) => (u, i) => s * (a + (b - a) * u + m * sin(PI * u)) * rough[i % 12];
    ribbon(x, elbow(q.sh, q.eB, q.hB), w(3, 2, 1.2)); ribbon(x, elbow(q.hip, q.kB, q.fB), w(5, 1.8, 2)); ribbon(x, elbow(q.hip, q.kF, q.fF), w(5, 1.8, 2));
    ribbon(x, curve(q.hip, q.mid, q.neck), w(4.4, 6.4, -.6)); ribbon(x, elbow(q.sh, q.eF, q.hF), w(3, 2, 1.2));
    x.beginPath(); x.ellipse(q.head[0], q.head[1], HEAD * .82 * s, HEAD * s, 0, 0, TAU); x.fill();
  },
  brush(x, J, c, o) {                           // sumi ink: loaded at the root, flicked at the tip
    const s = o.s; x.fillStyle = c.color; const w = (a, b) => u => s * (a * (1 - u) ** .7 + b) * (u > .93 ? (1 - u) * 14 : 1) + .3;
    const tip = (a, b, k) => [b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k];
    ribbon(x, elbow(J.sh, J.eB, tip(J.eB, J.hB, .16)), w(2.6, 1.7)); ribbon(x, elbow(J.hip, J.kB, tip(J.kB, J.fB, .12)), w(3.8, 1.9)); ribbon(x, elbow(J.hip, J.kF, tip(J.kF, J.fF, .12)), w(3.8, 1.9));
    ribbon(x, curve(J.hip, J.mid, tip(J.hip, J.neck, .1)), u => s * (3 + 2.4 * sin(PI * u * .8))); ribbon(x, elbow(J.sh, J.eF, tip(J.eF, J.hF, .16)), w(2.8, 1.7));
    x.beginPath(); x.arc(J.head[0], J.head[1], HEAD * .94 * s, 0, TAU); x.fill();
  },
  star(x, J, c, o) {
    const s = o.s; x.lineCap = 'round'; x.strokeStyle = c.color; x.globalAlpha *= .9; x.lineWidth = (c.w || 1) * 2 * s; const line = (...p) => { x.beginPath(); p.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); };
    line(J.sh, J.eB, J.hB); line(J.hip, J.kB, J.fB); line(J.head, J.neck, J.hip); line(J.hip, J.kF, J.fF); line(J.sh, J.eF, J.hF); x.globalAlpha /= .9;
    const g = glow(c.glow || c.color); let i = o.id || 0;
    for (const [k, r] of [['eB', 2.4], ['hB', 3], ['kB', 2.6], ['fB', 2.6], ['hip', 3.6], ['neck', 2.6], ['kF', 2.6], ['fF', 2.8], ['eF', 2.4], ['hF', 3.2], ['head', 5.4]]) {
      const tw = 1 + .22 * sin(o.t * 5 + i++ * 2.1), R = r * s * tw, p = J[k]; x.drawImage(g, p[0] - R * 3.6, p[1] - R * 3.6, R * 7.2, R * 7.2); x.fillStyle = c.core || '#fff'; x.beginPath(); x.arc(p[0], p[1], R * .8, 0, TAU); x.fill();
    }
  },
  crayon(x, J, c, o) {
    const s = o.s, f = floor(o.t * 7); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = wax(c.color, .74, 2);
    for (let i = 0; i < 2; i++) { const q = jit(J, 3.2 * s, (o.id || 1) * 97 + i * 13 + f); x.lineWidth = (3.6 - i) * s; all(x, q); x.stroke(); x.beginPath(); x.ellipse(q.head[0], q.head[1], HEAD * 1.35 * s, HEAD * 1.28 * s, i, 0, TAU); if (!i) { x.fillStyle = c.paper || '#fffdf6'; x.fill(); } x.stroke(); if (!i) { x.lineWidth = 2 * s; smile(x, q.head, HEAD * 1.3 * s, c.color); } }
  },
  scribble(x, J, c, o) {                        // ballpoint doodle gone over a few times
    const s = o.s, f = floor(o.t * 8); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = c.color; x.lineWidth = 1.5 * s + .3;
    for (let i = 0; i < 4; i++) { all(x, jit(J, 5.2 * s, (o.id || 1) * 71 + i * 7 + f * 3)); x.stroke(); }
    const r = rng((o.id || 1) * 5 + f); x.beginPath(); for (let i = 0; i < 34; i++) { const a = i * 1.9 + r(), R = HEAD * s * (.35 + .72 * abs(sin(i * 1.3))); const px = J.head[0] + cos(a) * R, py = J.head[1] + sin(a) * R; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
  },
  chalk(x, J, c, o) {                           // crime scene outline: only the contour
    x.lineCap = x.lineJoin = 'round'; const w = 15 * o.s, q = jit(J, 1.6 * o.s, floor(o.t * 6)); all(x, q); x.lineWidth = w; x.strokeStyle = wax(c.color, .7, 2); x.stroke(); x.beginPath(); x.arc(q.head[0], q.head[1], HEAD * 1.25 * o.s, 0, TAU); x.fillStyle = wax(c.color, .7, 2); x.fill();
    all(x, q); x.lineWidth = w - 6.5 * o.s; x.strokeStyle = c.fill; x.stroke(); x.beginPath(); x.arc(q.head[0], q.head[1], HEAD * 1.25 * o.s - 3.2 * o.s, 0, TAU); x.fillStyle = c.fill; x.fill();
  },
};

window.Rig = { D, TAU, lerp, clamp, rng, EASE, LEG, ARM, TORSO, HEAD, BASE, CLIPS, P, mix, solve, evalClip, clip, Ragdoll, STYLE, wax, limb, curve, ribbon, elbow, glow, jit, near };
})();
