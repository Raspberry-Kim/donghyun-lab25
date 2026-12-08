// node qa/zoom.cjs <stage 1-5> <weapon 1-4> <ticks> <out> [god=1]  — 캔버스를 본래 해상도로 저장한다
const { chromium } = require('/home/user/node_modules/playwright'); const fs = require('fs');
(async () => {
  const [s, w, ticks, out, god = '1'] = process.argv.slice(2);
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await pg.goto('file://' + __dirname + `/../dist/index.html?debug=1&auto=1&stage=${s}&weapon=${w}` + (+god ? '&god=1' : ''));
  await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  for (let i = 0; i < 40; i++) { await pg.evaluate(() => window.advanceTime(200)); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'game')) break; }
  const r = await pg.evaluate(ms => { for (let k = 0; k < ms / 50; k++) window.advanceTime(50); const A = window.__donghyunret.A; return { st: A.st, url: document.querySelector('#game').toDataURL('image/png') }; }, ticks * 1000 / 60);
  fs.writeFileSync(out, Buffer.from(r.url.split(',')[1], 'base64')); console.log(JSON.stringify(r.st), errs.join('\n') || 'no errors'); await b.close();
})();
