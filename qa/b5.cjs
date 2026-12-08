const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1&auto=1&stage=4&weapon=4&god=1');
  await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  for (let i = 0; i < 40; i++) { await pg.evaluate(() => window.advanceTime(200)); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'game')) break; }
  console.log(await pg.evaluate(() => Object.keys(window.__donghyunret.A).join(',')));
  await pg.evaluate(() => { const A = window.__donghyunret.A, g = A.g || A.game; g.P.x = 1010; g.P.y = 285; g.cam.x = 810; g.cam.y = 170; window.advanceTime(50); });
  await pg.locator('#game').screenshot({ path: __dirname + '/shots/camp.png' });
  await pg.evaluate(() => { const A = window.__donghyunret.A, g = A.g || A.game; g.P.x = 340; g.P.y = 250; window.advanceTime(1500); g.P.x = 340; g.P.y = 250; window.advanceTime(30); });
  await pg.locator('#game').screenshot({ path: __dirname + '/shots/fort.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
