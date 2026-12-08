// node qa/order.cjs [file://…/index.html] -- 전장이 시대순으로 놓이는지, 고른 칸이 그 전장으로 이어지는지, 지킨 기록(전장 번호 기준)이 제 카드에 붙는지 본다
const path = require('path');
const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const url = (process.argv[2] || 'file://' + path.join(__dirname, '..', 'index.html')) + '?debug=1';
  const NAMES = ['평양성', '봉의산성', '진주성', '칠천량', '강화도', '남한산성'], KEYS = ['pyongyang', 'chunju', 'jinju', 'chilcheon', 'gapgot', 'namhan'];
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const ok = (what, c, extra) => { if (!c) bad++; console.log((c ? 'OK  ' : 'BAD ') + what + (extra ? ' ' + extra : '')); };
  const open = async done => { const cx = await b.newContext({ viewport: { width: 1280, height: 900 } }); if (done) await cx.addInitScript(d => { try { localStorage.setItem('donghyunret:done', d); } catch (e) { } }, JSON.stringify(done)); const p = await cx.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.goto(url); await p.waitForSelector('body.ready', { timeout: 30000 }); return p; };
  const step = (p, ms) => p.evaluate(m => window.advanceTime(m), ms);
  const key = async (p, k) => { await p.keyboard.down(k); await step(p, 80); await p.keyboard.up(k); await step(p, 80); };
  const sortie = async p => { await p.click('#run'); for (let i = 0; i < 40; i++) { await p.waitForTimeout(100); await step(p, 200); if (await p.evaluate(() => window.__donghyunret.A.scr) === 'pickS') return; } };
  const A = p => p.evaluate(() => { const A = window.__donghyunret.A, DS = window.DS; return { scr: A.scr, sel: A.sel, si: A.si, key: DS.STAGES[A.si].key, name: DS.STAGES[A.si].name, info: document.querySelector('#tile-info').textContent, note: DS.STAGES[A.si].note, rec: DS.STAGES[A.si].rec }; });
  let p = await open();
  const rows = await p.evaluate(() => [...document.querySelectorAll('#stage-table tbody tr')].map(tr => tr.cells[0].textContent.trim()));
  ok('설명 탭 전장 표의 차례', rows.join('|') === NAMES.map((n, i) => (i + 1) + n).join('|'), rows.join(' · '));
  const sub = await p.evaluate(() => [...document.querySelectorAll('#stage-table tbody tr')].map(tr => tr.cells[1].innerText.trim()));
  ok('강화도의 때', sub[4] === '1637년 1월 22일 · 강화도 갑곶 함락', sub[4]);
  await sortie(p);
  const card = await p.evaluate(() => document.querySelector('#sortie-card').innerText.replace(/\s+/g, ' '));
  const pos = NAMES.map(n => card.indexOf(n + ' ')); ok('출전 표 전장 줄의 차례', pos.every((v, i) => v >= 0 && (!i || v > pos[i - 1])), pos.join(','));
  let a = await A(p); ok('지킨 전장이 없으면 첫 칸(평양성)이 골라져 있다', a.scr === 'pickS' && a.sel === 0, 'sel ' + a.sel);
  for (let c = 0; c < 6; c++) {
    await key(p, 'x'); a = await A(p);
    ok(`${c + 1}번째 칸 X → ${NAMES[c]}`, a.scr === 'pickW' && a.key === KEYS[c] && a.name === NAMES[c] && a.info === a.note && a.sel === a.rec, `${a.name} 전장 번호 ${a.si} 추천1 ${a.sel}`);
    await key(p, 'z'); a = await A(p); ok('  Z → 같은 칸으로 돌아온다', a.scr === 'pickS' && a.sel === c, 'sel ' + a.sel);
    if (c < 5) await key(p, 'ArrowRight');
  }
  await p.context().close();
  // 지킨 기록은 전장 번호 차례로 남아 있다: [봉의산성, 진주성, 칠천량, 남한산성, 강화도, 평양성]
  p = await open([false, true, false, false, false, true]); await sortie(p); a = await A(p);
  ok('평양성 · 진주성을 지킨 기록 → 둘째 칸(봉의산성)이 골라져 있다', a.sel === 1, 'sel ' + a.sel);
  const kept = await p.evaluate(() => { const A = window.__donghyunret.A, DS = window.DS; return DS.ORDER.filter(id => A.done[id]).map(id => DS.STAGES[id].name).join(' · '); });
  ok('지킨 전장 목록의 차례', kept === '평양성 · 진주성', kept);
  await p.context().close();
  p = await open([true, true, true, false, true, true]); await sortie(p); a = await A(p);
  ok('남한산성만 남은 기록 → 마지막 칸이 골라져 있다', a.sel === 5, 'sel ' + a.sel);
  await key(p, 'x'); a = await A(p); ok('  X → 남한산성', a.key === 'namhan', a.name);
  await p.context().close();
  // 저장: 전장 번호는 그대로, 요약의 번호는 놓인 차례
  p = await open(); await p.goto(url + '&auto=1&stage=5&weapon=3&god=1&scale=10'); await p.waitForSelector('body.ready', { timeout: 30000 });
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(100); await step(p, 300); if (await p.evaluate(() => window.__donghyunret.A.scr) === 'game') break; }
  const snap = await p.evaluate(() => { const A = window.__donghyunret.A; const g = A.g; return { stage: g.stage, name: g.S.name, save: g.save().stage }; });
  ok('시험 주소 stage=5는 전장 번호 4(강화도)', snap.stage === 4 && snap.save === 4 && snap.name === '강화도', JSON.stringify(snap));
  console.log('bad', bad, 'pageerrors', errs.length, errs.slice(0, 2)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
