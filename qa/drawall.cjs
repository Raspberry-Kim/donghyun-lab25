// [SCALE=10] node qa/drawall.cjs [stage weapon] — 틱마다 그리면서 싸움을 끝까지 돌려, 그리다 멈춘 곳(예외)과 캔버스 상태 누수를 찾는다
const { chromium } = require('/home/user/node_modules/playwright');
const only = process.argv.slice(2).map(Number);
(async () => {
  const b = await chromium.launch(); let bad = 0;
  const jobs = only.length ? [only] : [[1, 1], [2, 2], [3, 3], [4, 4], [5, 3], [6, 5], [6, 6], [1, 5], [4, 5], [1, 6], [2, 5], [5, 1], [6, 2], [7, 5], [7, 7], [8, 2], [8, 7], [9, 7], [9, 3], [10, 5], [10, 1], [10, 7], [3, 7], [5, 7], [4, 7], [7, 8], [8, 8], [9, 8], [6, 8], [10, 8]];
  for (const [si, wi] of jobs) {
    const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
    pg.on('pageerror', e => console.log('  PAGEERR', e.message));
    await pg.addInitScript(() => { const P = CanvasRenderingContext2D.prototype, s = P.save, r = P.restore; window.__depth = new WeakMap(); P.save = function () { window.__depth.set(this, (window.__depth.get(this) || 0) + 1); return s.call(this); }; P.restore = function () { window.__depth.set(this, (window.__depth.get(this) || 0) - 1); return r.call(this); }; });
    await pg.goto('file://' + __dirname + `/../index.html?debug=1&auto=1&stage=${si}&weapon=${wi}&seed=${process.env.SEED || 7}&scale=${process.env.SCALE || 100}`);
    await pg.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
    for (let i = 0; i < 60; i++) { await pg.evaluate(() => window.advanceTime(200)); if (await pg.evaluate(() => window.__donghyunret.A.scr === 'game')) break; }
    let total = 0, errs = [], end = null;
    for (let k = 0; k < 120 && !end; k++) {
      const r = await pg.evaluate(() => { const A = window.__donghyunret.A, c = document.querySelector('#game').getContext('2d'), errs = []; let n = 0, depth = 0;
        for (; n < 600; n++) { try { window.advanceTime(16.7); } catch (e) { if (errs.length < 3) errs.push({ t: A.g && A.g.t, msg: String(e), stack: String(e.stack).split('\n').slice(0, 5).join(' <- ') }); } depth = window.__depth.get(c) || 0; if (A.g && A.g.mode !== 'play' && A.g.modeT > 300) { n++; break; } }
        return { n, errs, depth, mode: A.g && A.g.mode, t: A.g && A.g.t, modeT: A.g && A.g.modeT }; });
      total += r.n; if (r.errs.length && errs.length < 6) errs.push(...r.errs);
      if (r.mode !== 'play' && r.modeT > 300) end = r;
      if (k % 10 === 9) console.log(`  ..${si}/${wi} t=${r.t} depth=${r.depth} errs=${errs.length}`);
      if (errs.length >= 6) { end = r; }
    }
    // 고르기 화면으로 돌아와 맨 아랫줄(y 206)이 그려지는지 본다: 아랫띠의 잉크 픽셀 수
    const ink = await pg.evaluate(() => { window.__donghyunret.toPick(0); window.advanceTime(100); const cv = document.querySelector('#game'), c = cv.getContext('2d'), S = cv.width / 400, d = c.getImageData(100 * S, 200 * S, 200 * S, 14 * S).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 110) n++; return { n, depth: window.__depth.get(c) || 0 }; });
    const ok = !errs.length && ink.depth === 0 && ink.n > 300; if (!ok) bad++;
    console.log(ok ? 'OK ' : 'BAD', `stage ${si} weapon ${wi}`, 'ticks', total, 'end', JSON.stringify(end && { mode: end.mode, t: end.t }), 'pick ink', ink.n, 'depth', ink.depth, errs.length ? '\n  ' + errs.map(e => JSON.stringify(e)).join('\n  ') : '');
    await pg.close();
  }
  console.log('bad', bad); await b.close();
})();
