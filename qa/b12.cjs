const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const D = __dirname + '/shots/'; const errs = [];
  const pg = await b.newPage({ viewport: { width: 1280, height: 900 } }); pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1'); await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  await pg.evaluate(() => window.advanceTime(2500)); await pg.screenshot({ path: D + '60-ready.png' });
  await pg.click('#run'); await pg.evaluate(() => window.advanceTime(1500)); await pg.locator('#game').screenshot({ path: D + '61-pickS.png' });
  await pg.keyboard.press('ArrowRight'); await pg.evaluate(() => window.advanceTime(200)); await pg.keyboard.press('KeyX'); await pg.evaluate(() => window.advanceTime(1200)); await pg.locator('#game').screenshot({ path: D + '62-pickW.png' });
  await pg.keyboard.press('KeyX'); await pg.evaluate(() => window.advanceTime(1500)); await pg.locator('#game').screenshot({ path: D + '63-brief.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
