export default async ({ page, pre }) => {
  const p = await page(); await p.evaluate(() => { Main.fresh(0); Game.story.fast = true; }); await p.step(.6); await p.evaluate(() => Game.story.skip()); await p.step(.5); p.on('pageerror', e => console.log('PE', e.message));
  await p.evaluate(() => { const s = Game.save; for (const c of World.CHESTS) if (c.item === 'eraser') s.chests.push(c.id); Game.me.hp = Game.me.max = 9999; });
  for (const k of ['ruler', 'shotgun', 'spear', 'launcher', 'crayon', 'sign', 'katana', 'smg', 'rifle', 'quill']) {
    await p.evaluate(k => { const g = Game, d = World.DOORS.find(d => d.id === k); g.boss = null; g.foes = []; g.cine = null; g.shot = null; g.me.x = d.x - 150; g.me.y = d.y - 4; g.me.ground = false; g.me.vx = 0; g.snap = true; g.me.go('free', 'idle'); g.lull = 0; }, k); await p.step(.7); await p.evaluate(() => { Game.foes = []; }); await p.shot(k + '_0out');
    await p.evaluate(k => { const g = Game; g.add('flags', 'door:' + k); g.through(k); }, k); await p.step(1.6); await p.shot(k + '_1in');
    await p.evaluate(k => { const g = Game, R = World.ROOM[k], B = World.DEMIS['d_' + k]; g.me.x = B.a[0] + 230; g.me.y = g.me.y; g.me.ground = false; g.snap = true; }, k); await p.step(1.6); await p.shot(k + '_2hi'); await p.step(4.6); await p.shot(k + '_3arena');
    console.log(k, await p.evaluate(() => JSON.stringify([Game.boss && Game.boss.k, Game.boss && Game.boss.live, Game.cine, !!Game.arena, Game.me.ar, Math.round(Game.me.x), Math.round(Game.me.y), Math.round(Game.c.z * 100)])));
    for (let i = 0; i < 3; i++) { await p.evaluate(() => { Game.me.hp = 9999; }); await p.step(2.3); await p.shot(k + '_4f' + i); }
  }
  console.log('miss', await p.evaluate(() => [...Snd.miss].join()));
};
