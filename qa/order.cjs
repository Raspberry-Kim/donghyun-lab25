// node qa/order.cjs [file://…/index.html] -- 전장이 시대순으로 놓이는지, 고른 칸이 그 전장으로 이어지는지, 지킨 기록(전장 번호 기준)이 제 카드에 붙는지 본다
const path = require('path');
const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const url = (process.argv[2] || 'file://' + path.join(__dirname, '..', 'index.html')) + '?debug=1';
  const NAMES = ['왕검성', '황산벌', '백강', '평양성', '봉의산성', '진주성', '칠천량', '강화도', '남한산성', '청천강'], KEYS = ['wanggeom', 'hwangsan', 'baekgang', 'pyongyang', 'chunju', 'jinju', 'chilcheon', 'gapgot', 'namhan', 'cheongcheon'];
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
  ok('강화도의 때', sub[7].replace(/\s+/g, '') === '1637년병자호란강화도전투', sub[7]);
  ok('전장 표의 때에 월이 없다', sub.every(t => !/\d월|\d일/.test(t)), sub.join(' / '));
  await sortie(p);
  const card = await p.evaluate(() => document.querySelector('#sortie-card').innerText.replace(/\s+/g, ' '));
  const pos = NAMES.map(n => card.indexOf(n + ' ')); ok('출전 표 전장 줄의 차례', pos.every((v, i) => v >= 0 && (!i || v > pos[i - 1])), pos.join(','));
  let a = await A(p); ok('지킨 전장이 없으면 첫 칸(왕검성)이 골라져 있다', a.scr === 'pickS' && a.sel === 0, 'sel ' + a.sel);
  for (let c = 0; c < 10; c++) {
    await key(p, 'x'); a = await A(p);
    ok(`${c + 1}번째 칸 X → ${NAMES[c]}`, a.scr === 'pickW' && a.key === KEYS[c] && a.name === NAMES[c] && a.info === a.note && a.sel === a.rec[0], `${a.name} 전장 번호 ${a.si} 추천 ${a.rec.join(',')}`);
    await key(p, 'z'); a = await A(p); ok('  Z → 같은 칸으로 돌아온다', a.scr === 'pickS' && a.sel === c, 'sel ' + a.sel);
    if (c < 9) await key(p, 'ArrowRight');
  }
  // 다섯씩 두 줄: 아래로 누르면 바로 아랫칸, 위로 누르면 돌아온다
  for (let c = 9; c > 2; c--) await key(p, 'ArrowLeft'); a = await A(p); ok('셋째 칸(백강)으로 옮긴다', a.sel === 2, 'sel ' + a.sel);
  await key(p, 'ArrowDown'); a = await A(p); ok('↓ → 여덟째 칸(강화도)', a.sel === 7, 'sel ' + a.sel);
  await key(p, 'ArrowUp'); a = await A(p); ok('↑ → 셋째 칸(백강)', a.sel === 2, 'sel ' + a.sel);
  // 전투장비 여덟을 넷씩 두 줄: 넷째 칸(미르온)에서 아래로 누르면 여덟째 칸(천호), 위로 누르면 돌아온다
  for (let c = 2; c > 0; c--) await key(p, 'ArrowLeft'); await key(p, 'x'); a = await A(p);
  const wn = await p.evaluate(() => ({ n: window.DS.WEAPONS.length, cols: window.DS.WEAPON_COLS, rects: window.__donghyunret.A.rects.length, last: window.DS.WEAPONS[7].name }));
  ok('전투장비 여덟 · 넷씩 두 줄', a.scr === 'pickW' && wn.n === 8 && wn.cols === 4 && wn.rects === 8 && wn.last === 'K30W 천호', JSON.stringify(wn));
  for (let c = a.sel; c < 3; c++) await key(p, 'ArrowRight'); for (let c = a.sel; c > 3; c--) await key(p, 'ArrowLeft'); a = await A(p); ok('넷째 칸(미르온)으로 옮긴다', a.sel === 3, 'sel ' + a.sel);
  await key(p, 'ArrowDown'); a = await A(p); ok('↓ → 여덟째 칸(천호)', a.sel === 7, 'sel ' + a.sel);
  await key(p, 'ArrowUp'); a = await A(p); ok('↑ → 넷째 칸(미르온)', a.sel === 3, 'sel ' + a.sel);
  await p.context().close();
  // 지킨 기록은 전장 번호 차례로 남아 있다: [봉의산성, 진주성, 칠천량, 남한산성, 강화도, 평양성, 왕검성, 황산벌, 백강, 청천강]
  p = await open([false, true, false, false, false, true]); await sortie(p); a = await A(p);
  ok('v1.25의 기록(평양성 · 진주성) → 첫 칸(왕검성)이 골라져 있다', a.sel === 0, 'sel ' + a.sel);
  const kept = await p.evaluate(() => { const A = window.__donghyunret.A, DS = window.DS; return DS.ORDER.filter(id => A.done[id]).map(id => DS.STAGES[id].name).join(' · '); });
  ok('지킨 전장 목록의 차례', kept === '평양성 · 진주성', kept);
  await p.context().close();
  p = await open([true, true, true, false, true, true, true, true, true, true]); await sortie(p); a = await A(p);
  ok('남한산성만 남은 기록 → 아홉째 칸이 골라져 있다', a.sel === 8, 'sel ' + a.sel);
  await key(p, 'x'); a = await A(p); ok('  X → 남한산성', a.key === 'namhan', a.name);
  await p.context().close();
  // 저장: 전장 번호는 그대로, 요약의 번호는 놓인 차례
  p = await open(); await p.goto(url + '&auto=1&stage=5&weapon=3&god=1&scale=10'); await p.waitForSelector('body.ready', { timeout: 30000 });
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(100); await step(p, 300); if (await p.evaluate(() => window.__donghyunret.A.scr) === 'game') break; }
  const snap = await p.evaluate(() => { const A = window.__donghyunret.A; const g = A.g; return { stage: g.stage, name: g.S.name, save: g.save().stage }; });
  ok('시험 주소 stage=5는 전장 번호 4(강화도)', snap.stage === 4 && snap.save === 4 && snap.name === '강화도', JSON.stringify(snap));
  console.log('bad', bad, 'pageerrors', errs.length, errs.slice(0, 2)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
