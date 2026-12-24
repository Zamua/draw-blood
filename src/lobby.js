// Before the game: a page of its own where the two of you find each other. Nothing plays behind it, so nobody misses the opening.
(() => {
'use strict';
const { clamp, lerp } = window.Rig, { circ, seg, path, text } = window.Worlds, { HAND, V, ART } = window.Art, UI = window.UI, S = window.Saves, HUD = window.HUD;
const { sin, min, max, floor, round, abs } = Math, RED = '#E3262E', BLUE = '#1E7BE0', INK = '#111', GREY = '#77736a', GREEN = '#2f7d3a', MONO = n => n + 'px "Share Tech Mono",monospace', ROOM = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const fit = (x, s, a, b, w, size, col, al = 'center') => { x.font = HAND(size); text(x, s, a, b, HAND(min(size, size * w / x.measureText(s).width)), col, 0, al); };
const nameOf = a => (ART[a] && ART[a].title && ART[a].title[0]) || '', mins = s => { const m = floor(s / 60); return m < 1 ? 'just started' : m < 60 ? m + ' min' : floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };

Object.assign(UI, {
  // the notebook the host has under his hand
  pick() { const L = S.slots(); if (this.book === undefined || this.book === null) { const l = S.latest(), f = S.free(); this.book = l ? l.i : max(0, f); } const s = L[this.book]; return { i: this.book, s, info: s ? { art: s.art, time: s.time } : { fresh: 1 } }; },
  lobby(x, g, w, h, dt) {
    const N = window.Net, I = V.in, t = this.t, tall = h > w, on = N.on || N.watch, gate = !on && this.gate, host = N.host, has = N.peers() > 0; if (on && host) { const k = JSON.stringify(N.info), i = this.pick().info; if (JSON.stringify(i) !== k) { N.info = i; if (has) N.tell(); } }
    // the page
    x.fillStyle = '#FCFBF5'; x.fillRect(0, 0, w, h); x.strokeStyle = '#A7CDEB'; x.lineWidth = 1.8; for (let y = 96; y < h; y += 44) seg(x, 0, y, w, y); x.strokeStyle = '#F2A4A8'; x.lineWidth = 2; seg(x, I.L + 56, 0, I.L + 56, h);
    text(x, 'Play together', I.L + 84, I.T + 74, HAND(62), INK); this.x(x, I.R - 44, I.T + 48);
    // the two of you
    const W = I.R - I.L, H = I.B - I.T, cx = tall ? (I.L + I.R) / 2 : I.L + W * .25, up = on || gate ? 0 : this.lift(tall ? I.T + H * .4 + 74 + 226 : I.T + 112 + 190), base = tall ? I.T + H * .4 - up : I.T + H * .74, z = tall ? min(2.5, H * .24 / 132) : min(3, W * .4 / 250, H * .46 / 132), gap = 62 * z, mine = gate || on && !host ? 1 : 0, L = [0, 1].map(k => ({ k, col: k ? BLUE : RED, me: k === mine, here: k === mine || has || !!gate }));
    const seen = !up || !tall || base - 150 * z > I.T + 84; if (seen) { x.strokeStyle = INK; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - 125 * z * .9, base + 4); x.quadraticCurveTo(cx, base - 2, cx + 125 * z * .9, base + 5); x.stroke(); } if (has !== this.had) { if (has) { this.met = t; window.sfx('join'); window.sfx('clap', undefined, { v: .4 }); } this.had = has; } const m = has ? t - (this.met ?? -9) : 9;
    if (seen) for (const p of L) { const f = p.k ? -1 : 1, X = cx - f * gap * (has && m < 9 ? lerp(1, .74, clamp(m * 2)) : 1), clip = !p.here ? 'idle' : has ? (m < 1.6 ? 'cheer' : 'idle') : gate ? (p.k ? 'look' : 'wave') : on ? (sin(t * .7) > .2 ? 'wave' : 'look') : 'wave'; x.save(); if (!p.here) x.globalAlpha = .2 + .07 * sin(t * 3); window.mini(x, X, base, clip, t + p.k * .4, f, p.col, z); x.restore(); if (!p.here) text(x, '?', X, base - 146 * z, HAND(min(90, 40 * z)), '#8b8878', 0, 'center'); text(x, p.me ? 'you' : p.here ? 'your friend' : '', X, base + 44, HAND(34), p.here ? p.col : GREY, 0, 'center'); }
    // what to do next
    const bw = tall ? min(W - 90, 700) : min(W * .47, 660), a = tall ? (I.L + I.R - bw) / 2 : I.R - bw - 34, mid = a + bw / 2, top = tall ? base + 74 : I.T + 112 - up, room = I.B - 22 - top - up; x.save(); this[on ? (host ? 'lobHost' : 'lobGuest') : gate ? 'lobGate' : 'lobStart'](x, a, top, bw, room, mid, { N, has, t, tall }); x.restore();
  },
  // nothing yet: type a code, paste a link, or invite somebody. The box is on top, where a phone's keyboard does not cover it
  lobStart(x, a, b, w, room, cx, { t, tall }) {
    const k = min(tall ? 1.28 : 1.1, room / 470), v = this.el ? this.el.value.trim() : '', off = S.offline; fit(x, 'Got a code or a link?', cx, b + 30 * k, w, 36, '#444'); const pw = min(190, w * .32); this.field(a, b + 48 * k, w - pw - 16, 84 * k, 'code or link', 1); this.btn(x, 'paste', a + w - pw, b + 48 * k, pw, 84 * k, this.trying ? '…' : v ? 'Join' : 'Paste', () => v ? this.typed(1) : this.paste(), { col: BLUE, tap: 1, off: this.trying, size: 40 * k });
    if (this.err) fit(x, this.err, cx, b + 172 * k, w, 33, RED); else fit(x, off ? 'You need to be online for this' : 'Type the code, or copy the link and tap Paste', cx, b + 170 * k, w, 27, off ? RED : GREY); this.or(x, a, w, cx, b + 222 * k);
    this.btn(x, 'make', a, b + 254 * k, w, 92 * k, this.busy ? '…' : 'Invite a friend', () => this.makeLink(), { col: RED, first: 1, off: this.busy || off, size: 46 * k }); fit(x, 'You get a code and a link to send', cx, b + 382 * k, w, 27, GREY);
  },
  or(x, a, w, cx, y) { x.strokeStyle = '#C9C2B2'; x.lineWidth = 3; seg(x, a + 20, y, cx - 46, y); seg(x, cx + 46, y, a + w - 20, y); text(x, 'or', cx, y + 10, HAND(32), GREY, 0, 'center'); },
  // a phone opened a friend's link in its browser. Nobody has joined yet: the app may be the better place, and it only needs the code
  lobGate(x, a, b, w, room, cx, { tall }) {
    const k = min(tall ? 1.28 : 1.1, room / 470), r = this.gate; this.unfield(); fit(x, 'Your friend wants to play!', cx, b + 40 * k, w, 46 * k, INK); this.btn(x, 'here', a, b + 64 * k, w, 88 * k, 'Play here', () => this.bring(r), { col: RED, first: 1, size: 46 * k }); this.or(x, a, w, cx, b + 194 * k);
    const z = min(29 * k, w * .066); fit(x, 'Have the app? Open it, tap Play together', cx, b + 246 * k, w, z, '#444'); fit(x, 'and type this code:', cx, b + 281 * k, w, z, '#444'); this.codeBox(x, a, b + 300 * k, w, 112 * k, r); if (window.Codes.fails) this.btn(x, 'toapp', cx - 140, b + 424 * k, 280, 46 * k, 'Copy link', () => window.Main.copy(window.Net.link(r)).then(() => this.say('Copied. Paste it in the app, in Play together.'), () => this.say('Copy it from the address bar', 1)), { tap: 1, size: 30 * k });
  },
  // the four letters, big enough to read out across a room
  codeBox(x, a, b, w, h, room) {
    const C = window.Codes, c = C.of(room), t = this.t; x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 3.5; x.beginPath(); x.roundRect(a, b, w, h, 14); x.fill(); x.stroke(); const n = min(h * .8, w * .22), step = n * .78, cx = a + w / 2, cy = b + h / 2;
    if (!c && C.fails) { const q = room ? window.Net.link(room).replace(/^https?:\/\//, '') : '…'; x.font = MONO(22); text(x, q, cx, cy + 7, MONO(min(24, 22 * (w - 40) / x.measureText(q).width)), INK, 0, 'center'); return; }
    const pop = clamp((performance.now() - C.born) / 260); for (let i = 0; i < 4; i++) { const X = cx + (i - 1.5) * step; if (c) { x.save(); x.translate(X, cy); x.scale(1 + .25 * (1 - pop), 1 + .25 * (1 - pop)); text(x, c[i], 0, n * .33, MONO(n), RED, 0, 'center'); x.restore(); } else { x.globalAlpha = .3 + .3 * sin(t * 5 - i * .8); x.fillStyle = '#8b8878'; circ(x, X, cy, n * .11); x.fill(); x.globalAlpha = 1; } }
  },
  // your invitation is out there
  lobHost(x, a, b, w, room, cx, { N, has, t, tall }) {
    const k = min(tall ? 1.28 : 1.1, room / 588), L = N.link(), P = this.pick(), slots = S.slots(); this.unfield(); this.codeBox(x, a, b, w, 104 * k, N.room); fit(x, window.Codes.fails ? 'Send this link to your friend' : 'Your friend types this in Play together', cx, b + 134 * k, w, 28 * k, '#555'); const can = navigator.share && window.INPUT.touch, hw = can ? (w - 14) / 2 : w;
    if (can) this.btn(x, 'send', a, b + 148 * k, hw, 60 * k, 'Send link', () => window.Main.share(L).then(r => r !== 'shared' && this.say('Link copied')).catch(() => this.say('Send the code instead', 1)), { tap: 1, col: has ? null : RED, first: !has, size: 34 * k }); this.btn(x, 'copy', a + w - hw, b + 148 * k, hw, 60 * k, 'Copy link', () => window.Main.copy(L).then(() => this.say('Link copied'), () => this.say('Send the code instead', 1)), { tap: 1, col: has || can ? null : RED, first: !has && !can, size: 34 * k });
    text(x, has ? 'Your friend is here' : N.state === 'open' ? 'Waiting for your friend' + '.'.repeat(floor(t * 1.6) % 4) : 'Connecting', a, b + 250 * k, HAND(34 * k), has ? GREEN : GREY); text(x, 'Which notebook?', a, b + 298 * k, HAND(34 * k), INK); const cw = (w - 28) / 3, ch = 122 * k;
    slots.forEach((s, i) => this.btn(x, 'bk' + i, a + i * (cw + 14), b + 312 * k, cw, ch, x => { const l = -cw / 2, u = -ch / 2, sel = P.i === i; x.beginPath(); x.roundRect(l, u, cw, ch, 10); x.fillStyle = s ? ['#C4161C', '#1E4FB0', '#2f7d3a'][i] : '#EFEBDF'; x.fill(); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(l, u + 6, 15, ch - 12); x.lineWidth = sel ? 7 : 3; x.strokeStyle = sel ? '#F6B81A' : INK; x.beginPath(); x.roundRect(l, u, cw, ch, 10); x.stroke(); if (sel) { x.lineWidth = 2.5; x.strokeStyle = INK; x.beginPath(); x.roundRect(l - 4.5, u - 4.5, cw + 9, ch + 9, 13); x.stroke(); } if (s) { x.fillStyle = '#FFFDF5'; x.fillRect(l + 27, u + 16 * k, cw - 40, ch - 32 * k); fit(x, nameOf(s.art), 6, -4 * k, cw - 56, 29 * k, INK); fit(x, mins(s.time), 6, 28 * k, cw - 56, 25 * k, '#666'); } else { fit(x, 'New game', 7, 9 * k, cw - 34, 32 * k, '#6d675a'); } }, () => { this.book = i; }, { bare: 1, quiet: 1 }));
    this.btn(x, 'start', a, b + 454 * k, w, 80 * k, has ? 'Start' : 'Start without them', () => { window.Main.go(P.i); this.book = null; }, { col: has ? RED : null, first: has, size: (has ? 48 : 38) * k }); fit(x, !has ? 'They can still join later. The code is in the pause menu.' : P.s ? 'You carry on where this one stopped' : 'You both see the beginning', cx, b + 566 * k, w, 27 * k, GREY);
  },
  // you are the friend
  lobGuest(x, a, b, w, room, cx, { N, has, t, tall }) {
    const k = min(tall ? 1.28 : 1.1, room / 470), full = N.state === 'full', i = N.info; if (this.jroom !== N.room) { this.jroom = N.room; this.jt = t; } const late = t - this.jt > 7; this.unfield();
    const big = full ? 'Two are already playing' : has ? 'You are in!' : late ? 'Waiting for Red' : 'Joining' + '.'.repeat(1 + floor(t * 2) % 3), small = full ? 'Ask your friend for a new code' : has ? (i ? i.fresh ? 'It is a new game. Red starts it.' : 'Red picks the notebook and starts' : 'One moment') : late ? 'Your friend needs to have the game open' : ''; fit(x, big, cx, b + 60 * k, w, 58 * k, full ? RED : has ? GREEN : INK); fit(x, small, cx, b + 112 * k, w, 33 * k, '#555'); if (has && i && !i.fresh) { x.fillStyle = '#C4161C'; x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.roundRect(cx - 130, b + 138 * k, 260, 112 * k, 10); x.fill(); x.stroke(); x.fillStyle = '#FFFDF5'; x.fillRect(cx - 104, b + 152 * k, 218, 84 * k); fit(x, nameOf(i.art), cx + 5, b + 192 * k, 200, 32 * k, INK); fit(x, mins(i.time), cx + 5, b + 224 * k, 200, 26 * k, '#666'); }
    this.btn(x, 'out', cx - 140, b + 272 * k, 280, 66 * k, 'Leave', () => this.back(), { size: 36 * k });
  },
  async makeLink() { if (this.busy) return; this.busy = true; this.unfield(); this.err = null; try { await window.Main.host(); } catch { this.say('That did not work. Try again.', 1); window.Net.lobby = false; } this.busy = false; },
  // four letters, a link, or a whole message with a link somewhere in it. "http" is only a code when you say so
  typed(sure) { const v = this.el ? this.el.value.trim() : '', m = ROOM.exec(v); if (!sure) this.err = null; if (m) this.bring(m[0].toLowerCase()); else if (window.Codes.is(v) && (sure || v.toLowerCase() !== 'http')) this.enter(v); else if (sure && v) this.err = 'That is not a code or a game link'; },
  async enter(v) { if (this.trying) return; this.trying = true; this.err = null; try { const r = await window.Codes.join(v); if (this.mode === 'lobby' && !window.Net.on) this.bring(r); } catch (e) { this.err = e.say; window.sfx('nope'); } this.trying = false; },
  async paste() { let v = ''; this.err = null; try { v = (await navigator.clipboard.readText() || '').trim(); } catch { if (this.el) this.el.focus(); this.say('Hold the box, then Paste'); return; } const m = ROOM.exec(v); if (m) this.bring(m[0].toLowerCase()); else if (window.Codes.is(v)) this.enter(v); else this.err = v ? 'That is not a code or a game link' : 'Nothing copied yet'; },
  bring(room) { this.unfield(); window.sfx('find'); this.jroom = this.err = null; window.Main.join(room); },
  // how far the page has to move up so that the phone's keyboard does not cover the box
  lift(bottom) { const v = window.visualViewport, e = this.el; if (!v || !e || document.activeElement !== e || !window.INPUT.touch) return 0; const c = window.INPUT.el.getBoundingClientRect(); return max(0, bottom + 14 - (v.offsetTop + v.height - c.top) * V.w / c.width); },
});
})();
