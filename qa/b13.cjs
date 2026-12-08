const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const D = __dirname + '/shots/';
  const cx = await b.newContext({ viewport: { width: 1280, height: 900 } }); await cx.addInitScript(() => { try { localStorage.setItem('donghyunret:done', '[false,true,true,true]'); } catch (e) { } }); const pg = await cx.newPage();
  await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1&auto=1&stage=1&weapon=1'); await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  for (let i = 0; i < 40; i++) { await pg.evaluate(() => window.advanceTime(200)); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'game')) break; }
  for (let i = 0; i < 30; i++) { await pg.evaluate(() => window.advanceTime(10000)); if (await pg.evaluate(() => window.__donghyunret.A.g.mode !== 'play')) break; }
  await pg.evaluate(() => window.advanceTime(3200)); await pg.waitForTimeout(1500); await pg.locator('.board-stage').screenshot({ path: D + '43-fete.png' });
  console.log(await pg.evaluate(() => JSON.stringify(window.__donghyunret.A.g.stats())), '|', await pg.evaluate(() => document.querySelector('#stats, .stat-grid, #side-stats') ? '' : ''));
  await b.close();
})();
