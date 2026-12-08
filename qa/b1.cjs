const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n'))); pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1');
  await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 }).catch(e => errs.push('READY TIMEOUT'));
  await pg.waitForTimeout(1500);
  await pg.screenshot({ path: __dirname + '/shots/01-ready.png' });
  console.log(await pg.evaluate(() => window.render_game_to_text()).catch(e => 'ERR ' + e.message));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
