/* 동현맅 앱: 동현랭 편집기 → 출전 규약(적 규모·시드·배경 색) → 전장 고르기 → 전투장비 고르기 → 전투.
   조작은 키보드(방향키·X/Space·Z·C·Shift)·손가락(화면 십자 버튼과 A·B·전환)·게임패드. */
(function () {
'use strict';
const DS = window.DS, W = DS.W, H = DS.H, VH = DS.VH, S = DS.S, PI = Math.PI, K = DS.K, fmt = DS.fmt;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const Q = new URLSearchParams(location.search), num = (n, d, lo, hi) => { const v = parseInt(Q.get(n), 10); return isNaN(v) ? d : Math.max(lo, Math.min(hi, v)); };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv = $('#game'), R = new DS.Render(cv), IN = new DS.Input(cv), SFX = DS.Sfx, inp = IN.s;
const canvas = cv;
const STEP = 1000 / 60;
const DONE_KEY = 'donghyunret:done';
const A = DS.app = { render: R, input: IN,
  scr: 'load', t: 0, sel: 0, g: null, demo: null, demoI: 0, live: false, turn: 0, prep: 0, prepFn: null, si: 0, wi: 0, done: DS.STAGES.map(() => false), rects: [], logN: 0, ended: false, feteAt: 0,
  auto: Q.get('auto') === '1', god: Q.get('god') === '1', debug: Q.get('debug') === '1', manual: false, loadI: 0, st: { step: 0, draw: 0, fps: 0, n: 0 }
};
try { const d = JSON.parse(localStorage.getItem(DONE_KEY) || '[]'); A.done = A.done.map((v, i) => !!d[i]); } catch (e) { }
function keepDone() { try { localStorage.setItem(DONE_KEY, JSON.stringify(A.done)); } catch (e) { } }
let tab = 'play', menu = null, last = 0, acc = 0;
IN.active = () => A.live && tab === 'play';
IN.onFirst = () => SFX.unlock();
/* 누르거나 화면으로 돌아올 때마다 멈춘 소리 장치를 다시 켠다 */
['pointerdown', 'keydown', 'touchend', 'click'].forEach(ev => addEventListener(ev, () => SFX.wake(), true));
document.addEventListener('visibilitychange', () => { if (!document.hidden) SFX.wake(); }); addEventListener('pageshow', () => SFX.wake()); addEventListener('focus', () => SFX.wake());
IN.bindPad($('#dpad')); IN.bind($('#b-a'), 'a'); IN.bind($('#b-b'), 'b'); IN.bind($('#b-sel'), 'sel'); IN.bind($('#b-pause'), 'pause');

/* ---------- 화면 전환·소리·탭 ---------- */
$('#theme').onclick = () => { const dark = document.documentElement.dataset.theme !== 'dark'; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; $('#theme').setAttribute('aria-pressed', String(dark)); };
const SOUND_KEY = 'donghyunret:sound';
try { if (localStorage.getItem(SOUND_KEY) === 'off') SFX.setMuted(true); } catch (e) { }
function sndUI() { const b = $('#sound'), on = !SFX.muted; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('muted', !on); b.title = on ? '효과음 끄기 (M)' : '효과음 켜기 (M)'; }
function setSound(on) { SFX.setMuted(!on); if (on) SFX.unlock(); try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch (e) { } sndUI(); }
$('#sound').onclick = () => setSound(SFX.muted); sndUI();
const typing = () => { const el = document.activeElement; return !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.tagName === 'SELECT'); };
document.addEventListener('keydown', e => { if (e.code !== 'KeyM' || e.metaKey || e.ctrlKey || e.altKey || typing()) return; setSound(SFX.muted); });
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
  tab = b.dataset.tab;
  document.querySelectorAll('.tabs button').forEach(x => { const on = x.dataset.tab === tab; x.classList.toggle('active', on); on ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'); });
  document.querySelectorAll('.tab-panel').forEach(p => p.hidden = p.id !== 'tab-' + tab);
  if (tab === 'play') fit(); else { IN.clear(); if (inGame() && !menu && !A.auto) mainMenu(); if (tab === 'rules') foeCards(); }
});
$('.brand').onclick = e => { e.preventDefault(); document.querySelector('[data-tab=play]').click(); scrollTo({ top: 0, behavior: 'smooth' }); };

/* ---------- 규칙 탭의 표 ---------- */
const gv = on => on ? ' <small>게임 값</small>' : '';
$('#stage-table').innerHTML = '<thead><tr><th>전장</th><th>연도 · 전투</th><th>적</th><th>아군</th><th>지킬 곳</th><th>추천 전투장비</th><th>전장의 모습</th><th>실제 역사에서는</th></tr></thead><tbody>' + DS.ORDER.map((id, i) => { const st = DS.STAGES[id]; return `<tr><td>${i + 1}<br><b>${st.name}</b></td><td>${st.year}<br>${st.battle}</td><td>${st.foe} ${fmt(st.enemy)}${st.unit}${gv(st.enemyGame)}</td><td>${fmt(st.ally)}${st.unit}${gv(st.allyGame)}</td><td>${st.keepName}</td><td>${st.rec.map(k => DS.WEAPONS[k].name).join('<br>')}</td><td>${st.note}</td><td>${st.hist}</td></tr>`; }).join('') + '</tbody>';
$('#weapon-table').innerHTML = '<thead><tr><th>전투장비</th><th>X</th><th>Z</th><th>C</th><th>Shift</th><th>성격</th></tr></thead><tbody>' + DS.WEAPONS.map(w => `<tr><td><b>${w.name}</b><br><small>${w.en}</small></td><td>${w.main}</td><td>${w.sub}</td><td>${w.sel}</td><td>${w.sp}</td><td>${w.note}</td></tr>`).join('') + '</tbody>';
const FOES = [
  ['pk9', 'K9 자주포', '155mm 곡사포를 조준점에 떨어뜨린다. 고폭탄은 좁고 세게, 확산탄은 넓게 터진다.'],
  ['pk2', 'K2 흑표', '120mm 주포가 한 줄로 선 적을 꿰뚫는다. 궤도로 밟고 지나간다.'],
  ['pddg', '대호김종서함', '바다에서는 함포 · 팰렁스 · 함대지유도탄 · 충파. 조타 상태에서는 함이 고른 표적이 화면에 표시된다. 뭍의 전장에서는 지도 밖 바다에서 쏜다. 갑곶에서는 염하에 들어간다.'],
  ['plah', 'LAH-1 미르온', '성벽과 강을 넘어 난다. 20mm 기관포, 70mm 로켓, 천검.'],
  ['pchunmoo', 'K239 천무', '130mm 로켓 40발을 조준점 둘레에 흩어 쏟아붓는다. 239mm 유도탄은 조준점에 곧게 떨어진다.'],
  ['pbigyeok', '비격 KSM-120', '120mm 박격포를 높이 쏘아 올려 성벽 바로 앞에 떨어뜨린다. 여덟 발을 쏘면 잠깐 쉰다.'],
  ['pffg', '평택함', '5인치 함포 · 해성 함대함 · 해룡 함대지 · 충파. 흘수가 얕아 강과 얕은 물에 들어간다. 강이 없는 전장에서는 지도 밖 바다에서 쏜다.'],
  ['pchunho', 'K30W 천호', '30mm 쌍열 기관포를 눕혀 붉은 예광탄 두 줄기를 쏟아붓는다. 포탑이 적이 많은 쪽을 스스로 겨눈다. 바퀴 여덟으로 빠르게 달린다.'],
  ['cat', '투석기', '성벽과 망루에 돌을 던진다.'],
  ['gwi', '귀갑차', '진주성 동쪽 성벽 밑을 판다. 궤 위에 쇠가죽을 덮었다.'],
  ['seki', '세키부네', '일본 수군의 중형 군선. 판옥선에 달라붙어 올라탄다.'],
  ['atake', '아타케부네', '일본 수군의 큰 군선. 누각이 있다.'],
  ['panok', '판옥선', '조선 수군의 주력. 포를 쏘지만 붙잡히면 오래 버티지 못한다.'],
  ['geobuk', '거북선', '칠천량에 3척이 있다.'],
  ['naru', '나룻배', '청군을 태우고 염하를 건넌다. 뭍에 닿으면 병사를 내리고 돌아가 다시 싣는다.'],
  ['hongi', '홍이포', '통진 나루에서 강화 쪽 뭍과 조선 전선을 쏜다.'],
  ['mongchung', '몽충', '당 수군의 날랜 싸움배. 왜선에 달라붙어 올라탄다.'],
  ['nuseon', '누선', '당 수군의 큰 배. 누각을 올렸다.'],
  ['wae', '왜선', '백강 어귀에 모인 왜 수군의 배. 화살로 맞선다.']
];
$('#foe-grid').innerHTML = FOES.map(f => `<article><canvas width="168" height="120" data-spr="${f[0]}" role="img" aria-label="${esc(f[1])} 연필 그림"></canvas><div><h4>${esc(f[1])}</h4><p>${esc(f[2])}</p></div></article>`).join('');
function foeCards() {
  if (A.scr === 'load') return;
  document.querySelectorAll('#foe-grid canvas').forEach(c => {
    const s = DS.ART.get(c.dataset.spr), f = s.frames[0], g = c.getContext('2d'), k = Math.min(1, 150 / f.width, 104 / f.height);
    g.clearRect(0, 0, c.width, c.height); g.drawImage(f, (c.width - f.width * k) / 2, (c.height - f.height * k) / 2, f.width * k, f.height * k);
  });
}

/* ---------- 동현랭 편집기(동현랭 시리즈와 같은 모양) ---------- */
for(const ex of examples){const o=document.createElement('option');o.value=ex.id;o.textContent=ex.title;$('#example').append(o);}
const DH_TOKEN=/(ㅋㅋ.*$)|(나는 동현이냐\?|동현이구나)|(오겡끼데스까)|(신중동역|신중동|뭉치)|(뿡뿡뿡|뿡뿡|포동이)|(꽥꽥)|(동+현아)|(동+현)|(도오*옹)|(ㅠ+)|(뚱띠|또치)/g;
const DH_CLS=[null,'t-cmt','t-frame','t-halt','t-ctl','t-out','t-in','t-assign','t-var','t-num','t-minus','t-op'];
function dhLine(line){let html='',last=0;line.replace(DH_TOKEN,(m,...gr)=>{const idx=gr[gr.length-2];html+=esc(line.slice(last,idx));const k=gr.slice(0,11).findIndex(x=>x!==undefined)+1;html+=`<span class="${DH_CLS[k]}">${esc(m)}</span>`;last=idx+m.length;return m;});return html+esc(line.slice(last));}
const code=$('#code'), area=document.createElement('div'), hl=document.createElement('div');
area.className='code-area'; hl.id='hl'; hl.setAttribute('aria-hidden','true'); code.parentNode.insertBefore(area,code); area.append(hl,code);
function hlSync(){hl.scrollTop=code.scrollTop;hl.scrollLeft=code.scrollLeft;}
function hlMetrics(){const cs=getComputedStyle(code);for(const p of ['paddingTop','paddingRight','paddingBottom','paddingLeft','fontFamily','fontSize','lineHeight','tabSize','letterSpacing'])hl.style[p]=cs[p];}
function highlight(){hlMetrics();hl.innerHTML=code.value.split('\n').map(l=>`<span class="ln">${dhLine(l)||' '}</span>`).join('')+'<span class="ln"> </span>';hlSync();}
code.addEventListener('scroll',()=>{hlSync();$('#lines').scrollTop=code.scrollTop;});addEventListener('resize',()=>{highlight();fit();});
function indent(){
  const text=code.value,lines=text.split('\n'),lead=l=>l.length-l.replace(/^[ \t]+/,'').length;
  const next=lines.map(l=>{const b=l.slice(lead(l));if(!b)return '';if(b.startsWith('ㅋㅋ'))return '   '+b;const s=b.split('~')[0].replace(/ㅋㅋ.*$/,'').trim();return (s==='나는 동현이냐?'||s==='동현이구나'?'':'  ')+b;});
  const {selectionStart:a,selectionEnd:b,selectionDirection:dir,scrollTop:y,scrollLeft:x}=code;
  const moved=p=>{let o=0,n=0;for(let i=0;i<lines.length;i++){const L=lines[i].length;if(p<=o+L){const c=p-o,ol=lead(lines[i]),nl=lead(next[i]);return n+Math.min(next[i].length,c<ol?nl:c-ol+nl);}o+=L+1;n+=next[i].length+1;}return n;};
  const value=next.join('\n'),na=moved(a),nb=moved(b);if(value===text&&na===a&&nb===b)return;if(value!==text)code.value=value;code.setSelectionRange(na,nb,dir);code.scrollTop=y;code.scrollLeft=x;
}
function codeChanged(e){if(!e?.isComposing)indent();const n=code.value.split('\n').length;$('#line-count').textContent=n+'줄';$('#lines').textContent=Array.from({length:n},(_,i)=>i+1).join('\n');highlight();autoPreview();}
code.addEventListener('compositionend',()=>codeChanged());
function codeLead(){const a=code.selectionStart,v=code.value,ls=v.lastIndexOf('\n',a-1)+1,le=v.indexOf('\n',ls);return {a,ls,lead:/^[ \t]*/.exec(v.slice(ls,le<0?v.length:le))[0].length};}
document.addEventListener('selectionchange',()=>{if(document.activeElement!==code||code.selectionStart!==code.selectionEnd)return;const {a,ls,lead}=codeLead();if(a-ls<lead)code.setSelectionRange(ls+lead,ls+lead);});
code.addEventListener('beforeinput',e=>{const {a,ls,lead}=codeLead();if(a!==code.selectionEnd)return;if(e.inputType==='deleteContentBackward'&&ls>0&&a>ls&&a-ls<=lead){e.preventDefault();code.setRangeText('',ls-1,a,'end');codeChanged();}});
code.oninput=codeChanged;
code.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();sortie();}});
function selectExample(){const ex=examples.find(e=>e.id===$('#example').value);code.value=ex.code;$('#example-note').textContent=ex.note;codeChanged();}
$('#example').onchange=selectExample;
$('#save').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([code.value+'\n'],{type:'text/plain;charset=utf-8'}));a.download='sortie.dh';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$('#open').onchange=async e=>{const f=e.target.files[0];if(!f)return;code.value=(await f.text()).replace(/\r/g,'').replace(/\n$/,'');codeChanged();e.target.value='';};
$('#run').onclick=()=>sortie();


/* ---------- 출전 규약: 첫 정수 적 규모(필수) · 둘째 시드 · 셋째 배경 색 ---------- */
const DEFAULT = { scale: 100, seed: 7, bg: 1 };
let cfg = { scale: num('scale', 100, 10, 100), seed: num('seed', 7, 1, 9999), bg: num('bg', 1, 1, 2) };
const NSTAGE = DS.STAGES.length, NPAPER = DS.PAPERS.length;
function parseSortie(out) {
  const tok = out.split(/\s+/).filter(Boolean).map(Number), c = { ...DEFAULT }, err = [];
  if (tok.length === 0) return { c, go: false, err: [] };
  const [sc, sd, bg] = tok, int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (!int(sc, 10, 100)) err.push(`첫 정수 ${sc}은(는) 적 규모가 아니다. 10~100만 된다.`); else c.scale = sc;
  if (!err.length && tok.length >= 2) { if (!int(sd, 1, 9999)) err.push(`둘째 정수 ${sd}은(는) 시드가 아니다. 1~9999만 된다.`); else c.seed = sd; }
  if (!err.length && tok.length >= 3) { if (!int(bg, 1, NPAPER)) err.push(`셋째 정수 ${bg}은(는) 배경 색 번호가 아니다. ${DS.PAPERS.map((p, i) => (i + 1) + ' ' + p.name).join(' · ')} 중 하나를 출력하자.`); else c.bg = bg; }
  if (!err.length && tok.length > 3) err.push(`정수가 ${tok.length}개 나왔다. 적 규모 · 시드 · 배경 색 세 개까지만 읽는다.`);
  return { c, go: !err.length, err };
}
const paperName = c => DS.PAPERS[c.bg - 1].name;
const scaled = (n, c) => Math.max(1, Math.round(n * c.scale / 100));
function sortieCard(c) {
  $('#sortie-card').innerHTML = [['적 규모', `${c.scale}%`], ['시드', `${c.seed}`], ['배경 색', `${c.bg} · ${paperName(c)}`], ['전장', DS.ORDER.map(id => DS.STAGES[id]).map(s => `${s.name} ${fmt(scaled(s.enemy, c))}${s.unit}`).join(' · ')], ['전투장비', DS.WEAPONS.map(w => w.name).join(' · ')], ['조작', '방향키 · X 주무장 · Z 부무장 · C 전환 · Shift 특수']].map(([a, b]) => `<div><span>${a}</span><strong>${b}</strong></div>`).join('');
  $('#stamp-mode').innerHTML = `적 규모 ${c.scale}% <span>시드 ${c.seed}</span>`;
}
function result(text, kind) { const r = $('#result'); r.textContent = text; r.dataset.kind = kind || ''; }
function status(t, kind) { const s = $('#status'); s.textContent = t; s.dataset.kind = kind || ''; }
function readyLabels() { $('#day').textContent = '출전 준비'; $('#turn-badge').textContent = `적 규모 ${cfg.scale}% · 시드 ${cfg.seed}`; $('#tile-info').textContent = `출전한 뒤 판 위에서 전장과 전투장비를 고른다. 종이는 ${paperName(cfg)}.`; $('#hint').innerHTML = ''; }
let previewT = 0;
function autoPreview() { clearTimeout(previewT); previewT = setTimeout(() => { if (A.live || A.auto) return;   /* 자동 시험(?auto=1)에서는 주소로 준 값을 그대로 쓴다 */ try { const r = Donghyun.run(code.value, { maxSteps: 300000 }); const p = parseSortie(r.output); if (!p.err.length && p.go) { cfg = p.c; sortieCard(cfg); readyLabels(); } } catch (e) { } }, 250); }
function sortie() {
  if (A.live || A.scr === 'load') return;
  let out;
  try { const r = Donghyun.run(code.value, { maxSteps: 300000 }); out = r.output; }
  catch (e) { result(`동현랭 오류${e.line ? ` (${e.line}줄)` : ''}: ${e.message}`, 'error'); status('동현랭 오류', 'error'); return; }
  const p = parseSortie(out);
  if (p.err.length) { result('출전 규약 오류: ' + p.err[0], 'error'); status('출전 규약 오류', 'error'); return; }
  if (!p.go) { result('정수가 하나도 출력되지 않았다. 첫 정수로 적 규모(10~100)를 출력해야 나선다.', 'error'); status('출전 규약 오류', 'error'); return; }
  cfg = p.c; sortieCard(cfg); go();
}

/* ---------- 준비: 그림을 조금씩 미리 그려 둔다 ---------- */
const WARM = DS.WARM;
function warm(then) {
  const t0 = performance.now();
  while (A.loadI < WARM.length && performance.now() - t0 < 24) DS.ART.get(WARM[A.loadI++]);
  draw();
  if (A.loadI < WARM.length) { setTimeout(() => warm(then), 0); return; }
  setTimeout(() => { then(); last = 0; if (tab === 'rules') foeCards(); }, 0);
}
/* 종이 색을 바꾼다. 바뀌면 그림을 모두 새로 그린다 */
function setPaper(bg, then) {
  if (!DS.setPaper(bg - 1)) { then(); return; }
  DS.ART.clear(); if (R.paper) R.paper.width = R.paper.height = 0;
  R.paper = DS.makePaper(W * S, H * S, 11); document.documentElement.style.setProperty('--ds-paper', DS.PAPERS[DS.paperIdx].css);
  A.scr = 'load'; A.loadI = 0; setTimeout(() => warm(then), 0);
}
function later(fn) { A.scr = 'prep'; A.prep = 0; A.prepFn = fn; }

/* ---------- 시작·종료 ---------- */
const hintOf = w => w.keys.filter(q => q[0] !== '방향키').map(q => `<span><kbd>${q[0]}</kbd>${q[1]}</span>`).join('') + '<span><kbd>↵</kbd>메뉴</span>';
const HINT_PICK = '<span><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd>고르기</span><span><kbd>X</kbd>정하기</span><span><kbd>Z</kbd>뒤로</span>';
const inGame = () => A.scr === 'game' && !!A.g && A.g.mode === 'play';
const picking = () => A.scr === 'pickS' || A.scr === 'pickW';
function liveUI() { $('#setup-panel').hidden = true; $('#hud').hidden = false; $('#board-wrap').classList.add('live'); $('#touchpad').classList.add('on'); $('#full').disabled = false; fit(); $('#board-wrap').focus({ preventScroll: true }); }
function padLabels(w) {      // 화면 버튼의 작은 글씨를 고른 전투장비에 맞춘다
  const off = !!(w && A.g && A.g.P.off), set = (id, t) => { const el = document.querySelector(id + ' small'); if (el && el.textContent !== t) el.textContent = t; };
  set('#b-a', !w ? '정하기' : off ? (A.g.L.shipGun ? '함포' : A.g.P.ffg ? '해룡' : '유도탄') : ['155mm', '120mm', '함포', '기관포', '로켓', '박격포', '함포', '30mm'][A.g.wi]);
  set('#b-b', !w ? '뒤로' : off ? '쉼' : ['기관총', '기관총', '팰렁스', '로켓', '유도탄', '기관총', '해성', '탄막'][A.g.wi]);
  set('#b-sel', !w ? '쉼' : off ? (A.g.P.ffg ? '해룡' : '유도탄') : ['조준', '지능탄', '조준', '천검', '조준', '조준', '조준', '겨눔'][A.g.wi]);
}
/* 출전 준비 화면 뒤에서는 전장마다 추천 전투장비가 자동 조종으로 싸운다. 작은 규모로 돌린다 */
function demoStart() { const i = A.demoI % NSTAGE; A.demo = new DS.Game({ stage: i, weapon: DS.STAGES[i].rec[0], seed: cfg.seed + A.demoI, scale: 12, demo: true, god: true }); R.prepare(A.demo); }
function toPick(sel) {
  A.g = null; A.scr = 'pickS'; A.t = 0; IN.clear(); padLabels(null);
  A.sel = sel == null ? Math.max(0, DS.ORDER.findIndex(id => !A.done[id])) : DS.ORDER.indexOf(sel);      // 고르기 칸은 놓인 차례, 전장 번호는 그대로
  $('#day').textContent = '전장 고르기'; $('#turn-badge').textContent = `적 규모 ${cfg.scale}% · 시드 ${cfg.seed}`; $('#tile-info').textContent = '싸울 전장을 고른다. 두 번 누르거나 X로 정한다.'; $('#hint').innerHTML = HINT_PICK; status('전장 고르기'); hud();
}
function go() {                       // 출전: 종이 색을 맞추고 전장 고르기로
  A.live = true; A.g = null; A.demo = null; closeMenu(); SFX.unlock(); IN.clear();
  liveUI(); if (!A.auto) $('#board-wrap').scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  $('#log').innerHTML = ''; log(`출전. 적 규모 ${cfg.scale}%, 시드 ${cfg.seed}, ${paperName(cfg)} 종이.`);
  result('출전했다.');
  setPaper(cfg.bg, () => later(() => { toPick(); if (A.auto) { A.si = num('stage', 1, 1, NSTAGE) - 1; A.wi = Q.get('weapon') ? num('weapon', 1, 1, DS.WEAPONS.length) - 1 : DS.STAGES[A.si].rec[0]; battle(); } }));
}
function battle(state) {              // 고른 전장과 전투장비로 싸움을 연다
  A.scr = 'prep'; A.prep = 0; status('전장을 그리는 중');
  A.prepFn = () => {
    const g = state ? DS.Game.load(state, { sfx: SFX.play, god: A.god }) : new DS.Game({ stage: A.si, weapon: A.wi, seed: cfg.seed, scale: cfg.scale, sfx: SFX.play, god: A.god });
    A.si = g.stage; A.wi = g.wi; R.prepare(g); A.g = g; A.scr = 'game'; A.t = 0; A.logN = 0; A.ended = false; A.feteAt = 0; padLabels(g.W);
    log(`${g.S.name}. ${g.S.foe} ${fmt(g.eTotal)}${g.S.unit}, 아군 ${fmt(g.aTotal)}${g.S.unit}. ${g.W.name}${DS.josa(g.W.name, '으로', '로')} 나선다.`);
    $('#tile-info').textContent = g.S.note; $('#hint').innerHTML = hintOf(g.W); status('진행 중'); hud();
    if (A.auto) { g.mode = 'play'; g.modeT = 0; }
  };
}
/* 열 전장을 모두 이긴 축하: 팡파르(약 10초)와 꽃비. 결과 화면을 떠나면 함께 멈춘다. 소리를 꺼 두어도 꽃비는 내린다 */
function fete(g) { if (!SFX.pomp()) SFX.play('clear'); DHPETALS.start($('.board-stage.ds-board'), { dur: 10.4, alive: () => A.g === g && g.mode === 'win', cut: () => SFX.stop() }); }
function feteOff() { DHPETALS.stop(); SFX.stop(); }
function backToSetup() {
  feteOff();
  A.g = null; A.live = false; A.turn = 0; closeMenu(); IN.clear();
  $('#setup-panel').hidden = false; $('#hud').hidden = true; $('#board-wrap').classList.remove('live'); $('#touchpad').classList.remove('on'); exitFull(); $('#full').disabled = true;
  later(() => { A.demoI++; demoStart(); A.scr = 'ready'; A.t = 0; });
  readyLabels(); status('출전 준비'); result('다시 나서려면 코드를 고치거나 그대로 출전을 누르자.'); renderSlotList(); fit();
}
$('#concede').onclick = () => { if (!A.live || A.scr === 'load' || A.scr === 'prep') return; if (inGame()) confirmMenu('포기하고 출전 준비로 돌아갈까?', [['포기한다', backToSetup], ['계속 싸운다', () => { }]]); else if (!menu) backToSetup(); };

/* ---------- 옆 칸: 정보·기록 ---------- */
function log(t) { const li = document.createElement('li'); li.textContent = t; const l = $('#log'); l.prepend(li); while (l.children.length > 40) l.lastChild.remove(); }
let hudText = '';
function hud() {
  const g = A.g; let rows;
  if (!g) rows = [['적 규모', cfg.scale + '%'], ['시드', cfg.seed], ['종이', paperName(cfg)], ['지킨 전장', DS.ORDER.filter(id => A.done[id]).map(id => DS.STAGES[id].name).join(' · ') || '아직 없다']];
  else {
    const s = g.stats(), u = g.S.unit;
    rows = [['전장', `${g.S.name} · ${g.S.year} · ${g.S.battle}`], ['전투장비', g.W.name], ['남은 적', `${fmt(s.left)} / ${fmt(s.total)}${u}`], ['내가 물리친 적', `${fmt(s.kills)}${u} (${Math.round(s.share * 100)}%)`], ['아군이 물리친 적', `${fmt(s.aKills)}${u}`], ['달아난 적', `${fmt(s.fled)}${u}`], ['아군', `${fmt(s.ally)} / ${fmt(s.ally0)}${u}`], [g.S.keepName, Math.round(s.keep * 100) + '%'], ['내 포화에 쓰러진 아군', `${fmt(s.ff)}${u}`], ['시간', `${(s.sec / 60) | 0}분 ${s.sec % 60}초`]];
  }
  const html = rows.map(([a, b]) => `<div><span>${a}</span><strong>${esc(b)}</strong></div>`).join('');
  if (html !== hudText) { hudText = html; $('#info-card').innerHTML = html; }
  if (g) { const d = `${g.S.name} · ${g.W.short}`, b = `적 ${fmt(g.eField + g.eRes)}${g.S.unit} · ${g.S.keepName} ${Math.round(g.keepFrac() * 100)}%`; if ($('#day').textContent !== d) $('#day').textContent = d; if ($('#turn-badge').textContent !== b) $('#turn-badge').textContent = b; padLabels(g.W); }
}
/* 전투에서 일어난 일을 기록으로 옮긴다 */
function observe() {
  const g = A.g; while (A.logN < g.logs.length) log(g.logs[A.logN++]);
  if (!A.ended && (g.mode === 'win' || g.mode === 'lose')) {
    A.ended = true; const s = g.stats(), u = g.S.unit;
    log(`${g.mode === 'win' ? '승리' : '패배'}. 내가 물리친 적 ${fmt(s.kills)}${u}(${Math.round(s.share * 100)}%), 아군이 물리친 적 ${fmt(s.aKills)}${u}, 남은 아군 ${fmt(s.ally)}${u}.`);
    status(g.mode === 'win' ? '승리' : '패배', g.mode === 'win' ? '' : 'error'); $('#hint').innerHTML = '<span><kbd>X</kbd>전장 고르기로</span>';
    if (g.mode === 'win' && !A.god) { const all0 = A.done.every(Boolean); A.done[g.stage] = true; keepDone(); if (!all0 && A.done.every(Boolean)) { A.feteAt = 130; log('열 전장을 모두 지켰다.'); } }
  }
}

/* ---------- 메뉴(일시정지) ---------- */
function openMenu(title, items, onCancel) { menu = { title, items: items.map(it => Array.isArray(it) ? { label: it[0], fn: it[1] } : it), onCancel }; menu.i = Math.max(0, menu.items.findIndex(it => !it.off)); drawMenu(); IN.clear(); const el = document.activeElement; if (el && el.tagName === 'BUTTON') el.blur(); }
function drawMenu() { const m = $('#menu'); if (!menu) { m.hidden = true; return; } m.hidden = false; m.className = 'game-menu center'; m.innerHTML = (menu.title ? `<h4>${esc(menu.title)}</h4>` : '') + menu.items.map((it, i) => `<div class="mi ${i === menu.i ? 'sel' : ''} ${it.off ? 'off' : ''}" role="menuitem" data-i="${i}"><span>${esc(it.label)}</span>${it.note ? `<small>${esc(it.note)}</small>` : ''}</div>`).join(''); m.querySelectorAll('.mi').forEach(el => el.onclick = e => { e.stopPropagation(); menu.i = +el.dataset.i; pickMenu(); }); const s = m.querySelector('.sel'); if (s) s.scrollIntoView({ block: 'nearest' }); }
function closeMenu() { menu = null; $('#menu').hidden = true; last = 0; }
function cancelMenu() { const c = menu && menu.onCancel; closeMenu(); if (c) c(); }
function pickMenu() { const it = menu.items[menu.i]; if (!it || it.off) return; closeMenu(); SFX.play('ok'); it.fn(); }
function confirmMenu(q, opts, back) { openMenu(q, opts.map(([label, fn]) => ({ label, fn })), back); }
function pickMenu0() { openMenu(A.scr === 'pickW' ? '전투장비 고르기' : '전장 고르기', [['계속 고른다', () => { }], [SFX.muted ? '소리 켜기' : '소리 끄기', () => { setSound(SFX.muted); pickMenu0(); }], ['불러오기', loadMenu], ['출전 준비로', backToSetup]]); }
function mainMenu() {
  if (!inGame()) { if (picking()) pickMenu0(); return; }
  openMenu('잠시 멈춤', [['계속 싸운다', () => { }], [SFX.muted ? '소리 켜기' : '소리 끄기', () => { setSound(SFX.muted); mainMenu(); }], ['저장', saveMenu], ['불러오기', loadMenu], ['전장 고르기로', () => confirmMenu('이 싸움을 그만두고 전장을 다시 고를까?', [['그만둔다', () => toPick(A.si)], ['계속 싸운다', () => { }]], mainMenu)], ['포기하고 출전 준비로', () => confirmMenu('포기하고 출전 준비로 돌아갈까?', [['포기한다', backToSetup], ['계속 싸운다', () => { }]], mainMenu)]]);
}
function menuKey(k) {                 // up · down · ok · back
  if (!menu) return;
  if (k === 'up' || k === 'down') { const n = menu.items.length; menu.i = (menu.i + (k === 'up' ? -1 : 1) + n) % n; SFX.play('tick'); drawMenu(); }
  else if (k === 'ok') pickMenu(); else if (k === 'back') cancelMenu();
}
const MENUKEY = { ArrowUp: 'up', ArrowDown: 'down', KeyX: 'ok', Space: 'ok', Enter: 'ok', NumpadEnter: 'ok', KeyZ: 'back', Escape: 'back', KeyP: 'back' };
document.addEventListener('keydown', e => {          // 메뉴가 떠 있는 동안은 키를 여기서 받는다 (파일 고르기 창은 키를 누른 그 자리에서 열어야 한다)
  if (!menu || tab !== 'play' || e.metaKey || e.ctrlKey || e.altKey || typing()) return;
  const k = MENUKEY[e.code]; if (!k) return;
  e.preventDefault(); e.stopPropagation(); if (e.repeat && k !== 'up' && k !== 'down') return; menuKey(k);
});
/* 어깨 버튼: R=X키(주무장) · L=Z키(부무장) · ZL·ZR=Shift키(특수). 네 버튼과 +, −, 십자, 왼 스틱은 시리즈 공통 그대로다 */
GP.start({ hint: 'A·R 주무장 · B·L 부무장 · X·Y 전환 · ZL·ZR 특수 · + 메뉴', buttons: { 4: 'z', 5: 'x', 6: 'shift', 7: 'shift' }, status: t => status(t),
  down(k) { if (menu) { if (tab === 'play') menuKey(k === 'x' || k === 'enter' ? 'ok' : k === 'z' ? 'back' : k); return; } IN.padDown(k); }, up(k) { IN.padUp(k); } });


/* ---------- 저장·불러오기: 브라우저 칸 3개 + .dhsave 파일. 싸움의 조건(전장·전투장비·시드·규모)을 남긴다 ---------- */
const SAVE_FORMAT = 'donghyunret-save', SAVE_VERSION = 1, SLOT_KEY = n => 'donghyunret:slot' + n, SLOTS = 3;
function snapshot() {
  const g = A.g; if (!g || !inGame()) throw new Error('지금은 저장할 수 없다.');
  const logs = [...$('#log').children].reverse().map(li => li.textContent);
  return { format: SAVE_FORMAT, version: SAVE_VERSION, savedAt: new Date().toISOString(), summary: { stage: DS.ORDER.indexOf(g.stage) + 1, stageName: g.S.name, weapon: g.W.short, scale: g.scale, seed: g.seed }, cfg: { ...cfg }, done: A.done.slice(), state: g.save(), logs };
}
function restore(data) {
  if (!data || data.format !== SAVE_FORMAT) throw new Error('동현맅 저장 파일이 아니다.');
  if (data.version !== SAVE_VERSION) throw new Error('지원하지 않는 저장 형식 버전이다(' + data.version + ').');
  const s = data.state; if (!s || !DS.STAGES[s.stage] || !DS.WEAPONS[s.weapon]) throw new Error('저장한 싸움의 조건을 읽을 수 없다.');      // 맞지 않으면 여기서 멈춘다. 지금 싸움은 그대로 남는다
  const c = data.cfg || {}, int = (v, lo, hi, d) => Number.isInteger(v) && v >= lo && v <= hi ? v : d;
  cfg = { scale: int(s.scale, 10, 100, 100), seed: int(s.seed, 1, 9999, 7), bg: int(c.bg, 1, NPAPER, 1) };
  if (Array.isArray(data.done)) { data.done.forEach((v, i) => { if (v && i < NSTAGE) A.done[i] = true; }); keepDone(); }
  feteOff();
  const fresh = !A.live;
  A.g = null; A.demo = null; A.live = true; A.turn = 0; closeMenu(); SFX.unlock(); IN.clear(); sortieCard(cfg); liveUI();
  if (fresh && !A.auto) $('#board-wrap').scrollIntoView({ block: 'nearest', behavior: 'auto' });      // 불러오기 영역은 판에서 멀다. 곧바로 판으로 옮긴다
  const l = $('#log'); l.innerHTML = ''; for (const t of (Array.isArray(data.logs) ? data.logs : []).slice(-38)) log(String(t).slice(0, 200));
  status('불러오는 중');
  setPaper(cfg.bg, () => { log('저장한 싸움을 불러왔다. 처음부터 다시 연다.'); battle({ stage: s.stage, weapon: s.weapon, seed: cfg.seed, scale: cfg.scale }); });
}
function readSlot(n) { try { const t = localStorage.getItem(SLOT_KEY(n)); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function slotNote(d) { if (!d || !d.summary) return '비어 있음'; const t = new Date(d.savedAt), pad = v => String(v).padStart(2, '0'), s = d.summary; return `${s.stageName} · ${s.weapon} · 규모 ${s.scale}% · 시드 ${s.seed} · ${t.getMonth() + 1}/${t.getDate()} ${pad(t.getHours())}:${pad(t.getMinutes())}`; }
function toast(t, kind) { log(t); status(t, kind); }
function saveToSlot(n) { let d; try { d = snapshot(); } catch (e) { toast(e.message); return; } try { localStorage.setItem(SLOT_KEY(n), JSON.stringify(d)); toast(`브라우저 칸 ${n}에 저장했다.`); renderSlotList(); } catch (e) { toast('브라우저 저장에 실패했다. 파일로 내려받아 저장하자.'); } }
function deleteSlot(n) { try { localStorage.removeItem(SLOT_KEY(n)); } catch (e) { } renderSlotList(); }
function saveToFile() { let d; try { d = snapshot(); } catch (e) { toast(e.message); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' })); a.download = `donghyunret-${DS.STAGES[d.state.stage].key}-${DS.WEAPONS[d.state.weapon].key}-seed${d.summary.seed}.dhsave`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast('저장 파일을 내려받았다.'); }
function saveMenu() {
  const items = [];
  for (let n = 1; n <= SLOTS; n++) { const d = readSlot(n); items.push({ label: `브라우저 칸 ${n}`, note: slotNote(d), fn: () => { if (d) confirmMenu(`칸 ${n}에 덮어쓸까?`, [['덮어쓴다', () => { saveToSlot(n); mainMenu(); }], ['그만둔다', saveMenu]], saveMenu); else { saveToSlot(n); mainMenu(); } } }); }
  items.push({ label: '파일로 내려받기', note: '.dhsave', fn: () => { saveToFile(); mainMenu(); } });
  items.push({ label: '브라우저 칸 지우기', note: '', off: !Array.from({ length: SLOTS }, (_, i) => readSlot(i + 1)).some(Boolean), fn: deleteMenu });
  openMenu('저장', items, mainMenu);
}
function deleteMenu() {
  const items = [];
  for (let n = 1; n <= SLOTS; n++) { const d = readSlot(n); items.push({ label: `브라우저 칸 ${n}`, note: slotNote(d), off: !d, fn: () => confirmMenu(`칸 ${n}${n === 2 ? '를' : '을'} 지울까? 되돌릴 수 없다.`, [['지운다', () => { deleteSlot(n); toast(`브라우저 칸 ${n}${n === 2 ? '를' : '을'} 지웠다.`); deleteMenu(); }], ['그만둔다', deleteMenu]], deleteMenu) }); }
  openMenu('지울 칸', items, saveMenu);
}
function loadFrom(d) { try { restore(d); } catch (e) { const msg = '불러오기 실패: ' + e.message; if (A.live) { toast(msg, 'error'); if (inGame() && !menu) mainMenu(); } else { result(msg, 'error'); status('불러오기 실패', 'error'); } } }
function loadMenu() {
  const items = [];
  for (let n = 1; n <= SLOTS; n++) { const d = readSlot(n); items.push({ label: `브라우저 칸 ${n}`, note: slotNote(d), off: !d, fn: () => confirmMenu('지금 싸움을 버리고 불러올까?', [['불러온다', () => loadFrom(readSlot(n))], ['그만둔다', loadMenu]], loadMenu) }); }
  items.push({ label: '파일에서 불러오기', note: '.dhsave', fn: () => { mainMenu(); $('#load-file').click(); } });
  openMenu('불러오기', items, mainMenu);
}
$('#load-file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (A.scr === 'load' || A.scr === 'prep') return; let d = null; try { d = JSON.parse(await f.text()); } catch (err) { } loadFrom(d); };
$('#load-file-setup').onchange = $('#load-file').onchange;
document.querySelector('.load-head label').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#load-file-setup').click(); } });
function renderSlotList() {
  const box = $('#slot-list'); box.innerHTML = '';
  for (let n = 1; n <= SLOTS; n++) {
    const d = readSlot(n), b = document.createElement('button'); b.className = 'slot-btn'; b.disabled = !d;
    b.innerHTML = `<b>칸 ${n}</b><span>${esc(slotNote(d))}</span>`;
    b.onclick = () => { if (A.scr === 'load' || A.scr === 'prep') return; loadFrom(readSlot(n)); };
    const row = document.createElement('div'); row.className = 'slot-row'; row.append(b);
    if (d) {
      const x = document.createElement('button'); x.className = 'slot-del'; x.type = 'button'; x.textContent = '지우기'; x.setAttribute('aria-label', `칸 ${n} 지우기`);
      let t = 0; x.onclick = () => { if (!x.classList.contains('armed')) { x.classList.add('armed'); x.textContent = '정말 지운다'; t = setTimeout(() => { x.classList.remove('armed'); x.textContent = '지우기'; }, 4000); return; } clearTimeout(t); deleteSlot(n); status(`브라우저 칸 ${n}${n === 2 ? '를' : '을'} 지웠다.`); };
      row.append(x);
    }
    box.append(row);
  }
}

/* ---------- 화면 크기 ---------- */
function fit() {
  const full = $('#stage-full'), ratio = canvas.width / canvas.height, h = el => el && el.offsetHeight || 0;
  if (full.classList.contains('fs')) {
    const side = full.classList.contains('side'), cs = getComputedStyle(full);
    let aw = full.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ah = full.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (!side) { const tp = $('#touchpad'); ah -= h(full.querySelector('.board-top')) + h(full.querySelector('.board-bottom')) + (getComputedStyle(tp).display === 'none' ? 0 : h(tp) + 10) + 30; }
    canvas.style.width = Math.floor(Math.max(120, Math.min(aw, ah * ratio))) + 'px';
    // 가로 휴대폰: 겹쳐 놓은 버튼에 계기판 글자가 가리지 않게 안쪽으로 모은다
    R.inset = 0;
    if (side && $('#touchpad').classList.contains('on')) {
      const c = canvas.getBoundingClientRect(), d = $('#dpad').getBoundingClientRect(), b = $('.pad-btns').getBoundingClientRect();
      if (c.width > 0 && d.width > 0) { R.inset = Math.max(0, Math.min(112, Math.ceil(Math.max(d.right - c.left, c.right - b.left) / c.width * W) + 3)); const x = $('#exit-full').getBoundingClientRect(); R.insetTop = x.width > 0 ? Math.max(0, Math.min(190, Math.ceil((c.right - x.left) / c.width * W) + 4)) : 78; }
    }
    return;
  }
  R.inset = 0;
  const wrap = $('#board-wrap'), cs = getComputedStyle(wrap), w = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); if (!(w > 0)) return;
  const padOff = getComputedStyle($('#touchpad')).display === 'none', maxH = Math.max(200, innerHeight - 130 - (padOff ? Math.max(0, h(wrap.querySelector('.board-bottom')) - 22) : 0));     // 판 아래 안내 줄이 여러 줄로 늘면 그만큼 판을 줄여 창 안에 둔다 (화면 버튼이 판 아래에 붙는 기기는 그대로)
  canvas.style.width = Math.floor(Math.min(w, maxH * ratio)) + 'px';
}
/* 판을 창 안으로: 전체 화면을 닫은 뒤와 판 아래 안내 줄 높이가 바뀐 때 */
function keepInView() { if (isFull() || tab !== 'play' || !A.live) return; $('#board-wrap').scrollIntoView({ block: 'nearest', behavior: 'auto' }); }
function boardSeen() { const r = $('#board-wrap').getBoundingClientRect(); return r.height > 0 && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > r.height * 0.6; }

/* 자동 조종(출전 준비 화면의 시범과 시험용)은 game.js의 DS.autoPilot이다 */
const autoPilot = DS.autoPilot;

/* ---------- 고르기(캔버스 화면) ---------- */
function pick(n, horiz, rects, twoTap, cols) {   // 돌려주는 값: 정한 번호 또는 -1 (cols: 여러 줄로 놓았을 때 한 줄의 칸 수)
  let s = A.sel;
  if (horiz ? inp.ml : inp.mu) s = (s + n - 1) % n;
  if (horiz ? inp.mr : inp.md) s = (s + 1) % n;
  if (cols && (inp.mu || inp.md)) { const rows = Math.ceil(n / cols), r1 = (((A.sel / cols) | 0) + (inp.md ? 1 : rows - 1)) % rows; s = Math.min(n - 1, r1 * cols + A.sel % cols); }      // 위아래: 같은 칸의 다른 줄로
  if (s !== A.sel) { A.sel = s; SFX.play('tick'); }
  if (inp.tap) for (let i = 0; i < n; i++) { const r = rects[i]; if (inp.tap.x >= r[0] && inp.tap.x <= r[0] + r[2] && inp.tap.y >= r[1] && inp.tap.y <= r[1] + r[3]) { if (twoTap && A.sel !== i) { A.sel = i; SFX.play('tick'); return -1; } A.sel = i; SFX.play('ok'); return i; } }
  if (inp.ok) { SFX.play('ok'); return A.sel; }
  return -1;
}

/* ---------- 한 틱 ---------- */
function step() {
  A.t++;
  if (inp.bigEdge && A.live) $('#full').click();
  if (menu) { if (inp.pauseEdge) cancelMenu(); IN.endStep(); return; }
  if (A.scr === 'prep') { if (++A.prep === 3) { const f = A.prepFn; A.prepFn = null; f(); } }
  else if (A.scr === 'ready') { const d = A.demo; if (d) { if ((d.mode !== 'play' && d.modeT > 300) || d.t > 5400) { A.demoI++; demoStart(); } else { d.update(autoPilot(d)); R.pump(d); } } }
  else if (A.scr === 'pickS') {
    if (inp.back && !inp.ok) { SFX.play('tick'); backToSetup(); }      // 고르기의 첫 화면에서 뒤로 가면 출전 준비 화면이다
    else if (inp.pauseEdge && !inp.ok) pickMenu0();
    else { const c = pick(NSTAGE, true, A.rects, true, DS.STAGE_COLS); if (c >= 0) { A.si = DS.ORDER[c]; A.scr = 'pickW'; A.sel = DS.STAGES[A.si].rec[0]; A.t = 0; $('#day').textContent = '전투장비 고르기'; $('#tile-info').textContent = DS.STAGES[A.si].note; status('전투장비 고르기'); } }
  }
  else if (A.scr === 'pickW') {
    if (inp.back && !inp.ok) { SFX.play('tick'); A.scr = 'pickS'; A.sel = DS.ORDER.indexOf(A.si); A.t = 0; $('#day').textContent = '전장 고르기'; $('#tile-info').textContent = '싸울 전장을 고른다. 두 번 누르거나 X로 정한다.'; status('전장 고르기'); }
    else if (inp.pauseEdge && !inp.ok) pickMenu0();
    else { const c = pick(DS.WEAPONS.length, true, A.rects, true, DS.WEAPON_COLS); if (c >= 0) { A.wi = c; battle(); } }
  }
  else if (A.scr === 'game') stepGame();
  IN.endStep();
}
function stepGame() {
  const g = A.g;
  R.pump(g);
  if (g.mode === 'win' || g.mode === 'lose') {
    g.update(inp); observe();
    if (A.feteAt && g.mode === 'win' && g.modeT === A.feteAt) { A.feteAt = 0; fete(g); }
    if (g.modeT > 230 && (inp.ok || inp.tap) && !A.auto) { feteOff(); toPick(g.mode === 'win' ? undefined : A.si); return; }
    if (g.t % 12 === 0) hud(); return;
  }
  if (inp.pauseEdge && g.mode === 'play' && !A.auto) { mainMenu(); return; }
  if (DS.touch && inp.tap && g.mode === 'play' && g.P.ship && !A.auto) inp.spEdge = true;      // 손가락: 함은 전장을 누르면 유도탄을 쏜다
  if (A.auto) g.update(autoPilot(g)); else g.update(inp);
  observe(); if (g.t % 12 === 0) hud();
}

/* ---------- 그리기 ---------- */
const T = (s, x, y, px, al, a, w) => R.text(s, x, y, px, al || 'center', a, w);
function draw() {
  const t = A.t, g = A.g;
  if (A.scr === 'load' || A.scr === 'prep') {
    R.draw(null); T(A.scr === 'prep' && A.live ? '전장을 그리는 중' : '연필 깎는 중', W / 2, H / 2 - 6, 16);
    if (A.scr === 'load') { const k = A.loadI / WARM.length; R.bar(W / 2 - 50, H / 2 + 12, 100, 3, k); }
    return;
  }
  if (A.scr === 'ready') {
    R.draw(A.demo, true); R.wash(0.34);
    R.title(W / 2, 45, 118); T('역사적 응징의 연필 전쟁', W / 2, 90, 14, 'center', 0.9);
    R.box(104, 102, 192, 42, 3, 0.6, 0.6, 0.8);
    T(`적 규모 ${cfg.scale}% · 시드 ${cfg.seed}`, W / 2, 115, 12.5);
    T(`전장 열 · 전투장비 여덟 · ${paperName(cfg)}`, W / 2, 132, 9.5, 'center', 0.85);
    if (A.demo) T(A.demo.S.name + ' · ' + A.demo.W.name, 6, DS.VH - 8, 8.5, 'left', 0.8);
    R.stroke([[2, DS.VH + 0.4], [130, DS.VH + 0.9], [270, DS.VH + 0.2], [W - 2, DS.VH + 0.7]], 0.9, 0.85);
    if (((t / 32) | 0) % 2 === 0) T('출전을 누르면 전장을 고른다', W / 2, DS.VH + 10.5, 11.5);
    return;
  }
  if (A.scr === 'pickS') { A.rects = R.menuStage(A.sel, t, A.done); if (menu) R.wash(0.38); return; }
  if (A.scr === 'pickW') { A.rects = R.menuWeapon(A.si, A.sel, t); if (menu) R.wash(0.38); return; }
  R.draw(g);
  if (menu) R.wash(0.38);
}

/* ---------- 돌리기: 1초에 60틱 ---------- */
let fN = 0, fT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (A.scr === 'load') return;
  if (!last) { last = now; }
  let dt = now - last; last = now;
  if (dt > 100) dt = 100;
  if (Math.abs(dt - STEP) < 2.2) dt = STEP; else if (Math.abs(dt - STEP / 2) < 1.2) dt = STEP / 2;     // 주사율에 맞춰 떨림을 줄인다
  IN.frame();
  if (!A.manual) {
    acc += dt; let n = 0; const t0 = performance.now();
    while (acc >= STEP - 0.01 && n < 3) { step(); acc -= STEP; n++; if (A.scr === 'load') { acc = 0; return; } }
    if (n) A.st.step = A.st.step * 0.95 + (performance.now() - t0) / n * 0.05;
  }
  const t1 = performance.now(); draw(); A.st.draw = A.st.draw * 0.95 + (performance.now() - t1) * 0.05;
  if (A.debug) {
    fN++; if (now - fT > 500) { A.st.fps = fN * 1000 / (now - fT); fN = 0; fT = now; const g = A.g, el = $('#dbg'); if (el) el.textContent = A.st.fps.toFixed(0) + ' fps · 틱 ' + A.st.step.toFixed(2) + 'ms · 그리기 ' + A.st.draw.toFixed(2) + 'ms' + (g ? ' · 병사 ' + g.n + ' · 탄 ' + g.pr.length + ' · 효과 ' + g.fx.length : ''); }
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { IN.clear(); if (inGame() && !A.auto && !menu) mainMenu(); } last = 0; });   /* 다른 탭을 보는 동안 멈추고, 돌아오면 멈춤 메뉴가 떠 있다 */
window.addEventListener('blur', () => { if (inGame() && !A.auto && !menu) mainMenu(); });

/* ---------- 시험용 연결 ---------- */
window.render_game_to_text = () => JSON.stringify({ screen: A.scr, live: A.live, sel: A.sel, stage: A.si + 1, weapon: A.wi + 1, cfg, done: A.done, paper: DS.PAPERS[DS.paperIdx].name, paused: !!menu, menu: menu ? { title: menu.title, items: menu.items.map(it => it.label), i: menu.i } : null, muted: SFX.muted, petals: DHPETALS.on, coords: 'x는 왼쪽에서 오른쪽, y는 위에서 아래. 화면 400×225칸, 전장은 그보다 넓다', game: A.g ? A.g.text() : null });
window.advanceTime = ms => { A.manual = true; const n = Math.max(1, Math.round(ms / STEP)); for (let i = 0; i < n; i++) { if (A.scr === 'load') break; IN.frame(); step(); } if (A.scr !== 'load') draw(); return n; };
window.__donghyunret = { A, get cfg() { return cfg; }, set cfg(c) { cfg = c; sortieCard(cfg); }, get menu() { return menu; }, parseSortie, sortie, go, battle, toPick, snapshot, restore, loadFrom, readSlot, saveToSlot, mainMenu, menuKey, closeMenu, backToSetup, fit, fete, feteOff, autoPilot, get petals() { return DHPETALS; } };

if (A.debug) { const d = $('#dbg'); if (d) d.hidden = false; }
selectExample(); sortieCard(cfg); readyLabels(); renderSlotList(); fit();

/* ---------- 전체 화면(동현램과 같은 규칙) ---------- */
const stageFull=$('#stage-full');
const fullEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
const canNativeFull=!!((document.fullscreenEnabled||document.webkitFullscreenEnabled)&&(stageFull.requestFullscreen||stageFull.webkitRequestFullscreen));
const isPseudo=()=>stageFull.classList.contains('pseudo-full');
const isFull=()=>fullEl()===stageFull||isPseudo();
const SIDE_MQ=matchMedia('(orientation: landscape) and (pointer: coarse)');
function setPseudo(on){ stageFull.classList.toggle('pseudo-full',on); document.documentElement.classList.toggle('pseudo-full-on',on); onFull(); }
/* 브라우저 전체 화면에서 Esc는 브라우저가 먼저 받아 전체 화면을 닫고 쪽에는 넘기지 않는다(Safari · Firefox · Chrome).
   메뉴를 열려고 누른 Esc에 게임이 멈추지 않은 채 화면만 작아지지 않도록, 닫기 버튼이나 F가 아닌 길로 닫혔으면 메뉴를 연다. */
let wasNative=false, leaving=false;
function exitFull(){ if(isPseudo()) return setPseudo(false); if(fullEl()===stageFull){ leaving=true; (document.exitFullscreen||document.webkitExitFullscreen||(()=>{})).call(document); } }
let hintTimer=0;
let wasOn=false;
function onFull(){ const on=isFull(), native=fullEl()===stageFull, left=wasOn&&!on; wasOn=on;
  if(wasNative&&!native){ if(!leaving&&tab==='play'&&inGame()&&!A.auto&&!menu) mainMenu(); leaving=false; }
  if(native&&!wasNative) leaving=false;
  wasNative=native;
  stageFull.classList.toggle('fs',on); stageFull.classList.toggle('side',on&&SIDE_MQ.matches);
  $('#exit-full').hidden=!on; $('#full').textContent=on?'전체 화면 닫기':'전체 화면';
  clearTimeout(hintTimer); $('#full-hint').hidden=!on; if(on) hintTimer=setTimeout(()=>$('#full-hint').hidden=true,5000);
  fit(); setTimeout(fit,60); if(on) $('#full').blur();
  if(left) [0,60,350,900].forEach(ms=>setTimeout(()=>{ if(!isFull()){ fit(); keepInView(); } },ms)); }      /* 전체 화면을 닫으면 쪽이 예전 자리로 돌아오지 않는 브라우저가 있다. 판을 다시 창 안으로 옮긴다 */
if(window.ResizeObserver){ let bh=-1; new ResizeObserver(()=>{ const h=$('.board-bottom').offsetHeight; if(h===bh) return; const first=bh<0; bh=h; if(first) return; const seen=boardSeen(); fit(); if(seen) keepInView(); }).observe($('.board-bottom')); }
document.addEventListener('fullscreenchange',onFull); document.addEventListener('webkitfullscreenchange',onFull);
SIDE_MQ.addEventListener?SIDE_MQ.addEventListener('change',onFull):SIDE_MQ.addListener(onFull);
$('#exit-full').onclick=exitFull;
$('#full').onclick=()=>{ if(isFull()) return exitFull(); if(!A.live) return;
  if(!canNativeFull) return setPseudo(true);
  try{ const r=stageFull.requestFullscreen?stageFull.requestFullscreen():stageFull.webkitRequestFullscreen();
    if(r&&r.catch) r.catch(()=>setPseudo(true)); }catch(e){ setPseudo(true); } };

const fontsReady = (document.fonts && document.fonts.load) ? Promise.all([document.fonts.load("700 30px Gaegu", '동현맅 0123'), document.fonts.load("400 16px Gaegu", '동현맅')]).catch(() => { }) : Promise.resolve();
Promise.race([Promise.all([fontsReady, R.titleReady]), new Promise(r => setTimeout(r, 2500))]).then(() => {
  draw(); requestAnimationFrame(frame);
  setTimeout(() => warm(() => { demoStart(); A.scr = 'ready'; A.t = 0; document.body.classList.add('ready'); if (A.auto) go(); }), 0);
});
})();
