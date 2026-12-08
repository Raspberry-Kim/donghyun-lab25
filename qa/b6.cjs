const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message + (e.stack || '').split('\n').slice(0, 4).join(' | '))); pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  const D = __dirname + '/shots/';
  // 1) 그리기 시간(진주·K2, 남한·LAH)
  for (const [s, w] of [[2, 2], [4, 4]]) {
    await pg.goto('file://' + __dirname + `/../dist/index.html?debug=1&auto=1&stage=${s}&weapon=${w}&god=1`);
    await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
    for (let i = 0; i < 40; i++) { await pg.evaluate(() => window.advanceTime(200)); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'game')) break; }
    await pg.evaluate(() => window.advanceTime(50000));
    const r = await pg.evaluate(() => { const a = performance.now(); for (let i = 0; i < 120; i++) window.advanceTime(16.7); return (performance.now() - a) / 120; });
    console.log(`stage ${s} weapon ${w}: step+draw ${r.toFixed(2)} ms/frame`);
  }
  // 2) 직접 조작: 출전 → 전장 1 → 전투장비 1 → 전투, 메뉴, 저장, 불러오기
  await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1');
  await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  const adv = ms => pg.evaluate(ms => window.advanceTime(ms), ms); const T = () => pg.evaluate(() => JSON.parse(window.render_game_to_text()));
  await adv(300); await pg.click('#run'); await adv(1500);
  await pg.keyboard.press('KeyX'); await adv(300); await pg.keyboard.press('KeyX'); await adv(600);
  let t = await T(); console.log('after pick:', t.screen, t.game && t.game.mode, t.game && t.game.weapon);
  await pg.keyboard.press('KeyX'); await adv(300); t = await T(); console.log('after X on brief:', t.game.mode);
  // 조준 이동과 사격
  await pg.keyboard.down('ArrowLeft'); await adv(1500); await pg.keyboard.up('ArrowLeft'); await pg.keyboard.down('ArrowUp'); await adv(1200); await pg.keyboard.up('ArrowUp');
  await pg.keyboard.down('KeyX'); await adv(6000); await pg.keyboard.up('KeyX');
  t = await T(); console.log('K9 fire: kills', t.game.stats.kills, 'aim', t.game.player.aim, 'ax', t.game.player.ax, 'ay', t.game.player.ay, 'am', t.game.player.am1);
  await pg.locator('#game').screenshot({ path: D + '10-k9-manual.png' });
  await pg.keyboard.press('ShiftLeft'); await adv(400); await pg.keyboard.down('KeyX'); await adv(4000); await pg.keyboard.up('KeyX'); t = await T(); console.log('DP: kills', t.game.stats.kills, 'msg', t.game.msg);
  await pg.locator('#game').screenshot({ path: D + '11-k9-dp.png' });
  await pg.keyboard.press('KeyC'); await adv(200); await pg.keyboard.down('ArrowRight'); await pg.keyboard.down('KeyZ'); await adv(2000); await pg.keyboard.up('ArrowRight'); await pg.keyboard.up('KeyZ'); t = await T(); console.log('drive: aim', t.game.player.aim, 'x', t.game.player.x, 'y', t.game.player.y);
  await pg.keyboard.press('Enter'); await adv(200); t = await T(); console.log('menu:', JSON.stringify(t.menu).slice(0, 300));
  await pg.locator('#game').screenshot({ path: D + '12-menu.png' });
  // 저장 메뉴로
  for (let i = 0; i < 2; i++) { await pg.keyboard.press('ArrowDown'); await adv(60); } await pg.keyboard.press('KeyX'); await adv(200); t = await T(); console.log('save menu:', JSON.stringify(t.menu).slice(0, 400));
  await pg.locator('#game').screenshot({ path: D + '13-save.png' });
  await pg.keyboard.press('KeyX'); await adv(300); t = await T(); console.log('after save:', JSON.stringify(t.menu).slice(0, 300), 'slot1', await pg.evaluate(() => (localStorage.getItem('donghyunret:slot1') || '').slice(0, 200)));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
