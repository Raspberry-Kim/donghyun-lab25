// node qa/perf.cjs <stage 1-5> <weapon 1-4> <ticks> — 그리기 시간(ms/장)을 잰다
const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const [s, w, ticks] = process.argv.slice(2);
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await pg.goto('file://' + __dirname + `/../dist/index.html?debug=1&auto=1&stage=${s}&weapon=${w}&god=1`);
  await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  for (let i = 0; i < 40; i++) { await pg.evaluate(() => window.advanceTime(200)); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'game')) break; }
  await pg.evaluate(ms => window.advanceTime(ms), ticks * 1000 / 60);
  await pg.waitForTimeout(3500); const r = await pg.evaluate(() => ({ dbg: document.querySelector('#dbg') && document.querySelector('#dbg').textContent, st: window.__donghyunret.A.st }));
  console.log(`stage ${s} weapon ${w}`, JSON.stringify(r)); await b.close();
})();
