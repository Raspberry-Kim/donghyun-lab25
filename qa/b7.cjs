const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1');
  await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  const adv = ms => pg.evaluate(ms => window.advanceTime(ms), ms); const P = () => pg.evaluate(() => { const g = window.__donghyunret.A.g, p = g.P; return JSON.stringify({ shell: p.shell, aim: p.aim, am1: p.am1, msg: g.msg && g.msg.txt, mode: g.mode }); });
  await adv(300); await pg.click('#run'); await adv(1500);
  await pg.keyboard.press('KeyX'); await adv(300); await pg.keyboard.press('KeyX'); await adv(600); await pg.keyboard.press('KeyX'); await adv(300);
  console.log('start', await P());
  await pg.keyboard.down('ShiftLeft'); await adv(50); console.log('shift down', await P()); await pg.keyboard.up('ShiftLeft'); await adv(50); console.log('shift up', await P());
  await pg.keyboard.down('KeyX'); await adv(3000); await pg.keyboard.up('KeyX'); console.log('fired', await P());
  await pg.keyboard.press('ShiftLeft'); console.log('press no adv', await P()); await adv(17); console.log('press+1tick', await P()); await adv(400); console.log('press+400', await P());
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
