// node qa/zback.cjs [file://…/index.html] -- 전장 고르기에서 Z를 누르면 출전 준비로, 전투장비 고르기에서는 전장 고르기로 돌아가는지 본다
const path = require('path');
const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const url = (process.argv[2] || 'file://' + path.join(__dirname, '..', 'index.html')) + '?debug=1';
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 900 } }); const errs = []; let bad = 0;
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(url); await p.waitForSelector('body.ready', { timeout: 30000 });
  const st = () => p.evaluate(() => { const j = JSON.parse(window.render_game_to_text()); return { screen: j.screen, live: j.live, setup: !document.querySelector('#setup-panel').hidden, hud: !document.querySelector('#hud').hidden, status: document.querySelector('#status').textContent, done: j.done.filter(Boolean).length }; });
  const step = ms => p.evaluate(m => window.advanceTime(m), ms);
  const key = async k => { await p.keyboard.down(k); await step(80); await p.keyboard.up(k); await step(80); };
  const sortie = async () => { await p.click('#run'); for (let i = 0; i < 40; i++) { await p.waitForTimeout(100); await step(200); if ((await st()).screen === 'pickS') return; } };
  const want = async (what, k, v) => { const s = await st(); const ok = Object.keys(v).every(q => s[q] === v[q]); if (!ok) bad++; console.log((ok ? 'OK  ' : 'BAD ') + what + ' ' + JSON.stringify(s)); };
  await sortie(); await want('출전 → 전장 고르기', null, { screen: 'pickS', live: true, setup: false });
  await key('x'); await want('X → 전투장비 고르기', null, { screen: 'pickW' });
  await key('z'); await want('전투장비 고르기에서 Z → 전장 고르기', null, { screen: 'pickS', live: true });
  await key('z'); await p.waitForTimeout(300); await step(300); await want('전장 고르기에서 Z → 출전 준비', null, { screen: 'ready', live: false, setup: true, hud: false, status: '출전 준비' });
  await sortie(); await want('다시 출전 → 전장 고르기', null, { screen: 'pickS', live: true });
  await key('Escape'); await p.waitForTimeout(300); await step(300); await want('전장 고르기에서 Esc → 출전 준비', null, { screen: 'ready', live: false, setup: true });
  // 이긴 다음: 무적 자동 조종으로 봉의산성을 지킨 뒤 전장 고르기로 나와 Z (자동 조종은 끝 화면에서 멈춰 있으므로 손으로 넘긴다)
  await p.goto(url + '&auto=1&stage=1&weapon=1&god=1&scale=10'); await p.waitForSelector('body.ready', { timeout: 30000 });
  let end = null; for (let i = 0; i < 300 && !end; i++) { await step(4000); end = await p.evaluate(() => { const g = window.__donghyunret.A.g; return g && g.mode !== 'play' ? g.mode : null; }); }
  console.log('싸움 끝', end); await step(6000);
  await p.evaluate(() => { const A = window.__donghyunret.A; A.auto = false; A.done[0] = true; });
  await key('x'); await step(500);
  await want('이긴 뒤 X → 전장 고르기', null, { screen: 'pickS', live: true, done: 1 });
  await key('z'); await p.waitForTimeout(300); await step(300); await want('이긴 뒤 전장 고르기에서 Z → 출전 준비', null, { screen: 'ready', live: false, setup: true, done: 1 });
  await sortie(); await want('이긴 뒤 다시 출전 → 전장 고르기(지킨 기록 그대로)', null, { screen: 'pickS', live: true, done: 1 });
  console.log('bad', bad, 'pageerrors', errs.length, errs.slice(0, 2)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
