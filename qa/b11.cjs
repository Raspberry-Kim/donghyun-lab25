const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const D = __dirname + '/shots/'; const errs = [];
  const cx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const pg = await cx.newPage(); pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1&auto=1&stage=2&weapon=2&god=1'); await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  for (let i = 0; i < 40; i++) { await pg.evaluate(() => window.advanceTime(200)); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'game')) break; }
  await pg.evaluate(() => window.advanceTime(20000));
  const id = process.argv[2]; await pg.evaluate(id => { const el = document.getElementById(id); el.scrollIntoView(); }, id); await pg.tap('#' + id); await pg.waitForTimeout(500); await pg.evaluate(() => window.advanceTime(500));
  console.log(await pg.evaluate(() => { const s = document.querySelector('.stage-full'); const r = s => { const e = document.querySelector(s).getBoundingClientRect(); return s + ' ' + [e.left, e.top, e.width, e.height].map(Math.round).join(','); }; return s.className + ' fsEl=' + !!document.fullscreenElement + ' | ' + ['#game', '#dpad', '#b-a', '#b-b', '#b-sel', '#b-pause'].map(r).join(' | '); }));
  await pg.screenshot({ path: D + '55-land-full.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
