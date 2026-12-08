// node qa/playclip.cjs — 전체 화면이 아닌 채로(또 전체 화면을 닫은 뒤) 실제 키로 싸우는 동안 판 아래가 창 밖으로 나가는지 잰다
const { chromium } = require('/home/user/node_modules/playwright');
const FILE = process.env.FILE || (__dirname + '/../index.html');
(async () => {
  const b = await chromium.launch(); let bad = 0;
  for (const [vw, vh, fs] of [[1440, 800, 0], [1512, 860, 0], [1280, 680, 0], [1920, 1080, 0], [2560, 1300, 0], [1100, 700, 0], [1440, 800, 1], [1280, 680, 1]]) {
    const pg = await b.newPage({ viewport: { width: vw, height: vh } });
    pg.on('pageerror', e => console.log('  PAGEERR', e.message));
    await pg.goto('file://' + FILE + '?debug=1&god=1');
    await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
    const adv = n => pg.evaluate(n => window.advanceTime(n), n);
    const rows = [];
    const m = async tag => { const r = await pg.evaluate(() => { const q = s => document.querySelector(s), B = e => Math.round(e.getBoundingClientRect().bottom), T = e => Math.round(e.getBoundingClientRect().top); return { scr: window.__donghyunret.A.scr, wrapTop: T(q('#board-wrap')), cvB: B(q('#game')), lineB: B(q('.board-bottom')), lineH: q('.board-bottom').offsetHeight, wrapB: B(q('#board-wrap')), ih: innerHeight, sy: Math.round(scrollY) }; }); r.over = Math.max(0, r.wrapB - r.ih); r.cvOver = Math.max(0, r.cvB - r.ih); r.topCut = Math.max(0, -r.wrapTop); rows.push([tag, r]); return r; };
    await pg.click('#run'); for (let i = 0; i < 30; i++) { await adv(200); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'pickS')) break; }
    await pg.waitForTimeout(900); await m('고르기');
    if (fs) { await pg.click('#full'); await pg.waitForTimeout(400); }
    for (const si of [0, 3, 1]) {
      await pg.evaluate(si => { window.__donghyunret.toPick(si); }, si); await adv(200);
      await pg.keyboard.press('KeyX'); await adv(300); await m('전투장비 ' + si);
      await pg.keyboard.press('KeyX'); for (let i = 0; i < 40; i++) { await adv(200); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'game')) break; }
      await pg.keyboard.press('KeyX'); await adv(400); await pg.waitForTimeout(150); await m('싸움 시작 ' + si);
      for (const k of ['ArrowRight', 'ArrowDown', 'Space', 'ArrowUp', 'ArrowLeft', 'KeyZ', 'KeyC', 'ShiftLeft']) { await pg.keyboard.down(k); await adv(500); await pg.keyboard.up(k); }
      await pg.waitForTimeout(120); await m('싸우는 중 ' + si);
      await pg.keyboard.press('Enter'); await adv(200); await pg.waitForTimeout(120); await m('멈춤 메뉴 ' + si); await pg.keyboard.press('KeyX'); await adv(200);
      if (fs && si === 0) { await pg.click('#exit-full'); await pg.waitForTimeout(1100); await adv(200); await m('전체 화면 닫음(싸움)'); const mn = await pg.evaluate(() => !!window.__donghyunret.menu); if (mn) { await pg.keyboard.press('KeyX'); await adv(200); } }
      await pg.evaluate(() => { const g = window.__donghyunret.A.g; g.mode = 'win'; g.modeT = 0; g.why = ''; }); await adv(3500); await pg.waitForTimeout(120); await m('결과 ' + si);
      if (fs && si === 3) { await pg.click('#full'); await pg.waitForTimeout(400); await pg.evaluate(() => window.__donghyunret.toPick(3)); await adv(300); await pg.click('#exit-full'); await pg.waitForTimeout(1100); await adv(200); await m('전체 화면 닫음(고르기)'); }
    }
    await pg.evaluate(() => window.__donghyunret.toPick(0)); await adv(300); await pg.waitForTimeout(120); await m('다시 고르기');
    await pg.screenshot({ path: __dirname + `/tmp/pc-${vw}x${vh}-${fs}.png` });
    const worst = rows.reduce((a, [t, r]) => Math.max(a, r.over, r.topCut), 0); if (worst > 0) bad++;
    console.log(`${vw}x${vh}${fs ? ' 전체 화면 거침' : ''}  가장 많이 넘친 양 ${worst}px`);
    for (const [t, r] of rows) if (r.over || r.topCut || process.env.ALL) console.log('   ' + t.padEnd(18), `아래 ${r.over}px(캔버스 ${r.cvOver}px) 위 ${r.topCut}px · 아랫줄 높이 ${r.lineH} · 스크롤 ${r.sy} · 창 ${r.ih}`);
    await pg.close();
  }
  console.log('bad', bad); await b.close();
})();
