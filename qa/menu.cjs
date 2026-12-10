// node qa/menu.cjs — 전장 고르기(10칸)·전투장비 고르기 화면을 본래 해상도로 저장한다
const { chromium } = require('/home/user/node_modules/playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1');
  await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  const shot = async n => fs.writeFileSync(__dirname + '/shots/' + n, Buffer.from((await pg.evaluate(() => document.querySelector('#game').toDataURL('image/png'))).split(',')[1], 'base64'));
  await pg.evaluate(() => window.advanceTime(500)); await shot('m0-ready.png');
  await pg.click('#run'); for (let i = 0; i < 30; i++) { await pg.evaluate(() => window.advanceTime(200)); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'pickS')) break; }
  console.log(await pg.evaluate(() => window.__donghyunret.A.scr));
  await pg.evaluate(() => window.advanceTime(300)); await shot('m1-stage.png');
  for (let i = 0; i < 5; i++) { await pg.keyboard.press('ArrowRight'); await pg.evaluate(() => window.advanceTime(100)); }
  await shot('m2-stage6.png'); await pg.keyboard.press('KeyX'); await pg.evaluate(() => window.advanceTime(300)); await shot('m3-weapon6.png');
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
