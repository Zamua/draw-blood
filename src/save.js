// Your progress, kept by hearthsync: written on this device at once, backed up to a small room online, and merged when you play on another one.
(() => {
'use strict';
const HS = window.HS, { Local, Sync, browserEnv, browserStorage, httpRooms, listen, webLock, putRecord, gsetFrom, gsetAdd, gsetMerge, gsetList, regFrom, lww, isObj } = HS;
const { max, floor } = Math, SLOTS = 3, key = i => 'slot/' + (i + 1), SETS = ['pins', 'chests', 'bosses', 'seen', 'flags', 'hats'];
const int = (v, hi = 1e9) => (typeof v === 'number' && isFinite(v) && v >= 0 ? Math.min(hi, floor(v)) : 0), word = v => typeof v === 'string' && /^[0-9a-z][0-9a-z_:.-]{0,40}$/i.test(v);
// the map: one bit for every sheet you have walked over
const GW = 96, GH = 24, X0 = -30, Y0 = -16, B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', LEN = Math.ceil(GW * GH / 6);
const bits = s => { const a = new Uint8Array(LEN); if (typeof s === 'string') for (let i = 0; i < Math.min(LEN, s.length); i++) { const v = B64.indexOf(s[i]); if (v > 0) a[i] = v; } return a; }, str = a => { let s = ''; for (const v of a) s += B64[v]; return s.replace(/A+$/, ''); };
const cellBit = c => { const [x, y] = c.split(',').map(Number), i = (y - Y0) * GW + x - X0; return x >= X0 && x < X0 + GW && y >= Y0 && y < Y0 + GH ? i : -1; };
const packMap = L => { const a = bits(''); for (const c of L) { const i = cellBit(c); if (i >= 0) a[floor(i / 6)] |= 1 << (i % 6); } return str(a); }, openMap = s => { const a = bits(s), L = []; for (let i = 0; i < GW * GH; i++) if (a[floor(i / 6)] & 1 << (i % 6)) L.push((i % GW + X0) + ',' + (floor(i / GW) + Y0)); return L; }, orMap = (p, q) => { const a = bits(p), b = bits(q); return str(a.map((v, i) => v | b[i])); };
const isKit = v => isObj(v) && ['melee', 'gun', 'skill', 'hat'].every(k => v[k] === null || word(v[k])), isBlot = v => v === null || (isObj(v) && ['x', 'y', 'n'].every(k => typeof v[k] === 'number' && isFinite(v[k]))), isNum = v => typeof v === 'number' && isFinite(v) && v >= 0 && v < 1e9;
const none = v => ({ val: v, t: 0 });
const slot = {
  from(raw) {
    if (!isObj(raw) || !word(raw.game)) return null; const r = { v: 1, run: max(1, int(raw.run, 1e6)), game: raw.game, gone: raw.gone ? 1 : 0 }; for (const k of SETS) r[k] = gsetFrom(raw[k]); r.map = str(bits(raw.map)); r.lv = {}; if (isObj(raw.lv)) for (const k of Object.keys(raw.lv).sort()) if (window.Gear.WEAPONS[k]) r.lv[k] = max(1, int(raw.lv[k], 4));
    r.ink = regFrom(raw.ink, isNum) ?? none(0); r.kit = regFrom(raw.kit, isKit) ?? none({ melee: 'fists', gun: 'pistol', skill: null, hat: null }); r.pin = regFrom(raw.pin, word) ?? none('n0'); r.blot = regFrom(raw.blot, isBlot) ?? none(null); for (const k of ['time', 'kills', 'deaths', 'lead', 'tape', 'done']) r[k] = int(raw[k]); return r;
  },
  merge(a, b) {                                                         // the same playthrough on two devices: keep everything either of them found
    const o = a.run - b.run || (a.game < b.game ? -1 : a.game > b.game ? 1 : 0); if (o) return o > 0 ? a : b; const r = { v: 1, run: a.run, game: a.game, gone: max(a.gone, b.gone) }; for (const k of SETS) r[k] = gsetMerge(a[k], b[k]); r.map = orMap(a.map, b.map); r.lv = {}; for (const k of [...new Set([...Object.keys(a.lv), ...Object.keys(b.lv)])].sort()) r.lv[k] = max(a.lv[k] || 1, b.lv[k] || 1); for (const k of ['ink', 'kit', 'pin', 'blot']) r[k] = lww(a[k], b[k]); for (const k of ['time', 'kills', 'deaths', 'lead', 'tape', 'done']) r[k] = max(a[k], b[k]); return r;
  },
  stamp: r => max(r.ink.t, r.kit.t, r.pin.t, r.blot.t, ...SETS.flatMap(k => Object.values(r[k]))), play: r => ({ run: r.run, game: r.game }),
};
const model = { prefix: 'drawblood2.', salt: 'drawblood/two/', qrPrefix: 'DRAW', kind: k => (/^slot\/[1-3]$/.test(k) ? slot : null) };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), reg = (held, val, t) => (held && same(held.val, val) ? held : { val, t });
const toRec = (s, held, t) => { const r = { v: 1, run: s.run, game: s.game, gone: 0 }; for (const k of SETS) r[k] = gsetAdd(held ? held[k] : {}, s[k].filter(word), t); r.map = orMap(held ? held.map : '', packMap(s.map)); r.lv = {}; for (const k of [...new Set([...Object.keys(s.lv), ...Object.keys(held ? held.lv : {})])].sort()) r.lv[k] = max(s.lv[k] || 1, held && held.lv[k] || 1); r.ink = reg(held && held.ink, s.ink, t); r.kit = reg(held && held.kit, { melee: s.melee, gun: s.gun, skill: s.skill, hat: s.hat, tapes: int(s.tapes ?? 2, 9) }, t); r.pin = reg(held && held.pin, s.pin, t); r.blot = reg(held && held.blot, s.blot, t); for (const k of ['time', 'kills', 'deaths', 'lead', 'tape', 'done']) r[k] = max(floor(s[k] || 0), held ? held[k] : 0); return r; };
const toSave = (r, i, into) => { const s = into || window.freshSave(), k = r.kit.val; s.slot = i; s.run = r.run; s.game = r.game; for (const q of SETS) s[q] = [...new Set([...(into ? s[q] : []), ...gsetList(r[q])])]; s.map = [...new Set([...(into ? s.map : []), ...openMap(r.map)])]; if (into) for (const q in r.lv) s.lv[q] = max(s.lv[q] || 0, r.lv[q]); else s.lv = { fists: 1, pistol: 1, ...r.lv }; s.ink = r.ink.val; s.blot = r.blot.val; if (!into) { s.pin = r.pin.val; Object.assign(s, { melee: s.lv[k.melee] ? k.melee : 'fists', gun: s.lv[k.gun] ? k.gun : 'pistol', skill: k.skill, hat: k.hat, tapes: int(k.tapes ?? 2, 9) }); } for (const q of ['time', 'kills', 'deaths', 'lead', 'tape', 'done']) s[q] = into ? max(s[q], r[q]) : r[q]; if (!window.World.PINS.some(p => p.id === s.pin)) s.pin = 'n0'; return s; };

const S = window.Saves = {
  status: { state: 'offline', code: null, items: {}, unsaved: 0 }, live: null, onChange: null, model, slot, toRec, toSave,
  boot(origin = location.origin) {
    let st; try { st = browserStorage(); } catch { st = null; } const local = S.local = new Local(st, model); const online = /^https?:/.test(origin); const rooms = httpRooms(origin, { serverTime: (a, b, c) => local.serverTime(a, b, c) }); const sync = S.sync = new Sync(local, rooms, browserEnv(), webLock('drawblood.sync')); listen(sync, local); sync.on('status', v => { S.status = v; }); sync.on('news', ({ keys }) => S.news(keys)); if (online) sync.start(); else S.offline = true;
  },
  rec(i) { const r = S.local.store.records[key(i)]; return r && !r.gone ? r : null; },
  info(i) { const r = S.rec(i); if (!r) return null; const p = window.World.PINS.find(p => p.id === r.pin.val) || window.World.PINS[0], stamp = slot.stamp(r); return { i, time: r.time, bosses: gsetList(r.bosses), pins: gsetList(r.pins).length, art: window.World.regAt(p.x, p.y - 40).art, kills: r.kills, deaths: r.deaths, done: r.done, stamp, chip: S.status.items[key(i)] || null }; },
  slots() { return Array.from({ length: SLOTS }, (_, i) => S.info(i)); },
  latest() { let b = null; for (const s of S.slots()) if (s && (!b || s.stamp > b.stamp)) b = s; return b; },
  free() { const i = S.slots().findIndex(s => !s); return i; },
  load(i) { const r = S.rec(i); if (!r) return null; return (S.live = toSave(r, i)); },
  // a friend's notebook: both of you keep a copy, and the copies grow together whenever you play together
  adopt(d) { for (let i = 0; i < SLOTS; i++) { const r = S.rec(i); if (r && r.game === d.game) return S.load(i); } const i = S.free(); if (i < 0 || !word(d.game)) return null; const s = S.create(i, d.game); s.fresh = true; return s; },
  create(i, game) {                                                           // a new game in this notebook; whatever was in it is let go on every device
    const s = window.freshSave(), old = S.local.store.records[key(i)]; s.slot = i; s.run = (old ? old.run : 0) + 1; s.game = game || Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[floor(Math.random() * 36)]).join(''); S.local.edit((L, now) => { const t = HS.tick(L.clock, now); return { ...L, clock: t, records: { ...L.records, [key(i)]: toRec(s, null, t) } }; }); S.live = s; return s;
  },
  erase(i) { S.local.edit((L, now) => { const t = HS.tick(L.clock, now), old = L.records[key(i)]; if (!old) return L; const e = slot.from({ run: old.run + 1, game: 'erased', gone: 1 }); return { ...L, clock: t, records: { ...L.records, [key(i)]: e } }; }); S.sync.soon && S.sync.soon(); },
  put(s, now) { if (s.slot === undefined || s.guest) return; let res = 'same'; S.local.edit((L, ts) => { const q = putRecord(model, L, key(s.slot), ts, (held, t) => { const r = toRec(s, held, t); return held && same(r, held) ? held : r; }, { run: s.run, game: s.game }); res = q.result; return q.store; }); if (res === 'moved') S.moved = true; else if (now && S.sync.soon && !S.offline) S.sync.soon(); },
  news(keys) { const s = S.live; if (s && keys.includes(key(s.slot))) { const r = S.rec(s.slot); if (r && r.run === s.run && r.game === s.game) toSave(r, s.slot, s); else S.moved = true; } if (S.onChange) S.onChange(); },
  async link(t) {                                                       // join another device's account; a game of our own that would be covered up moves to an empty notebook first
    const p = await S.sync.peekCode(t); if (!p.same) S.local.edit((L, now) => { const rec = { ...L.records }; let ch = false; for (let i = 0; i < SLOTS; i++) { const a = rec[key(i)], b = p.records[key(i)]; if (!a || a.gone || !b || b.gone || (a.run === b.run && a.game === b.game)) continue; for (let j = 0; j < SLOTS; j++) { const c = rec[key(j)], d = p.records[key(j)]; if (j !== i && (!c || c.gone) && (!d || d.gone)) { rec[key(j)] = { ...a, run: max(a.run, c ? c.run + 1 : 1, d ? d.run + 1 : 1) }; ch = true; break; } } } return ch ? { ...L, clock: HS.tick(L.clock, now), records: rec } : L; }); const r = await S.sync.linkCode(t); S.live = null; return r;
  },
  code() { return S.status.code; }, hold(b) { S.sync.hold(b); }, peek: t => S.sync.peekCode(t), merge: t => S.sync.mergeCode(t),
};
})();
