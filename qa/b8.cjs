const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const D = __dirname + '/shots/'; const errs = [];
  const open = async (opt, q) => { const cx = await b.newContext(opt); const pg = await cx.newPage(); pg.on('pageerror', e => errs.push('PAGEERR ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
    await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1' + (q || '')); await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 }); await pg.waitForTimeout(500); return pg; };
  const over = pg => pg.evaluate(() => { const w = document.documentElement.clientWidth, bad = []; document.querySelectorAll('body *').forEach(el => { if (el.closest('[hidden]')) return; const r = el.getBoundingClientRect(); if (r.width && (r.right > w + 1 || r.left < -1) && getComputedStyle(el).position !== 'fixed') { let p = el, sc = false; while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { sc = true; break; } p = p.parentElement; } if (!sc) bad.push(el.tagName + '.' + el.className + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); } }); return { sw: document.documentElement.scrollWidth, w, bad: bad.slice(0, 8) }; });
  // 데스크톱: 탭들
  let pg = await open({ viewport: { width: 1280, height: 900 } });
  await pg.screenshot({ path: D + '20-desk-top.png' });
  for (const t of ['protocol', 'rules', 'math', 'about']) { await pg.click(`[data-tab="${t}"]`); await pg.waitForTimeout(300); console.log(t, JSON.stringify(await over(pg))); await pg.screenshot({ path: D + `21-desk-${t}.png`, fullPage: true }); }
  await pg.click('[data-tab="play"]'); await pg.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await pg.waitForTimeout(300); await pg.screenshot({ path: D + '22-desk-dark.png', fullPage: true });
  await pg.context().close();
  // 휴대폰
  pg = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  console.log('mobile play', JSON.stringify(await over(pg)));
  await pg.screenshot({ path: D + '30-mob-top.png', fullPage: true });
  for (const t of ['rules', 'about']) { await pg.click(`[data-tab="${t}"]`); await pg.waitForTimeout(300); console.log('mobile', t, JSON.stringify(await over(pg))); await pg.screenshot({ path: D + `31-mob-${t}.png`, fullPage: true }); }
  await pg.click('[data-tab="play"]'); await pg.evaluate(() => window.advanceTime(200)); await pg.tap('#run'); await pg.evaluate(() => window.advanceTime(1500));
  await pg.evaluate(() => document.querySelector('#board-wrap').scrollIntoView()); await pg.waitForTimeout(200); await pg.screenshot({ path: D + '32-mob-pick.png' });
  await pg.context().close();
  // 휴대폰 가로 + 자동 전투(터치 버튼 보이는지)
  pg = await open({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await pg.evaluate(() => window.advanceTime(200)); await pg.tap('#run'); await pg.evaluate(() => window.advanceTime(1500));
  const cv = await pg.locator('#game').boundingBox(); console.log('land canvas', JSON.stringify(cv));
  // 화면을 눌러 전장 2, 전투장비 2
  await pg.evaluate(() => document.querySelector('#board-wrap').scrollIntoView()); await pg.waitForTimeout(200);
  const bx = await pg.locator('#game').boundingBox(); await pg.touchscreen.tap(bx.x + bx.width * 0.38, bx.y + bx.height * 0.5); await pg.evaluate(() => window.advanceTime(200)); await pg.touchscreen.tap(bx.x + bx.width * 0.38, bx.y + bx.height * 0.5); await pg.evaluate(() => window.advanceTime(400));
  console.log('land after taps', await pg.evaluate(() => { const A = window.__donghyunret.A; return A.scr + ' si=' + A.si + ' wi=' + A.wi + ' mode=' + (A.g && A.g.mode); }));
  await pg.touchscreen.tap(bx.x + bx.width * 0.5, bx.y + bx.height * 0.5); await pg.evaluate(() => window.advanceTime(600)); await pg.touchscreen.tap(bx.x + bx.width * 0.5, bx.y + bx.height * 0.5); await pg.evaluate(() => window.advanceTime(900));
  console.log('land state', await pg.evaluate(() => { const A = window.__donghyunret.A; return A.scr + ' si=' + A.si + ' wi=' + A.wi + ' mode=' + (A.g && A.g.mode); }));
  await pg.screenshot({ path: D + '33-land-game.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
