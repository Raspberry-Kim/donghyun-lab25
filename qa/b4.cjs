// node qa/b4.cjs <stage 1-5> <weapon 1-4> [ticks per shot=1500] [shots=4] [god=1]
const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const [s, w, per = 1500, n = 4, god = 1] = process.argv.slice(2).map(Number);
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n'))); pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await pg.goto('file://' + __dirname + `/../dist/index.html?debug=1&auto=1&stage=${s}&weapon=${w}` + (god ? '&god=1' : ''));
  await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  for (let i = 0; i < 40; i++) { await pg.evaluate(() => window.advanceTime(200)); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'game')) break; }
  for (let i = 1; i <= n; i++) {
    const t0 = Date.now(); const r = await pg.evaluate(ms => { const a = performance.now(); for (let k = 0; k < ms / 50; k++) window.advanceTime(50); const b = performance.now(); const A = window.__donghyunret.A; return { ms: b - a, st: A.st }; }, per * 1000 / 60);
    await pg.locator('#game').screenshot({ path: __dirname + `/shots/s${s}w${w}-${i}.png` });
    const j = JSON.parse(await pg.evaluate(() => window.render_game_to_text())); const g = j.game || {};
    console.log(`#${i} mode=${g.mode} t=${g.t} left=${g.stats && g.stats.left} kills=${g.stats && g.stats.kills} ally=${g.stats && g.stats.ally} keep=${g.stats && g.stats.keep} onField=${g.onField} soldiers=${g.soldiers} ents=${g.ents} fx=${g.fx} perTick=${(r.ms / per).toFixed(2)}ms`);
    if (g.mode !== 'play') { await pg.evaluate(() => window.advanceTime(4500)); await pg.locator('#game').screenshot({ path: __dirname + `/shots/s${s}w${w}-end.png` }); break; }
  }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
