// node qa/sfxwave.cjs [이름,이름,...] — 효과음을 소리 없이 그려(OfflineAudioContext) 길이·크기·저음 비율을 잰다.
// 한 줄: 이름 · 들리는 길이(초) · 최댓값 · 평균 크기(RMS, 처음 0.3초) · 200Hz 아래 비율 · 2kHz 위 비율
// SEQ="이름:간격초:횟수[+이름:간격초:횟수]" 를 주면 그 차례로 겹쳐 울린 최댓값을 잰다(잇달아 쏠 때 소리가 찢어지지 않는지).
const { chromium } = require('/home/user/node_modules/playwright'); const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../src/sfx.js', 'utf8');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  const run = (plan, dur) => pg.evaluate(async ([src, plan, dur]) => {
    const SR = 48000; class AC extends OfflineAudioContext { constructor() { super(1, SR * dur, SR); } get state() { return 'running'; } resume() { return Promise.resolve(); } }
    window.DS = {}; window.AudioContext = AC; let ctx = null; const O = window.AudioContext; window.AudioContext = function () { ctx = new O(); return ctx; };
    (0, eval)(src); window.DS.Sfx.unlock(); const real = OfflineAudioContext.prototype.resume;
    for (const [t, n] of plan) ctx.suspend(Math.max(0, t)).then(() => { window.DS.Sfx.play(n); real.call(ctx); });
    const buf = await ctx.startRendering(), d = buf.getChannelData(0); let peak = 0, last = 0;
    for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; if (a > 0.004) last = i; }
    const n0 = Math.min(d.length, SR * 0.3 | 0); let rms = 0; for (let i = 0; i < n0; i++) rms += d[i] * d[i]; rms = Math.sqrt(rms / n0);
    // 저음·고음 비율: 한 극 필터로 나눠 에너지를 잰다
    const band = (fc, hi) => { const a = Math.exp(-2 * Math.PI * fc / SR); let y = 0, y2 = 0, e = 0; for (let i = 0; i < d.length; i++) { y = y * a + d[i] * (1 - a); y2 = y2 * a + y * (1 - a); const v = hi ? d[i] - y2 : y2; e += v * v; } return e; };
    let tot = 0; for (let i = 0; i < d.length; i++) tot += d[i] * d[i];
    return { len: last / SR, peak, rms, low: tot ? band(200, 0) / tot : 0, high: tot ? band(2000, 1) / tot : 0 };
  }, [src, plan, dur]);
  await pg.goto('about:blank');
  const f = (x, n) => x.toFixed(n == null ? 3 : n);
  if (process.env.SEQ) {
    const plan = []; let end = 0; for (const part of process.env.SEQ.split('+')) { const [n, gap, cnt, off] = part.split(':'); for (let i = 0; i < +cnt; i++) { const t = (+off || 0) + 0.05 + i * +gap; plan.push([t, n]); end = Math.max(end, t); } }
    plan.sort((a, b) => a[0] - b[0]); await pg.reload(); const r = await run(plan, Math.ceil(end + 2.5));
    console.log('SEQ', process.env.SEQ, '· 최댓값', f(r.peak), r.peak < 1 ? 'OK' : 'CLIP');
  } else {
    const names = (process.argv[2] || 'bomb,boom,boom_s,bigboom,shot').split(',');
    for (const n of names) { await pg.reload(); const r = await run([[0.05, n]], 3); console.log(n.padEnd(8), '길이', f(r.len - 0.05, 2), '· 최댓값', f(r.peak), '· RMS', f(r.rms), '· 저음', f(r.low, 2), '· 고음', f(r.high, 2)); }
  }
  await b.close();
})();
