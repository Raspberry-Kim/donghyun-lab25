// node qa/negfx.cjs [주소] — 지도 왼쪽 밖(x<0)에 먼지 효과가 생겨도 그리기가 멈추지 않고, 계기판과 고르기 화면 맨 아랫줄이 그대로 그려지는지 본다
const { chromium } = require('/home/user/node_modules/playwright');
const URL = process.argv[2] || ('file://' + __dirname + '/../index.html');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = [];
  pg.on('pageerror', e => errs.push(e.message.slice(0, 90)));
  await pg.goto(URL + '?debug=1&auto=1&stage=4&weapon=4'); await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  for (let i = 0; i < 60; i++) { await pg.evaluate(() => window.advanceTime(200)); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'game')) break; }
  const ink = (y0, h) => pg.evaluate(([y0, h]) => { const cv = document.querySelector('#game'), c = cv.getContext('2d'), S = cv.width / 400, d = c.getImageData(0, y0 * S, 400 * S, h * S).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 110) n++; return n; }, [y0, h]);
  await pg.evaluate(() => window.advanceTime(500)); const hud0 = await ink(196, 28);
  // 화면을 지도 왼쪽 끝에 두고 왼쪽 밖에 먼지를 놓는다
  const thrown = await pg.evaluate(() => { const g = window.__donghyunret.A.g; let n = 0; for (let i = 0; i < 90; i++) { g.P.x = 20; g.P.vx = 0; g.cam.x = 0; if (i % 10 === 0) for (const x of [-7.5, -8.5, -10.5, -13.5]) g.fx.push({ k: 'dust', x: x, y: g.cam.y + 60, z: 0, vx: 0, vy: 0, t: 0, T: 40, s: 1 }); try { window.advanceTime(16.7); } catch (e) { n++; } } return n; });
  await pg.evaluate(() => window.advanceTime(1500)); const hud1 = await ink(196, 28);
  if (process.argv[3]) await pg.locator('#game').screenshot({ path: process.argv[3] + '-game.png' });
  await pg.evaluate(() => { window.__donghyunret.toPick(0); window.advanceTime(200); }); const pick = await ink(200, 14);
  if (process.argv[3]) await pg.locator('#game').screenshot({ path: process.argv[3] + '-pick.png' });
  const ok = thrown === 0 && !errs.length && pick > 300 && hud1 > hud0 * 0.5;
  console.log(ok ? 'OK ' : 'BAD', '그리다 멈춘 횟수', thrown, '· 계기판 잉크', hud0, '→', hud1, '· 고르기 맨 아랫줄 잉크', pick, errs.length ? '· ' + errs[0] : '');
  await b.close(); process.exit(ok ? 0 : 1);
})();
