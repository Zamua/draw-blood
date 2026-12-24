// The worlds. Each one is drawn in a different medium, with its own natives, ground and light.
(() => {
'use strict';
const { D, TAU, lerp, clamp, rng, EASE, wax, ribbon, curve, glow, HEAD, STYLE, solve, evalClip } = window.Rig;
const { sin, cos, abs, min, max, hypot, atan2, floor, PI, sign } = Math;
const { HERO, pencil } = window.Fight;

const path = (x, pts, close) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); if (close) x.closePath(); };
const seg = (x, a, b, c, d) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
const circ = (x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, TAU); };
const text = (x, s, px, py, font, col, rot = 0, al = 'left') => { x.save(); x.translate(px, py); x.rotate(rot); x.font = font; x.fillStyle = col; x.textAlign = al; x.fillText(s, 0, 0); x.restore(); };
const sketchy = (x, a, b, c, d, amp, r, n = 2) => { for (let k = 0; k < n; k++) { x.beginPath(); const m = 5; for (let i = 0; i <= m; i++) { const u = i / m; const px = lerp(a, c, u) + (r() - .5) * amp, py = lerp(b, d, u) + (r() - .5) * amp; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); } };
const speck = (x, w, h, n, col, r, a = .08, s = 2) => { x.fillStyle = col; for (let i = 0; i < n; i++) { x.globalAlpha = r() * a; const q = r() * s; x.fillRect(r() * w, r() * h, q, q); } x.globalAlpha = 1; };

const W = {};

// ---------------------------------------------------------------- Loose Leaf: a school notebook
W.notebook = {
  ground: 604, plats: [[770, 1196, 398]], look: { kind: 'ink', color: '#111', trail: '#111' }, foe: { kind: 'scribble', color: '#2540B8', trail: '#2540B8' }, blood: '#D3121B', dust: '#8a8a8a', sketch: true,
  bg(x, sc) {
    const r = rng(4), hud = sc && sc.hud; x.fillStyle = '#FCFBF5'; x.fillRect(-20, -20, 1320, 760); speck(x, 1280, 720, 900, '#7a6a50', r, .14);
    x.strokeStyle = '#A7CDEB'; x.lineWidth = 1.6; for (let y = 76; y < 720; y += 40) seg(x, -20, y, 1300, y);
    x.strokeStyle = '#EE8E93'; x.lineWidth = 2; seg(x, 148, -20, 148, 740); seg(x, 154, -20, 154, 740);
    for (const y of [104, 356, 652]) { circ(x, 62, y, 20); x.fillStyle = '#C9C6BB'; x.fill(); x.save(); x.clip(); circ(x, 65, y + 5, 20); x.fillStyle = '#5B5A55'; x.fill(); x.restore(); }
    x.save(); x.strokeStyle = 'rgba(133,84,38,.26)'; x.lineWidth = 9; const cy = hud ? 206 : 150; circ(x, 1105, cy, 82); x.stroke(); x.lineWidth = 3; circ(x, 1108, cy + 3, 72); x.stroke(); x.fillStyle = 'rgba(133,84,38,.05)'; x.fill(); x.restore();
    // ballpoint doodles
    const pen = '#3A56C6'; x.strokeStyle = pen; x.lineWidth = 1.7; x.lineJoin = x.lineCap = 'round';
    const L = (a, b, c, d) => sketchy(x, a, b, c, d, 2.2, r);
    const tower = (cx, by, w, h) => { L(cx - w / 2, by, cx - w / 2, by - h); L(cx + w / 2, by, cx + w / 2, by - h); const m = 4; for (let i = 0; i < m; i++) { const a = cx - w / 2 - 5 + i * (w + 10) / m, b = a + (w + 10) / m / 1.7; L(a, by - h, a, by - h - 13); L(a, by - h - 13, b, by - h - 13); L(b, by - h - 13, b, by - h); } L(cx - w / 2 - 5, by - h, cx + w / 2 + 5, by - h); L(cx - 5, by - h * .6, cx - 5, by - h * .6 - 20); L(cx + 5, by - h * .6, cx + 5, by - h * .6 - 20); L(cx - 5, by - h * .6 - 20, cx + 5, by - h * .6 - 20); };
    tower(300, 600, 62, 236); tower(500, 600, 62, 204); L(331, 466, 469, 466); L(331, 480, 469, 480); for (let i = 0; i < 6; i++) L(338 + i * 23, 466, 338 + i * 23, 452); x.beginPath(); x.arc(400, 600, 34, PI, 0); x.stroke(); for (let i = 0; i < 5; i++) L(374 + i * 13, 600, 374 + i * 13, 574);
    L(300, 350, 300, 316); L(300, 316, 336, 326); L(336, 326, 300, 338); for (let i = 0; i < 9; i++) { L(281 + r() * 20, 560 - i * 20, 296 + r() * 24, 560 - i * 20); }
    if (!hud) x.beginPath(); for (let a = 0; !hud && a < 30; a += .2) { const R = 2 + a * 1.35; x.lineTo(610 + cos(a) * R, 168 + sin(a) * R * .9); } if (!hud) x.stroke();
    const cube = (a, b, s) => { L(a, b, a + s, b); L(a + s, b, a + s, b + s); L(a + s, b + s, a, b + s); L(a, b + s, a, b); const o = s * .4; L(a, b, a + o, b - o); L(a + s, b, a + s + o, b - o); L(a + s, b + s, a + s + o, b + s - o); L(a + o, b - o, a + s + o, b - o); L(a + s + o, b - o, a + s + o, b + s - o); }; cube(214, hud ? 176 : 140, 44); cube(286, hud ? 208 : 172, 28);
    for (const [a, b, s] of hud ? [[470, 228, 11], [890, 232, 12]] : [[452, 142, 14], [470, 208, 11], [736, 96, 13], [890, 232, 12]]) { x.beginPath(); for (let i = 0; i <= 5; i++) { const q = -PI / 2 + i * TAU * 2 / 5; x.lineTo(a + cos(q) * s, b + sin(q) * s); } x.stroke(); }
    x.strokeStyle = '#444'; x.lineWidth = 2; const g = [712, 236]; for (const i of [1, 2]) { L(g[0] + i * 26, g[1], g[0] + i * 26, g[1] + 78); L(g[0], g[1] + i * 26, g[0] + 78, g[1] + i * 26); } const X = (i, j) => { const a = g[0] + i * 26 + 6, b = g[1] + j * 26 + 6; L(a, b, a + 14, b + 14); L(a + 14, b, a, b + 14); }, O = (i, j) => { circ(x, g[0] + i * 26 + 13, g[1] + j * 26 + 13, 8); x.stroke(); }; X(0, 0); X(1, 1); O(2, 0); O(0, 2);
    if (!hud) { text(x, 'if x sticks fight y sticks,', 214, 66, '30px "Gochi Hand",cursive', '#33363F'); text(x, 'show your work', 214, 105, '30px "Gochi Hand",cursive', '#33363F'); text(x, 'C–', 1216, 84, '64px "Gochi Hand",cursive', '#D3121B', -.1, 'center'); x.strokeStyle = '#D3121B'; x.lineWidth = 3; x.beginPath(); x.ellipse(1212, 64, 44, 36, -.1, 0, TAU * 1.08); x.stroke(); }
    // sticky note
    x.save(); x.translate(1010, 286); x.rotate(.05); x.fillStyle = 'rgba(60,50,20,.16)'; x.fillRect(5, 8, 104, 96); x.fillStyle = '#FFE55C'; x.beginPath(); x.moveTo(0, 0); x.lineTo(104, 0); x.lineTo(104, 80); x.lineTo(84, 98); x.lineTo(0, 98); x.fill(); x.fillStyle = '#E3C638'; x.beginPath(); x.moveTo(104, 80); x.lineTo(84, 98); x.lineTo(86, 78); x.fill(); text(x, 'detention', 12, 38, '21px "Gochi Hand",cursive', '#3a3a3a', -.03); text(x, '3:15', 30, 68, '28px "Gochi Hand",cursive', '#3a3a3a', -.03); x.restore();
    // the pencil you can stand on
    x.fillStyle = 'rgba(60,50,30,.17)'; x.beginPath(); x.moveTo(752, 420); x.lineTo(806, 442); x.lineTo(1204, 442); x.lineTo(1204, 416); x.fill(); const py = 398, h = 32; x.fillStyle = '#F6B81A'; x.fillRect(806, py, 324, h); x.fillStyle = '#FFD35A'; x.fillRect(806, py, 324, 9); x.fillStyle = '#D9930A'; x.fillRect(806, py + 22, 324, 10);
    x.fillStyle = '#EBCB9B'; x.beginPath(); x.moveTo(806, py); x.lineTo(746, py + 16); x.lineTo(806, py + 32); x.quadraticCurveTo(798, py + 27, 806, py + 22); x.quadraticCurveTo(796, py + 16, 806, py + 9); x.quadraticCurveTo(798, py + 5, 806, py); x.fill(); x.fillStyle = '#2A2A2A'; x.beginPath(); x.moveTo(746, py + 16); x.lineTo(764, py + 11); x.lineTo(764, py + 21); x.fill();
    x.fillStyle = '#B9C0C5'; x.fillRect(1130, py - 1, 34, h + 2); x.fillStyle = '#8E979D'; for (const a of [1136, 1144, 1152]) x.fillRect(a, py - 1, 3, h + 2); x.fillStyle = '#EC8086'; x.beginPath(); x.roundRect(1164, py, 34, h, [0, 9, 9, 0]); x.fill(); x.fillStyle = '#F6A5A9'; x.beginPath(); x.roundRect(1164, py, 34, 9, [0, 9, 0, 0]); x.fill(); text(x, 'HB 2', 1080, py + 21, '700 13px "Archivo",sans-serif', '#6B4700');
    // ground line, inked over and over
    x.strokeStyle = '#111'; x.lineWidth = 4; sketchy(x, -20, 607, 1300, 607, 3, r, 3); x.lineWidth = 1.4; x.strokeStyle = '#555'; for (let i = 0; i < 90; i++) { const a = i * 15 + r() * 8 - 20; seg(x, a, 612, a - 12 - r() * 9, 624 + r() * 16); }
  },
};

// ---------------------------------------------------------------- Site Plan: a tower that is still being drawn
W.blueprint = {
  ground: 610, plats: [[600, 1210, 402]], look: { kind: 'ink', color: '#F4F9FF', trail: '#F4F9FF', edge: '#16499B' }, foe: { kind: 'outline', color: '#CFE4FF', fill: '#174A9C', trail: '#CFE4FF' }, blood: '#FF5A4E', spark: '#fff', sparkEdge: '#0E3576', dust: '#BBD5F7', bullet: '#fff', flash: '#FFD84A', shellColor: '#CFE4FF', sketch: true,
  bg(x) {
    const g = x.createRadialGradient(640, 330, 100, 640, 360, 860); g.addColorStop(0, '#1D55AE'); g.addColorStop(1, '#0F3A80'); x.fillStyle = g; x.fillRect(-20, -20, 1320, 760);
    x.strokeStyle = 'rgba(190,218,255,.11)'; x.lineWidth = 1; for (let i = -20; i < 1300; i += 20) seg(x, i, -20, i, 740); for (let i = -20; i < 740; i += 20) seg(x, -20, i, 1300, i); x.strokeStyle = 'rgba(190,218,255,.24)'; for (let i = 0; i < 1300; i += 100) seg(x, i, -20, i, 740); for (let i = 10; i < 740; i += 100) seg(x, -20, i, 1300, i);
    const c = '#D7E8FF'; x.strokeStyle = c; x.lineCap = 'butt';
    const beam = (a, y, b, h = 26) => { x.fillStyle = '#174A9C'; x.fillRect(a, y, b - a, h); x.lineWidth = 2.4; x.strokeRect(a, y, b - a, h); x.lineWidth = 1.2; seg(x, a, y + 5, b, y + 5); seg(x, a, y + h - 5, b, y + h - 5); for (let i = a + 12; i < b - 18; i += 26) { seg(x, i, y + 5, i + 13, y + h - 5); seg(x, i + 13, y + h - 5, i + 26, y + 5); } };
    const col = (cx, y0, y1, w = 20) => { x.fillStyle = '#174A9C'; x.fillRect(cx - w / 2, y0, w, y1 - y0); x.lineWidth = 2.2; x.strokeRect(cx - w / 2, y0, w, y1 - y0); x.lineWidth = 1; for (let y = y0 + 10; y < y1 - 10; y += 34) { circ(x, cx, y, 2.4); x.stroke(); } };
    x.globalAlpha = .38; x.setLineDash([9, 7]); x.lineWidth = 1.6; for (const y of [60, -40]) { x.strokeRect(630, y, 540, 100); } for (const a of [800, 990]) seg(x, a, -20, a, 170); x.setLineDash([]); x.globalAlpha = 1;
    for (const a of [640, 820, 1000, 1170]) { col(a, 186, 402); col(a, 428, 610); } beam(600, 160, 1210); beam(600, 402, 1210); x.lineWidth = 1.2; x.globalAlpha = .6; seg(x, 650, 428, 810, 610); seg(x, 810, 428, 650, 610); seg(x, 1010, 188, 1160, 402); seg(x, 1160, 188, 1010, 402); x.globalAlpha = 1;
    // stairs
    x.lineWidth = 2; x.beginPath(); x.moveTo(1010, 610); for (let i = 0; i < 9; i++) { x.lineTo(1010 + i * 16, 610 - (i + 1) * 20); x.lineTo(1010 + (i + 1) * 16, 610 - (i + 1) * 20); } x.stroke();
    // crane mast and jib
    for (let y = 90; y < 610; y += 40) { x.lineWidth = 1.4; seg(x, 176, y, 212, y + 40); seg(x, 212, y, 176, y + 40); seg(x, 176, y, 212, y); } x.lineWidth = 2.4; seg(x, 176, 50, 176, 610); seg(x, 212, 50, 212, 610); seg(x, 60, 70, 560, 70); seg(x, 60, 94, 560, 94); x.lineWidth = 1.3; for (let i = 60; i < 556; i += 24) { seg(x, i, 94, i + 12, 70); seg(x, i + 12, 70, i + 24, 94); } seg(x, 194, 14, 64, 70); seg(x, 194, 14, 520, 70); x.lineWidth = 2.4; seg(x, 176, 50, 194, 14); seg(x, 212, 50, 194, 14); x.fillStyle = '#174A9C'; x.fillRect(56, 94, 62, 40); x.strokeRect(56, 94, 62, 40); x.fillRect(216, 98, 40, 44); x.strokeRect(216, 98, 40, 44); seg(x, 224, 112, 248, 112);
    // dimensions and call-outs
    const mono = '15px "Share Tech Mono",monospace'; const dim = (a, y, b, s) => { x.lineWidth = 1.2; seg(x, a, y, b, y); for (const [p, q] of [[a, 1], [b, -1]]) { seg(x, p, y - 9, p, y + 9); path(x, [[p, y], [p + q * 11, y - 4], [p + q * 11, y + 4]], 1); x.fillStyle = c; x.fill(); } const w = 13 * s.length; x.fillStyle = '#1B52A9'; x.fillRect((a + b) / 2 - w / 2, y - 9, w, 18); text(x, s, (a + b) / 2, y + 5, mono, c, 0, 'center'); };
    dim(640, 134, 1000, '18.00 m'); dim(228, 646, 640, 'MIND THE GAP'); x.lineWidth = 1.2; circ(x, 1106, 494, 20); x.stroke(); text(x, 'A3', 1106, 499, mono, c, 0, 'center'); seg(x, 1086, 494, 1000, 450);
    x.fillStyle = '#164796'; x.fillRect(1000, 640, 264, 70); x.lineWidth = 2; x.strokeRect(1000, 640, 264, 70); x.lineWidth = 1; seg(x, 1000, 664, 1264, 664); seg(x, 1000, 687, 1264, 687); seg(x, 1150, 664, 1150, 710); text(x, 'SITE PLAN  /  FLOOR 88', 1010, 657, mono, c); text(x, 'SCALE 1:STICK', 1010, 681, mono, c); text(x, 'REV 9', 1160, 681, mono, c); text(x, 'NOT TO CODE', 1010, 704, mono, c); text(x, 'SHT 2', 1160, 704, mono, c);
    // red pencil corrections
    x.strokeStyle = wax('#FF6A5E', .8, 1.6); x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.ellipse(905, 296, 74, 44, -.08, .2, TAU * 1.06); x.stroke(); text(x, 'delete?', 850, 306, '36px "Gochi Hand",cursive', '#FF7F74', -.06); x.strokeStyle = c; x.lineWidth = 3.4; seg(x, -20, 611, 1300, 611); x.lineWidth = 1.2; for (let i = -20; i < 1300; i += 16) seg(x, i, 624, i + 10, 612);
  },
  mid(x, t) {
    const a = sin(t * 1.1) * .16, cx = 420 + sin(t * .3) * 60, L = 226, ex = cx + sin(a) * L, ey = 94 + cos(a) * L; x.strokeStyle = '#D7E8FF'; x.lineWidth = 1.6; x.lineCap = 'round'; x.strokeRect(cx - 12, 92, 24, 12); seg(x, cx, 104, ex, ey); x.save(); x.translate(ex, ey); x.rotate(-a * 1.3); seg(x, 0, 0, -92, 40); seg(x, 0, 0, 92, 40); x.fillStyle = '#174A9C'; x.fillRect(-112, 40, 224, 22); x.lineWidth = 2.4; x.strokeRect(-112, 40, 224, 22); x.lineWidth = 1.1; seg(x, -112, 45, 112, 45); seg(x, -112, 57, 112, 57); for (let i = -104; i < 96; i += 22) { seg(x, i, 45, i + 11, 57); seg(x, i + 11, 57, i + 22, 45); } x.restore();
  },
};

// ---------------------------------------------------------------- Right of Way: road signs that obey themselves
const board = (x, a, b, w, h, col, edge, r = 12) => { x.fillStyle = 'rgba(0,0,0,.2)'; x.beginPath(); x.roundRect(a + 7, b + 8, w, h, r); x.fill(); x.fillStyle = col; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); x.strokeStyle = edge; x.lineWidth = 5; x.beginPath(); x.roundRect(a + 8, b + 8, w - 16, h - 16, r * .6); x.stroke(); };
const pole = (x, a, y0, y1) => { x.fillStyle = '#7E8486'; x.fillRect(a - 6, y0, 12, y1 - y0); x.fillStyle = '#A9AFB1'; x.fillRect(a - 6, y0, 4, y1 - y0); };
const picto = (x, clip, t, px, py, s, col, f = 1) => { const J = solve(evalClip(clip, t)), o = {}; for (const k in J) o[k] = Array.isArray(J[k]) ? [px + f * J[k][0] * s, py - J[k][1] * s] : J[k]; STYLE.sign(x, o, { color: col }, { s, t: 0 }); };
W.signs = {
  ground: 606, plats: [[778, 1184, 372]], look: { kind: 'ink', color: '#0E0E0E', trail: '#0E0E0E' }, foe: { kind: 'sign', color: '#0E0E0E', trail: '#0E0E0E' }, blood: '#D3121B', dust: '#8b6a00', spark: '#fff',
  bg(x) {
    x.fillStyle = '#FFC814'; x.fillRect(-20, -20, 1320, 760); x.fillStyle = '#F7B500'; for (let j = 0; j < 4; j++) for (let i = -1; i < 9; i++) { const a = i * 170 + (j % 2) * 85, b = 20 + j * 140; path(x, [[a, b], [a + 46, b], [a + 96, b + 60], [a + 46, b + 120], [a, b + 120], [a + 50, b + 60]], 1); x.fill(); }
    // winding road up to the horizon
    x.fillStyle = '#2A2A2A'; x.beginPath(); x.moveTo(170, 610); x.bezierCurveTo(560, 520, 300, 430, 520, 392); x.bezierCurveTo(640, 370, 560, 338, 612, 318); x.lineTo(622, 318); x.bezierCurveTo(600, 350, 720, 372, 640, 410); x.bezierCurveTo(500, 460, 860, 520, 720, 610); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 5; x.setLineDash([26, 20]); x.beginPath(); x.moveTo(440, 610); x.bezierCurveTo(680, 520, 420, 440, 580, 400); x.stroke(); x.setLineDash([]);
    // sun: no entry
    pole(x, 1086, 160, 372); x.fillStyle = 'rgba(0,0,0,.2)'; circ(x, 1093, 142, 92); x.fill(); circ(x, 1086, 134, 92); x.fillStyle = '#fff'; x.fill(); circ(x, 1086, 134, 85); x.fillStyle = '#D0121B'; x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(1026, 116, 120, 36, 4); x.fill();
    // diamond: crossing, already empty
    pole(x, 236, 330, 610); x.save(); x.translate(236, 232); x.rotate(PI / 4); board(x, -92, -92, 184, 184, '#FFC814', '#0E0E0E', 16); x.restore(); picto(x, 'walk', .43, 226, 286, 1.05, '#0E0E0E', 1); x.fillStyle = '#0E0E0E'; for (let i = 0; i < 4; i++) x.fillRect(186 + i * 27, 292, 16, 9);
    pole(x, 420, 176, 610); x.save(); x.translate(420, 128); path(x, Array.from({ length: 8 }, (_, i) => [cos(PI / 8 + i * PI / 4) * 74 + 6, sin(PI / 8 + i * PI / 4) * 74 + 7]), 1); x.fillStyle = 'rgba(0,0,0,.2)'; x.fill(); path(x, Array.from({ length: 8 }, (_, i) => [cos(PI / 8 + i * PI / 4) * 74, sin(PI / 8 + i * PI / 4) * 74]), 1); x.fillStyle = '#D0121B'; x.fill(); path(x, Array.from({ length: 8 }, (_, i) => [cos(PI / 8 + i * PI / 4) * 66, sin(PI / 8 + i * PI / 4) * 66]), 1); x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke(); text(x, 'STOP', 0, 15, '900 42px "Overpass",sans-serif', '#fff', 0, 'center'); x.restore();
    pole(x, 64, 432, 610); board(x, 10, 330, 108, 132, '#fff', '#0E0E0E', 10); text(x, 'SPEED', 64, 368, '800 21px "Overpass",sans-serif', '#0E0E0E', 0, 'center'); text(x, 'LIMIT', 64, 390, '800 21px "Overpass",sans-serif', '#0E0E0E', 0, 'center'); text(x, '12', 64, 432, '900 44px "Overpass",sans-serif', '#0E0E0E', 0, 'center'); text(x, 'FPS', 64, 450, '800 15px "Overpass",sans-serif', '#0E0E0E', 0, 'center');
    // overhead gantry: walk along the top of it
    pole(x, 812, 380, 610); pole(x, 1150, 380, 610); board(x, 778, 372, 406, 116, '#006B4F', '#fff', 14); text(x, 'Last Exit', 806, 428, '800 40px "Overpass",sans-serif', '#fff'); text(x, 'Everyone else', 806, 464, '600 26px "Overpass",sans-serif', '#fff'); x.strokeStyle = '#fff'; x.lineWidth = 11; x.lineJoin = 'miter'; seg(x, 1088, 462, 1134, 408); path(x, [[1104, 402], [1140, 401], [1138, 438]]); x.stroke();
    // road
    x.fillStyle = '#1D1D1D'; x.fillRect(-20, 606, 1320, 134); x.fillStyle = '#fff'; x.fillRect(-20, 612, 1320, 5); for (let i = -20; i < 1300; i += 118) { path(x, [[i + 16, 662], [i + 82, 662], [i + 74, 674], [i, 674]], 1); x.fill(); }
  },
  mid(x, t) {                                    // hanging light and walk signal
    const go = signGo(t); x.fillStyle = '#0E0E0E'; x.fillRect(664, -20, 5, 60); x.beginPath(); x.roundRect(638, 36, 58, 142, 12); x.fill(); [['#E0202A', !go && t % 4.6 > 3.0 || t % 4.6 < .1], ['#FFB300', go && t % 4.6 > 2.5], ['#22B14C', go && t % 4.6 <= 2.5]].forEach(([c, on], i) => { circ(x, 667, 62 + i * 45, 17); x.fillStyle = on ? c : '#3a3a3a'; x.fill(); if (on) { x.globalAlpha = .5; x.drawImage(glow(c), 617, 12 + i * 45, 100, 100); x.globalAlpha = 1; } });
  },
};
const signGo = t => t % 4.6 < 3;

// ---------------------------------------------------------------- Wet Ink: a brush painting in the rain
const reed = (x, px, base, h, lean, w, col, r, leaves = true) => { x.fillStyle = col; const n = 6; let a = px, b = base; for (let i = 0; i < n; i++) { const a2 = px + lean * ((i + 1) / n) ** 1.6, b2 = base - h * (i + 1) / n; ribbon(x, [[a, b], [(a + a2) / 2, (b + b2) / 2], [a2, b2 + 5]], u => w * (1 - i / n * .5) * (1 + .22 * abs(u - .5))); if (leaves && i > 1) for (let k = 0; k < 4; k++) { const an = (r() - .5) * 2.4 + (r() < .5 ? .3 : PI - .3), l = 36 + r() * 46; ribbon(x, curve([a2, b2], [a2 + cos(an) * l * .5, b2 + sin(an) * l * .3], [a2 + cos(an) * l, b2 + abs(sin(an)) * l * .5 + 14]), u => 5 * sin(PI * min(1, u * 1.1 + .06)) * (1 - u * .5)); } a = a2; b = b2; } };
W.ink = {
  ground: 604, plats: [], look: { kind: 'brush', color: '#0D0C0C', trail: '#0D0C0C' }, foe: { kind: 'brush', color: '#4B4A4A', trail: '#4B4A4A' }, blood: '#14110F', spark: '#EFE8D8', sparkEdge: '#0D0C0C', dust: '#6e6a64', bullet: '#0D0C0C',
  bg(x) {
    const r = rng(21); x.fillStyle = '#ECE5D6'; x.fillRect(-20, -20, 1320, 760); speck(x, 1280, 720, 2600, '#8a7a5a', r, .16, 3); x.strokeStyle = 'rgba(150,130,95,.16)'; x.lineWidth = 1; for (let i = 0; i < 130; i++) { const a = r() * 1280, b = r() * 720, q = r() * TAU; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + cos(q) * 14, b + sin(q) * 14, a + cos(q + .5) * 30, b + sin(q + .5) * 30); x.stroke(); }
    circ(x, 870, 206, 134); x.fillStyle = '#CB2A1E'; x.fill(); x.globalAlpha = .12; x.fillStyle = '#ECE5D6'; for (let i = 0; i < 26; i++) x.fillRect(736, 84 + r() * 250, 268, 1 + r() * 2); x.globalAlpha = 1;
    const range = (y, amp, a, sd) => { const q = rng(sd), pts = []; let b = y; for (let i = 0; i <= 44; i++) { b += (q() - .5) * amp; b = lerp(b, y - amp * 2.1 * max(0, sin(i / 44 * PI * 2.4 + sd)), .3); pts.push([-20 + i * 30, b]); } const g = x.createLinearGradient(0, y - amp * 2.4, 0, y + 170); g.addColorStop(0, `rgba(30,28,30,${a})`); g.addColorStop(1, 'rgba(30,28,30,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(-20, 740); pts.forEach(p => x.lineTo(...p)); x.lineTo(1300, 740); x.fill(); };
    range(322, 44, .2, 3); range(404, 56, .34, 8); range(486, 40, .5, 15);
    // pagoda in the mist
    x.fillStyle = 'rgba(32,30,31,.72)'; for (let i = 0; i < 4; i++) { const w = 118 - i * 20, y = 424 - i * 44, cx = 366; x.fillRect(cx - w * .3, y, w * .6, 34); x.beginPath(); x.moveTo(cx - w * .72, y + 6); x.quadraticCurveTo(cx - w * .4, y - 4, cx - w * .26, y - 16); x.lineTo(cx + w * .26, y - 16); x.quadraticCurveTo(cx + w * .4, y - 4, cx + w * .72, y + 6); x.quadraticCurveTo(cx, y - 4, cx - w * .72, y + 6); x.fill(); } x.fillRect(364, 246, 4, 34);
    const fog = x.createLinearGradient(0, 430, 0, 600); fog.addColorStop(0, 'rgba(236,229,214,0)'); fog.addColorStop(.6, 'rgba(236,229,214,.86)'); fog.addColorStop(1, 'rgba(236,229,214,.4)'); x.fillStyle = fog; x.fillRect(-20, 430, 1320, 180);
    reed(x, 1130, 620, 660, -60, 11, '#1a1818', r); reed(x, 1216, 640, 700, 30, 15, '#0D0C0C', r); reed(x, 1062, 610, 500, -36, 6, 'rgba(40,38,38,.6)', r); reed(x, 70, 630, 560, 34, 9, 'rgba(26,24,24,.85)', r);
    // one brush stroke of ground
    x.fillStyle = '#0D0C0C'; x.beginPath(); x.moveTo(-20, 602); for (let i = 0; i <= 60; i++) x.lineTo(-20 + i * 22, 603 + sin(i * .7) * 1.6); x.lineTo(1300, 640); for (let i = 60; i >= 0; i--) x.lineTo(-20 + i * 22, 640 + r() * 26); x.fill(); x.fillStyle = '#ECE5D6'; for (let i = 0; i < 70; i++) { x.globalAlpha = .3 + r() * .6; x.fillRect(r() * 1280, 618 + r() * 40, 60 + r() * 220, .8 + r() * 1.8); } x.globalAlpha = 1; x.fillStyle = '#0D0C0C'; for (let i = 0; i < 40; i++) { x.globalAlpha = r() * .5; x.fillRect(r() * 1280, 660 + r() * 24, 40 + r() * 130, 1.4); } x.globalAlpha = 1;
    for (let i = 0; i < 34; i++) { circ(x, 460 + r() * 260, 70 + r() * 140, r() * r() * 7); x.fill(); } text(x, '一筆', 58, 96, '700 62px "Yuji Boku","Noto Serif JP",serif', '#0D0C0C'); x.fillStyle = '#CB2A1E'; x.beginPath(); x.roundRect(64, 116, 46, 46, 5); x.fill(); text(x, '棒', 87, 152, '34px "Yuji Boku","Noto Serif JP",serif', '#ECE5D6', 0, 'center');
  },
  fg(x, t) { x.strokeStyle = 'rgba(20,18,18,.3)'; x.lineWidth = 1.3; x.beginPath(); for (let i = 0; i < 90; i++) { const v = 900 + (i * 37 % 7) * 90, a = (i * 173.3 + t * 90) % 1400 - 60, b = (i * 91.7 + t * v) % 800 - 60; x.moveTo(a, b); x.lineTo(a - 7, b + 46 + i % 5 * 8); } x.stroke(); x.beginPath(); for (let i = 0; i < 14; i++) { const u = (t * 2.2 + i * .37) % 1, a = (i * 211 + floor(t * 2.2 + i * .37) * 137) % 1280; x.moveTo(a + 10 * u, 604 - 5 * u); x.ellipse(a, 604, 12 * u, 3 * u, 0, 0, TAU); } x.stroke(); },
};
W.cave = { ground: 612, plats: [], look: { kind: 'ink', color: '#170B06', trail: '#170B06' }, foe: { kind: 'pigment', color: '#8E2A12', trail: '#8E2A12', tex: 0 }, blood: '#B4391B', spark: '#FFF0CF', sparkEdge: '#4a160a', dust: '#E6B67C', bullet: '#FFF0CF', flash: '#FFE08A', };
W.stars = { ground: 616, plats: [[150, 452, 430], [806, 1130, 392]], grav: 620, look: { kind: 'star', color: '#FFF3D0', glow: '#FFD778' }, foe: { kind: 'star', color: '#8EB8FF', glow: '#5C8CFF' }, blood: null, spark: '#FFF6DA', sparkEdge: '#FFC95C', dust: '#B9C6FF', bullet: '#FFE9A8', flash: '#FFE9A8', shellColor: '#FFE9A8', };
W.fridge = { ground: 606, plats: [], look: { kind: 'ink', color: '#111' }, foe: { kind: 'crayon', color: '#D5338B' }, blood: '#E0302A', dust: '#6aa84f', };
W.parchment = { ground: 640, plats: [], look: { kind: 'ink', color: '#1E100A' }, foe: { kind: 'pigment', color: '#5A2E14' }, blood: '#8E1F12', dust: '#8a6336', spark: '#FFF6DE', sparkEdge: '#3A1D0E', };
const kasa = (x, J, a, rag) => { const dx = J.head[0] - J.neck[0], dy = J.head[1] - J.neck[1], an = atan2(dy, dx) + PI / 2, s = a.s; x.save(); x.translate(J.head[0], J.head[1]); x.rotate(an); x.fillStyle = a.hatCol || '#2c2b2b'; x.beginPath(); x.moveTo(-23 * s, 0); x.quadraticCurveTo(-8 * s, -8 * s, 0, -17 * s); x.quadraticCurveTo(8 * s, -8 * s, 23 * s, 0); x.quadraticCurveTo(0, 5 * s, -23 * s, 0); x.fill(); x.restore(); };

window.Worlds = { W, kasa, board, pole, picto, text, circ, seg, path, signGo, speck, sketchy };
})();
