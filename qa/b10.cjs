// 휴대폰: 규칙 탭 표 · 가로에서 카드 두 번 누르기 · 화면 버튼으로 전투
const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const D = __dirname + '/shots/'; const errs = [];
  const open = async (opt, q) => { const cx = await b.newContext(opt); const pg = await cx.newPage(); pg.on('pageerror', e => errs.push('PAGEERR ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
    await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1' + (q || '')); await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 }); await pg.waitForTimeout(400); return pg; };
  const st = pg => pg.evaluate(() => { const A = window.__donghyunret.A, g = A.g; return JSON.stringify({ scr: A.scr, sel: A.sel, si: A.si, wi: A.wi, mode: g && g.mode, t: g && g.t, kills: g && g.kills, px: g && g.P && Math.round(g.P.x), py: g && g.P && Math.round(g.P.y), am: g && g.P && [g.P.am1, g.P.am2, g.P.am3].join('/'), nproj: g && g.shots && g.shots.length }); });
  let pg = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await pg.click('[data-tab="rules"]'); await pg.waitForTimeout(300);
  console.log('rules height', await pg.evaluate(() => document.documentElement.scrollHeight), 'pageOverflowX', await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
  for (const id of ['stage-table', 'weapon-table']) { await pg.locator('#' + id).scrollIntoViewIfNeeded(); await pg.evaluate(i => window.scrollBy(0, document.getElementById(i).getBoundingClientRect().top - 60), id); await pg.waitForTimeout(150); await pg.screenshot({ path: D + `50-mob-${id}.png` }); }
  await pg.context().close();
  // 가로
  pg = await open({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await pg.evaluate(() => window.advanceTime(200)); await pg.tap('#run'); await pg.evaluate(() => window.advanceTime(1500));
  await pg.evaluate(() => document.querySelector('#board-wrap').scrollIntoView()); await pg.waitForTimeout(200);
  const tapRect = async i => { const p = await pg.evaluate(i => { const A = window.__donghyunret.A, r = A.rects[i], cv = document.querySelector('#game'), bb = cv.getBoundingClientRect(); return { x: bb.left + (r[0] + r[2] / 2) / 400 * bb.width, y: bb.top + (r[1] + r[3] / 2) / 225 * bb.height, vh: innerHeight }; }, i); await pg.touchscreen.tap(p.x, p.y); await pg.evaluate(() => window.advanceTime(250)); return p; };
  console.log('tap pos', JSON.stringify(await tapRect(3)), await st(pg)); await pg.screenshot({ path: D + '51-land-pickS.png' });
  await tapRect(3); console.log('stage second tap', await st(pg)); await pg.evaluate(() => window.advanceTime(900));
  await tapRect(0); console.log('weapon first tap (K9)', await st(pg)); await pg.screenshot({ path: D + '52-land-pickW.png' });
  await tapRect(3); console.log('weapon other card', await st(pg)); await tapRect(3); await pg.evaluate(() => window.advanceTime(1500)); console.log('weapon second tap', await st(pg));
  const bx = await pg.locator('#game').boundingBox(); await pg.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); await pg.evaluate(() => window.advanceTime(600)); console.log('brief tapped', await st(pg));
  // 화면 버튼
  const vis = await pg.evaluate(() => ['#dpad', '#b-a', '#b-b', '#b-sel', '#b-pause'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return s + ' ' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' "' + document.querySelector(s).textContent.trim() + '"'; }).join(' | ')); console.log(vis);
  const hold = async (sel, fx, fy, ms) => { const r = await pg.locator(sel).boundingBox(); const o = { clientX: r.x + r.width * fx, clientY: r.y + r.height * fy, pointerId: 5, pointerType: 'touch', bubbles: true }; await pg.dispatchEvent(sel, 'pointerdown', o); await pg.evaluate(ms => window.advanceTime(ms), ms); await pg.dispatchEvent(sel, 'pointerup', o); };
  await hold('#dpad', 0.9, 0.5, 1500); console.log('dpad right 1.5s', await st(pg));
  await hold('#dpad', 0.5, 0.1, 800); console.log('dpad up 0.8s', await st(pg));
  await hold('#b-a', 0.5, 0.5, 3000); console.log('A 3s', await st(pg));
  await hold('#b-b', 0.5, 0.5, 2000); console.log('B 2s', await st(pg));
  await hold('#b-sel', 0.5, 0.5, 400); await pg.evaluate(() => window.advanceTime(600)); console.log('sel', await st(pg));
  await pg.screenshot({ path: D + '53-land-fight.png' });
  await hold('#b-pause', 0.5, 0.5, 100); await pg.evaluate(() => window.advanceTime(200)); console.log('pause', await pg.evaluate(() => JSON.stringify(window.__donghyunret.menu && window.__donghyunret.menu.title)));
  await pg.screenshot({ path: D + '54-land-menu.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
