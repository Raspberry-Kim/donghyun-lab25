const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 3 });
  await pg.goto('file://' + __dirname + '/../dist/index.html?debug=1');
  await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  await pg.waitForTimeout(800);
  await pg.evaluate(() => { const d = document.createElement('div'); d.id = 'gt'; d.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;background:#fff;color:#111;padding:12px;width:900px';
    d.innerHTML = '<div style="font:400 64px \'Black Han Sans\'">동현맅 밑릴맅립 동현랭</div><div style="font:400 56px Gaegu">동현맅 밑립맅릴 갚아 준다</div><div style="font:700 56px Gaegu">동현맅 밑립맅릴 갚아 준다</div><div style="font:400 20px Gaegu">동현맅 출전 규약 · 동현맅은 연필 전쟁이다</div>'; document.body.appendChild(d); });
  await pg.waitForTimeout(600);
  await pg.locator('#gt').screenshot({ path: __dirname + '/shots/glyph.png' });
  await b.close();
})();
