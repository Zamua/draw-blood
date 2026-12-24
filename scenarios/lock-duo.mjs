const W = ms => new Promise(r => setTimeout(r, ms));
const skip = p => p.evaluate(() => { let n = 0; while (Game.cine && n++ < 6000) { if (n > 60) Game.story.skip(); Main.tick(1 / 60); } });
export default async ({ page }) => {
  const a = await page({ name: 'A' }); await a.step(.3); await a.evaluate(() => Main.fresh(0)); await skip(a); await a.step(1); await a.evaluate(() => Main.host()); await W(200); const link = await a.evaluate(() => Net.link()); const b = await page({ name: 'B', hash: link.slice(link.indexOf('#')) });
  const both = async s => { for (let t = 0; t < s; t += .05) { await Promise.all([a.step(.05), b.step(.05)]); await W(6); } }; await both(1.5); await a.evaluate(() => UI.mode && UI.close()); await b.evaluate(() => UI.mode && UI.close()); await skip(b); await both(.5);
  const S = p => p.evaluate(() => { const o = Game.players.find(p => p !== Game.me); return [Game.me.state, '| other', o ? o.state : '-', o ? +(o.help || 0).toFixed(2) : '', o ? Math.round(Math.hypot(o.x - Game.me.x, o.y - Game.me.y)) : ''].join(' '); });
  const run = async (name, d, h, dx, wait, mid, end = 4) => {
    for (const q of [a, b]) await q.evaluate(() => { const g = Game, m = g.me; g.foes = []; g.dirT = 1e9; if (m.state !== 'free') { m.go('free', 'idle'); m.lend = null; } m.hp = m.max; m.vx = 0; }); await both(.4); const [x, y] = await d.evaluate(() => [Game.me.x, Game.me.y]); await h.evaluate(([x, y]) => { Game.me.x = x; Game.me.y = y - 5; }, [x + dx, y]); await both(.6);
    await d.evaluate(() => { Game.me.inv = 0; Game.me.hp = 1; Game.me.hurt(50, 1, { pow: .5 }); }); await both(wait); if (wait > .5) { const q = await d.evaluate(() => [Game.me.x, Game.me.y]); await h.evaluate(([x, y]) => { Game.me.x = x; Game.me.y = y - 5; }, [q[0] + dx, q[1]]); await both(.3); }
    await h.evaluate(() => INPUT.press('use')); const L = []; for (let t = 0; t < 3; t += .1) { await both(.1); if (mid && Math.abs(t - .7) < .05) await mid(d, h); const s = (await S(h)).split(' |')[0]; if (L[L.length - 1] !== s) L.push(s); } await h.evaluate(() => INPUT.lift('use')); await d.evaluate(() => INPUT.reset()); await both(end); const e = await S(h), f = await S(d); console.log((/^(free|atk|emote)/.test(e) ? 'ok    ' : 'STUCK ') + name + ' :: ' + L.join(' > ') + ' :: helper ' + e + ' :: friend ' + f); };
  for (const [n, d, h] of [['host helps', b, a], ['guest helps', a, b]]) {
    await run(n + ', stands still', d, h, 50, 1.2); await run(n + ', held while falling', d, h, -40, 0);
    await run(n + ', friend crawls off', d, h, 80, 1.2, d => d.evaluate(() => INPUT.press('l')));
  }
  await run('host helps, friend\'s line drops', b, a, 50, 1.2, () => a.evaluate(() => Net.drop()));
  console.log('back together', await (async () => { await both(4); return S(a); })());
  await run('guest helps, friend\'s line drops', a, b, 50, 1.2, () => b.evaluate(() => Net.drop()));
};
