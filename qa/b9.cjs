// 실제 루프 · 저장/불러오기(칸·파일) · 패배 카드 · 열 전장 뒤 꽃비 · 어두운 화면
const { chromium } = require('/home/user/node_modules/playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const D = __dirname + '/shots/'; const errs = [];
  const open = async (q, init) => { const cx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }); if (init) await cx.addInitScript(init); const pg = await cx.newPage(); pg.on('pageerror', e => errs.push('PAGEERR ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
    await pg.goto('file://' + __dirname + '/../dist/index.html' + (q || '')); await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 }); return pg; };
  const st = pg => pg.evaluate(() => { const A = window.__donghyunret.A, g = A.g; return JSON.stringify({ scr: A.scr, si: A.si, wi: A.wi, mode: g && g.mode, t: g && g.t, seed: g && g.seed, scale: g && g.scale, kills: g && g.kills, fps: A.st.fps, done: A.done }); });
  // 1) 실제 루프
  let pg = await open('');
  await pg.waitForTimeout(600); await pg.click('#run'); await pg.waitForTimeout(1200); console.log('real: after run', await st(pg));
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(200); await pg.keyboard.press('KeyX'); await pg.waitForTimeout(900); console.log('real: stage picked', await st(pg));
  await pg.keyboard.press('KeyX'); await pg.waitForTimeout(1500); console.log('real: weapon picked', await st(pg));
  await pg.keyboard.press('KeyX'); await pg.waitForTimeout(600); await pg.keyboard.down('KeyX'); await pg.keyboard.down('ArrowRight'); await pg.waitForTimeout(4000); await pg.keyboard.up('ArrowRight'); await pg.keyboard.up('KeyX'); console.log('real: 4s of play', await st(pg));
  await pg.screenshot({ path: D + '40-real.png' });
  // 2) 저장: 칸 2 + 파일
  await pg.keyboard.press('Enter'); await pg.waitForTimeout(300); console.log('menu', await pg.evaluate(() => JSON.stringify(window.__donghyunret.menu && { title: window.__donghyunret.menu.title, items: window.__donghyunret.menu.items.map(i => i.label || i[0]) })));
  await pg.evaluate(() => { window.__donghyunret.closeMenu && window.__donghyunret.closeMenu(); window.__donghyunret.saveToSlot(2); });
  const snap = await pg.evaluate(() => JSON.stringify(window.__donghyunret.snapshot())); fs.writeFileSync('/tmp/t.dhsave', snap); console.log('snapshot keys', Object.keys(JSON.parse(snap)).join(','), 'state', JSON.stringify(JSON.parse(snap).state));
  await pg.evaluate(() => window.__donghyunret.backToSetup()); await pg.waitForTimeout(500); console.log('back to setup', await st(pg));
  console.log('slots', await pg.evaluate(() => [...document.querySelectorAll('#slot-list .slot-btn')].map(b => b.textContent + (b.disabled ? ' (off)' : '')).join(' | ')));
  await pg.locator('.load-box').scrollIntoViewIfNeeded(); await pg.locator('.load-box').screenshot({ path: D + '41-slots.png' });
  await pg.click('#slot-list .slot-row:nth-child(2) .slot-btn'); await pg.waitForTimeout(1500); console.log('loaded slot 2', await st(pg));
  await pg.evaluate(() => window.__donghyunret.backToSetup()); await pg.waitForTimeout(400);
  await pg.setInputFiles('#load-file-setup', '/tmp/t.dhsave'); await pg.waitForTimeout(1500); console.log('loaded file', await st(pg));
  fs.writeFileSync('/tmp/bad.dhsave', '{"format":"x"}'); await pg.evaluate(() => window.__donghyunret.backToSetup()); await pg.waitForTimeout(400);
  await pg.setInputFiles('#load-file-setup', '/tmp/bad.dhsave'); await pg.waitForTimeout(800); console.log('bad file ->', await st(pg), '|', await pg.evaluate(() => (document.querySelector('#result') || {}).textContent || ''));
  await pg.context().close();
  // 3) 패배 카드: 칠천량에서 가만히
  pg = await open('?debug=1'); await pg.evaluate(() => window.advanceTime(300)); await pg.click('#run'); await pg.evaluate(() => window.advanceTime(1500));
  for (const k of ['ArrowRight', 'ArrowRight', 'KeyX']) { await pg.keyboard.press(k); await pg.evaluate(() => window.advanceTime(300)); } await pg.evaluate(() => window.advanceTime(900));
  for (const k of ['KeyX']) { await pg.keyboard.press(k); await pg.evaluate(() => window.advanceTime(1500)); } await pg.keyboard.press('KeyX'); await pg.evaluate(() => window.advanceTime(500)); console.log('lose: start', await st(pg));
  for (let i = 0; i < 30; i++) { await pg.evaluate(() => window.advanceTime(10000)); if (JSON.parse(await st(pg)).mode !== 'play') break; }
  await pg.evaluate(() => window.advanceTime(4500)); console.log('lose: end', await st(pg)); await pg.locator('#game').screenshot({ path: D + '42-lose.png' });
  await pg.keyboard.press('KeyX'); await pg.evaluate(() => window.advanceTime(600)); console.log('lose: after X', await st(pg));
  await pg.context().close();
  // 4) 열 전장 뒤 꽃비: 아홉을 지킨 상태에서 봉의산성을 자동 조종으로
  pg = await open('?debug=1&auto=1&stage=1&weapon=1', () => { try { localStorage.setItem('donghyunret:done', '[false,true,true,true,true,true,true,true,true,true]'); } catch (e) { } });
  for (let i = 0; i < 40; i++) { await pg.evaluate(() => window.advanceTime(200)); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'game')) break; }
  for (let i = 0; i < 30; i++) { await pg.evaluate(() => window.advanceTime(10000)); if (JSON.parse(await st(pg)).mode !== 'play') break; }
  console.log('fete: end', await st(pg)); await pg.evaluate(() => window.advanceTime(3200)); await pg.waitForTimeout(1500);
  console.log('fete: petals', await pg.evaluate(() => { const p = window.__donghyunret.petals; return JSON.stringify({ keys: Object.keys(p), canvas: !!document.querySelector('.board-stage canvas:not(#game), .dh-petals, [class*=petal]') }); }));
  await pg.locator('.board-stage').screenshot({ path: D + '43-fete.png' });
  // 5) 어두운 화면
  await pg.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await pg.waitForTimeout(300); await pg.screenshot({ path: D + '44-dark.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
