// Four letters a friend can type into the game: a phone opens a link in its browser and never in the app. A code is good for a quarter of an hour, so as long as one is on the screen it is kept fresh.
(() => {
'use strict';
const call = async (path, body, method = 'POST') => { const r = await fetch('/api/rooms/' + path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw Object.assign(new Error('room ' + r.status), { status: r.status }); return r; };
const SAYS = { 400: 'Code incorrect or expired', 404: 'Code incorrect or expired', 429: 'Too many tries. Wait a minute.' };

window.Codes = {
  room: null, code: null, until: 0, next: 0, asking: null, fails: 0, born: 0,
  // what to show for this room right now; null while there is nothing yet. Ask on every frame it is on the screen
  of(room) {
    if (!room) return null; const t = Date.now(); if (room !== this.room) Object.assign(this, { room, code: null, until: 0, next: 0, asking: null, fails: 0 }); if (this.code && t > this.until) this.code = null; if (!this.code && !this.asking && t >= this.next) this.ask(room); return this.code;
  },
  // the friend needs the whole room: the two of you talk directly, and either can come back after the line drops
  async ask(room) {
    const me = this.asking = {}, get = () => call('invites', { roomId: room, access: 'room' }); let left = 0, code = null, err = null;
    try { const r = await get().catch(async e => { if (e.status !== 409) throw e; await call('invites', { roomId: room }, 'DELETE'); return get(); }), d = await r.json(); code = d.code; left = Math.min(Date.parse(d.expiresAt) - (Date.parse(r.headers.get('date')) || Date.now()), 9e5); } catch (e) { err = e; }            // the server's own clock: a phone's can be wrong
    if (this.asking !== me) return; this.asking = null; const t = Date.now(); if (code && left > 1500) Object.assign(this, { code, until: t + left, fails: 0, born: performance.now() }); else { if (err) this.fails++; this.next = t + (err ? err.status === 429 ? 6e4 : Math.min(6e4, 1500 * 2 ** this.fails) : 2000); }
  },
  is: v => /^[a-z]{4}$/i.test(v),
  // the room behind a code, or an error that says what to tell people
  async join(code) { try { const d = await (await call('join', { code: code.trim() })).json(); if (!d.roomId) throw new Error('no room'); return d.roomId; } catch (e) { throw Object.assign(e, { say: SAYS[e.status] || (e instanceof TypeError ? 'No connection. Try again.' : 'That did not work. Try again.') }); } },
};
})();
