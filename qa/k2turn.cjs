// node qa/k2turn.cjs — K2: ←→를 누르고 있는 동안 차체가 점점 빨리 도는지 본다
const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1');
  await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  const adv = ms => pg.evaluate(m => window.advanceTime(m), ms), P = () => pg.evaluate(() => { const g = window.__donghyunret.A.g, p = g && g.P; return p ? { hd: +p.hd.toFixed(3), td: +p.td.toFixed(3), x: +p.x.toFixed(1), y: +p.y.toFixed(1), mode: g.mode } : null; });
  await pg.click('#run'); for (let i = 0; i < 30; i++) { await adv(200); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'pickS')) break; }
  await pg.keyboard.press('ArrowRight'); await adv(200); await pg.keyboard.press('KeyX'); await adv(600); await pg.keyboard.press('KeyX'); await adv(2500); await pg.keyboard.press('KeyX'); await adv(500);
  console.log('start', JSON.stringify(await P()));
  await pg.keyboard.down('ArrowRight'); let prev = (await P()).hd; const d = [];
  for (let i = 0; i < 6; i++) { await adv(1000 / 60 * 5); const h = (await P()).hd; d.push(+(h - prev).toFixed(3)); prev = h; }
  await pg.keyboard.up('ArrowRight'); console.log('5틱마다 돈 각(rad), → 누름:', d.join(' '));
  await adv(100); await pg.keyboard.down('ArrowLeft'); await adv(1000 / 60 * 5); const h2 = (await P()).hd; console.log('뗀 뒤 ← 5틱:', +(h2 - prev).toFixed(3)); await pg.keyboard.up('ArrowLeft');
  const p0 = await P(); await pg.keyboard.down('ArrowUp'); await adv(500); await pg.keyboard.up('ArrowUp'); const p1 = await P(); await pg.keyboard.down('ArrowDown'); await adv(500); await pg.keyboard.up('ArrowDown'); const p2 = await P();
  console.log('↑ 0.5초 이동', Math.hypot(p1.x - p0.x, p1.y - p0.y).toFixed(1), '↓ 0.5초 이동', Math.hypot(p2.x - p1.x, p2.y - p1.y).toFixed(1), 'hd==td', p2.hd === p2.td);
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
