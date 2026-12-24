export default async ({ page, pre }) => {
  const p = await page(); p.on('pageerror', e => console.log('PE', e.message)); const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  p.play = (s, k = 6) => p.evaluate(([s, k]) => { for (let i = 0; i < s * 60 / k; i++) { for (let j = 0; j < k; j++) Main.tick(1 / 60); Main.draw(k / 60); } }, [s, k]);
  await p.evaluate(() => { Main.fresh(0); }); await p.play(.6); await p.evaluate(() => { let n = 0; while (Game.cine && n++ < 6000) { if (n > 60) Game.story.skip(); Main.tick(1 / 60); } });
  for (const k of ['scribble', 'crossing', 'dragon', 'compass', 'mammoth', 'archer', 'dad', 'eight', 'original']) { if (only && !only.includes(k)) continue;
    await p.evaluate(k => { const g = Game, B = World.BOSSES[k]; g.boss = null; g.unseal && g.unseal(); g.foes = []; g.cine = null; g.shot = null; if (k === 'original') g.save.bosses = Object.keys(World.BOSSES).filter(q => q !== 'original'); const m = (B.a[0] + B.a[1]) / 2, me = g.me; me.x = m - 300; me.y = B.y - 6; for (const q of g.players) { q.hp = q.max; q.state = 'free'; } me.vx = me.vy = 0; me.go('free', 'idle'); g.snap = true; }, k);
    for (let i = 0; i < 8; i++) { await p.play(1.1); await p.shot(k + '_a' + i); if (await p.evaluate(() => Game.cine !== 'boss' && Game.boss && Game.boss.live)) break; }
    const st = () => p.evaluate(() => JSON.stringify([Game.boss && Game.boss.k, Game.boss && Game.boss.live, Game.cine, Game.arena && [Game.arena.x0, Game.arena.x1], Math.round(Game.me.x), Math.round(Game.me.y), Math.round(Game.c.z * 100), Math.round(Game.me.hp)])); console.log(k, await st());
    for (let i = 0; i < 5; i++) { await p.play(2.4); await p.shot(k + '_f' + i); } console.log('   ', await st());
  }
  console.log('miss', await p.evaluate(() => [...Snd.miss].join()));
};
