/* 전장과 전투장비 — 여섯 전장의 지형·성곽·배치와 여섯 전투장비의 제원(게임 값)을 적는다.
   지형은 4칸 격자다. 길·논·숲·비탈·얕은 물·깊은 물·구덩이·잔해가 빠르기와 통행을 바꾼다. */
(function () {
  'use strict';
  const DS = window.DS, RNG = DS.RNG, PI = Math.PI;
  const CS = DS.CS = 4, TILE = DS.TILE = 240;
  const T = DS.T = { PLAIN: 0, ROAD: 1, FIELD: 2, WOOD: 3, HILL: 4, SHAL: 5, DEEP: 6, DITCH: 7, RUB: 8, IN: 9, ROCK: 10 };
  DS.TSPD = [1, 1.3, 0.72, 0.6, 0.62, 0.38, 0, 0.12, 0.5, 1, 0];      // 지형별 빠르기 배수 (0은 지나지 못한다)

  /* ───────── 전투장비 여섯 ───────── */
  DS.WEAPONS = [
    { key: 'k9', name: 'K9 자주포', short: 'K9', en: 'K9 Thunder', kind: '곡사', main: '155mm 곡사포', sub: 'K6 12.7mm 기관총', sp: '탄종(고폭 ↔ 확산)', sel: '조준 ↔ 기동',
      keys: [['방향키', '조준점(기동 때는 차체)'], ['X', '155mm'], ['Z', 'K6 기관총'], ['C', '조준 ↔ 기동'], ['Shift', '고폭 ↔ 확산']], bars: [1, 3, 3],
      note: '멀리서 곡사로 쏜다. 성벽과 숲을 넘겨 어디든 닿는다. 가까이 붙은 적에게는 기관총밖에 없다.' },
    { key: 'k2', name: 'K2 흑표', short: 'K2', en: 'K2 Black Panther', kind: '직사', main: '120mm 주포', sub: '기관총(7.62mm · K6)', sp: '—', sel: '상부공격 지능탄',
      keys: [['← →', '차체 돌리기'], ['↑ ↓', '전진 · 후진'], ['X', '120mm'], ['Z', '기관총'], ['C', '상부공격 지능탄']], bars: [2, 3, 2],
      note: '적진 한가운데로 몰고 들어간다. 주포는 줄지어 선 적을 꿰뚫고, 궤도는 밟고 지나간다. 성벽과 바위는 넘지 못한다.' },
    { key: 'ddg', name: '대호김종서함', short: 'DDG-997', en: 'ROKS Daeho Kim Jongseo', kind: '함포', main: '5인치 함포', sub: '팰렁스 20mm', sp: '함대지유도탄', sel: '조준 ↔ 조타',
      keys: [['방향키', '조타(조준 때는 조준점)'], ['X', '5인치 함포'], ['Z', '팰렁스'], ['C', '조준 ↔ 조타'], ['Shift', '함대지유도탄']], bars: [1, 3, 3],
      note: '바다에서는 함포 · 팰렁스 · 유도탄에 충파까지 쓴다. 뭍의 전장에서는 지도 밖 바다에 머문다. 진주성에는 함포와 유도탄이, 봉의산성과 남한산성, 평양성에는 유도탄만 닿는다. 갑곶에서는 염하에 들어가 물을 건너는 배를 막는다.' },
    { key: 'lah', name: 'LAH-1 미르온', short: 'LAH-1', en: 'LAH-1 Miron', kind: '공중', main: '20mm 기관포', sub: '70mm 로켓', sp: '—', sel: '천검',
      keys: [['방향키', '비행(쏘는 동안 기수 고정)'], ['X', '20mm 기관포'], ['Z', '70mm 로켓'], ['C', '천검']], bars: [3, 2, 2],
      note: '성벽도 강도 넘어 어디든 간다. 로켓과 천검은 다 쓰면 다시 채우는 데 시간이 걸린다.' },
    { key: 'chunmoo', name: 'K239 천무', short: 'K239', en: 'K239 Chunmoo', kind: '다연장', main: '130mm 로켓', sub: '239mm 유도탄', sp: '—', sel: '조준 ↔ 기동',
      keys: [['방향키', '조준점(기동 때는 차체)'], ['X', '130mm 로켓'], ['Z', '239mm 유도탄'], ['C', '조준 ↔ 기동']], bars: [2, 2, 3],
      note: '130mm 로켓 40발을 조준점 둘레에 흩어 쏟아붓는다. 들판에 모인 적에게 맞는다. 239mm 유도탄 12발은 조준점에 곧게 떨어진다. 다 쏘면 다시 싣는 데 오래 걸리고, 가까이 붙은 적은 막지 못한다.' },
    { key: 'bigyeok', name: '비격 KSM-120', short: 'KSM-120', en: 'KSM-120 Bigyeok', kind: '박격', main: '120mm 박격포', sub: 'K6 12.7mm 기관총', sp: '—', sel: '조준 ↔ 기동',
      keys: [['방향키', '조준점(기동 때는 차체)'], ['X', '120mm 박격포'], ['Z', 'K6 기관총'], ['C', '조준 ↔ 기동']], bars: [2, 2, 2],
      note: '높이 쏘아 올린 포탄이 성벽 바로 앞에도 떨어진다. 폭발이 작아 성벽에 붙은 적을 골라 칠 수 있다. 여덟 발을 쏘면 잠깐 쉰다.' }
  ];

  /* ───────── 전장 여섯 ───────── (rec: 추천1, rec2: 추천2 — 칠천량은 추천1만 있다) */
  DS.STAGES = [
    { key: 'chunju', name: '봉의산성', sub: '1253년 9월 · 춘주성 전투', foe: '몽골군', unit: '명', rec: 4, rec2: 5, ww: 960, wh: 480, enemy: 12000, enemyGame: true, ally: 600, allyGame: true, cap: 14000,
      keepName: '관아', hqName: '야굴 본진', mix: [0.45, 0.25, 0.3],
      note: '몽골군이 성을 몇 겹으로 에워싸 목책을 두 겹 세우고 구덩이를 팠다. 성 안의 우물이 마르고, 결사대가 목책을 부수고 나서지만 구덩이에 막힌다.',
      hist: '봉의산성이 함락되었다. 안찰사 박천기의 결사대는 한 사람도 벗어나지 못했다.' },
    { key: 'jinju', name: '진주성', sub: '1593년 6월 · 제2차 진주성 전투', foe: '일본군', unit: '명', rec: 1, rec2: 4, ww: 960, wh: 480, enemy: 93000, ally: 5800, cap: 36000, siege: 0.34,
      keepName: '촉석루', hqName: '일본군 본진', mix: [0.6, 0.3, 0.1],
      note: '서쪽과 북쪽은 물을 채운 참호가 막아 적은 동쪽으로 몰린다. 동문 밖에 토산을 쌓고 귀갑차로 성벽 밑을 판다. 큰비가 내리면 동쪽 성벽이 허물어진다.',
      hist: '6월 29일 동문 쪽 성벽이 무너져 진주성이 함락되었다. 김천일 · 최경회 · 고종후는 남강에 몸을 던졌다.' },
    { key: 'chilcheon', name: '칠천량', sub: '1597년 7월 · 칠천량 해전', foe: '일본 수군', unit: '척', rec: 2, ww: 960, wh: 480, enemy: 600, ally: 150, allyGame: true, cap: 260, sea: true,
      keepName: '통제사 기함', hqName: '일본 수군 기함', mix: [0.88, 0.12, 0],
      note: '칠천도와 거제도 사이 좁은 물목에 닻을 내린 조선 함대로 일본 군선이 사방에서 달라붙는다. 판옥선은 포를 쏘지만 붙잡히면 오래 버티지 못한다.',
      hist: '조선 수군이 거북선 3척과 판옥선 대부분을 잃었다. 경상우수사 배설의 12척만 전장을 벗어났다.' },
    { key: 'namhan', name: '남한산성', sub: '1637년 1월 · 병자호란', foe: '청군', unit: '명', rec: 4, rec2: 3, ww: 1200, wh: 480, enemy: 120000, ally: 52000, allyGame: true, cap: 38000,
      keepName: '행궁', hqName: '청 태종 본진', mix: [0.5, 0.2, 0.3],
      note: '청군이 남한산성을 에워싼다. 동남쪽 쌍령에는 경상도 근왕군 4만이 목책을 두르고 진을 쳤다. 화약이 떨어지면 진이 무너진다.',
      hist: '쌍령의 근왕군이 무너졌고 허완과 민영이 전사했다. 남한산성은 끝내 성문을 열었다.' },
    { key: 'gapgot', name: '강화도', sub: '1637년 1월 22일 · 강화도 갑곶 함락', foe: '청군', unit: '명', rec: 2, rec2: 0, ww: 960, wh: 480, enemy: 30000, ally: 1000, allyGame: true, cap: 9000, strait: true, siege: 2.2,
      keepName: '강화유수부', hqName: '도르곤 본진', mix: [0.62, 0.26, 0.12],
      note: '청군이 통진 나루에서 홍이포를 쏘며 배와 뗏목으로 염하를 건넌다. 조선군의 조총은 화약이 젖어 불을 뿜지 않고, 장신의 전선들은 싸움을 피해 물러난다.',
      hist: '강화부성이 그날 함락되었다. 중군 황선신은 진해루 아래에서 전사했고 김경징과 장신은 달아났다.' },
    { key: 'pyongyang', name: '평양성', sub: '668년 9월 · 평양성 전투', foe: '나당 연합군', unit: '명', rec: 4, rec2: 1, ww: 960, wh: 480, enemy: 200000, enemyGame: true, ally: 20000, allyGame: true, cap: 40000,
      keepName: '왕궁', hqName: '이적 본진', mix: [0.55, 0.25, 0.2],
      note: '나당 연합군이 대동강과 보통강 사이의 평양성을 한 달 넘게 에워싼다. 연남건은 성문을 닫고 군사를 내보내 싸운다. 군사를 맡은 승려 신성이 성문을 열면 적이 성 안으로 밀려든다.',
      hist: '평양성이 함락되었다. 승려 신성이 성문을 열었고 보장왕과 연남건이 사로잡혔다.' }
  ];
  DS.ORDER = [5, 0, 1, 2, 4, 3];      // 화면에 놓는 차례(시대순): 평양성 · 봉의산성 · 진주성 · 칠천량 · 강화도 · 남한산성. 전장 번호(시드 · 지형 · 사건 · 저장)는 그대로 둔다

  /* ───────── 도우미 ───────── */
  function resample(pts, step, closed) {      // 꺾은선을 일정한 간격의 점으로
    const P = closed ? pts.concat([pts[0]]) : pts, out = []; let carry = 0;
    for (let i = 1; i < P.length; i++) {
      const ax = P[i - 1][0], ay = P[i - 1][1], bx = P[i][0], by = P[i][1], L = Math.hypot(bx - ax, by - ay); if (L < 1e-6) continue;
      let t = carry; while (t < L) { out.push([ax + (bx - ax) * t / L, ay + (by - ay) * t / L]); t += step; } carry = t - L;
    }
    return out;
  }
  function smooth(pts, closed, n) {           // 모서리를 깎아 부드럽게 (Chaikin)
    for (let k = 0; k < (n || 2); k++) {
      const o = [], m = pts.length;
      for (let i = 0; i < (closed ? m : m - 1); i++) { const a = pts[i], b = pts[(i + 1) % m]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
      if (!closed) { o.unshift(pts[0]); o.push(pts[m - 1]); } pts = o;
    }
    return pts;
  }
  function inPoly(x, y, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function dSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - ax - dx * t, py - ay - dy * t); }
  function dLine(px, py, P) { let m = 1e9; for (let i = 1; i < P.length; i++) { const d = dSeg(px, py, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]); if (d < m) m = d; } return m; }
  function blob(cx, cy, rx, ry, n, r, k) { const o = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, q = 1 + (r() - 0.5) * (k == null ? 0.22 : k); o.push([cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]); } return o; }
  DS.geo = { resample, smooth, inPoly, dSeg, dLine, blob };

  /* 가는 연필 자국을 곧바로 긋는다 (물결·풀·빗금처럼 수가 많은 것) */
  function tick(p, r, x1, y1, x2, y2, w, a) { const g = p.g; g.globalAlpha = a * (0.6 + 0.4 * r()); g.lineWidth = w * (0.7 + 0.6 * r()); g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2 + (r() - 0.5) * 0.8, (y1 + y2) / 2 + (r() - 0.5) * 0.8, x2, y2); g.stroke(); g.globalAlpha = 1; }

  function Level(si, seed, scale) {
    const S = DS.STAGES[si], L = this, r = this.r = RNG((seed | 0) * 7919 + si * 104729 + 17);
    this.si = si; this.S = S; this.seed = seed; this.scale = scale; this.ww = S.ww; this.wh = S.wh; this.gw = S.ww / CS; this.gh = S.wh / CS;
    this.ter = new Uint8Array(this.gw * this.gh); this.sid = new Uint16Array(this.gw * this.gh);
    this.structs = []; this.items = []; this.labels = []; this.posts = []; this.blobs = []; this.spawn = []; this.ents = []; this.deco = [];
    this.keep = -1; this.hq = -1; this.start = {}; this.sea = !!S.sea;
    BUILD[si](this, r);
    // 구조물이 선 칸은 지형을 평지로 둔다 (무너지면 잔해가 된다)
  }
  const P = Level.prototype;
  P.cell = function (x, y) { return ((y / CS) | 0) * this.gw + ((x / CS) | 0); };
  P.paint = function (x0, y0, x1, y1, fn) {      // fn(cx, cy)가 지형 번호를 돌려주면 칠한다 (칸 가운데 좌표)
    const gw = this.gw, gh = this.gh, a = Math.max(0, (x0 / CS) | 0), b = Math.min(gw - 1, (x1 / CS) | 0), c = Math.max(0, (y0 / CS) | 0), d = Math.min(gh - 1, (y1 / CS) | 0);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const v = fn(i * CS + 2, j * CS + 2, this.ter[j * gw + i]); if (v >= 0) this.ter[j * gw + i] = v; }
  };
  P.item = function (bb, fn) { this.items.push({ bb: bb, fn: fn, seed: (this.r() * 4e9) >>> 0 }); };
  P.label = function (t, x, y, px, a) { this.labels.push({ t: t, x: x, y: y, px: px || 9, a: a == null ? 0.7 : a }); };

  /* 강: 가운데는 깊고 가장자리는 얕다 */
  P.river = function (pts, w, o) {
    o = o || {}; const q = smooth(pts, false, 2), bb = [1e9, 1e9, -1e9, -1e9]; q.forEach(p => { bb[0] = Math.min(bb[0], p[0] - w); bb[1] = Math.min(bb[1], p[1] - w); bb[2] = Math.max(bb[2], p[0] + w); bb[3] = Math.max(bb[3], p[1] + w); });
    const sh = o.shallow == null ? 5 : o.shallow;
    this.paint(bb[0], bb[1], bb[2], bb[3], (x, y) => { const d = dLine(x, y, q); return d < w / 2 - sh ? (o.allShallow ? T.SHAL : T.DEEP) : d < w / 2 ? T.SHAL : -1; });
    const rs = resample(q, 5), L = this;
    this.item(bb, (p, rr) => {
      for (const sgn of [-1, 1]) { const e = []; for (let i = 0; i < rs.length; i++) { const a = rs[Math.max(0, i - 1)], b = rs[Math.min(rs.length - 1, i + 1)]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; e.push([rs[i][0] + nx / l * w / 2 * sgn, rs[i][1] + ny / l * w / 2 * sgn]); } p.line(e, { s: true, w: 0.5, a: 0.8 }); p.line(e.map(v => [v[0] + (rr() - 0.5), v[1] - sgn * 1.6]), { s: true, w: 0.25, a: 0.4, passes: 1 }); }
      const n = Math.round(rs.length * w / 26);
      for (let i = 0; i < n; i++) { const c = rs[(rr() * rs.length) | 0], ox = (rr() - 0.5) * (w - 6), oy = (rr() - 0.5) * (w - 6), x = c[0] + ox * 0.3, y = c[1] + oy, l = 2 + rr() * 4; if (dLine(x, y, q) < w / 2 - 2) tick(p, rr, x - l, y, x + l, y + (rr() - 0.5), 0.3, 0.5); }
    });
    return q;
  };
  /* 산: 비탈은 느리다. 옛 지도처럼 봉우리에서 흘러내리는 짧은 빗금으로 그린다 */
  P.hill = function (cx, cy, rx, ry, o) {
    o = o || {}; const inner = o.inner == null ? 0.5 : o.inner, r = this.r, wob = [r() * 6, r() * 6, 0.1 + r() * 0.12];
    const rad = a => 1 + wob[2] * Math.sin(a * 3 + wob[0]) + 0.07 * Math.sin(a * 5 + wob[1]);
    this.paint(cx - rx * 1.3, cy - ry * 1.3, cx + rx * 1.3, cy + ry * 1.3, (x, y, cur) => { const dx = (x - cx) / rx, dy = (y - cy) / ry, d = Math.hypot(dx, dy) / rad(Math.atan2(dy, dx)); return d < 1 && d > inner && cur !== T.DEEP && cur !== T.SHAL && cur !== T.IN ? T.HILL : -1; });
    const bb = [cx - rx * 1.3, cy - ry * 1.3, cx + rx * 1.3, cy + ry * 1.3], den = o.den || 1;
    this.item(bb, (p, rr) => {
      const n = Math.round((rx + ry) * 1.5 * den);
      for (let i = 0; i < n; i++) { const a = rr() * 6.2832, q = rad(a), f0 = inner + (1 - inner) * rr() * 0.75, f1 = Math.min(1, f0 + 0.08 + rr() * 0.12), ca = Math.cos(a), sa = Math.sin(a); tick(p, rr, cx + ca * rx * q * f0, cy + sa * ry * q * f0, cx + ca * rx * q * f1 + (rr() - 0.5) * 2, cy + sa * ry * q * f1 + (rr() - 0.5) * 2, 0.34, 0.5); }
      const e = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.2832; e.push([cx + Math.cos(a) * rx * rad(a), cy + Math.sin(a) * ry * rad(a)]); } p.line(e, { s: true, w: 0.3, a: 0.35, passes: 1 });
      if (o.peaks) for (let i = 0; i < o.peaks; i++) { const a = rr() * 6.2832, f = (inner + 1) / 2 + (rr() - 0.5) * 0.3, x = cx + Math.cos(a) * rx * f, y = cy + Math.sin(a) * ry * f, s = 5 + rr() * 5; p.line([[x - s, y + s * 0.5], [x - s * 0.3, y - s * 0.4], [x, y - s * 0.8], [x + s * 0.4, y - s * 0.3], [x + s, y + s * 0.5]], { s: true, w: 0.55, a: 0.8 }); for (let k = 0; k < 5; k++) tick(p, rr, x + s * 0.15 + k * s * 0.16, y - s * 0.55 + k * s * 0.2, x + s * 0.05 + k * s * 0.16, y + s * 0.45, 0.3, 0.5); }
    });
  };
  P.woods = function (cx, cy, rx, ry, n) {
    const r = this.r, tr = []; for (let i = 0; i < n; i++) { const a = r() * 6.2832, q = Math.sqrt(r()); tr.push([cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q, 2.2 + r() * 2]); }
    this.paint(cx - rx, cy - ry, cx + rx, cy + ry, (x, y, cur) => Math.hypot((x - cx) / rx, (y - cy) / ry) < 0.92 && cur === T.PLAIN ? T.WOOD : -1);
    tr.sort((a, b) => a[1] - b[1]);
    this.item([cx - rx - 6, cy - ry - 8, cx + rx + 6, cy + ry + 6], (p) => { for (const t of tr) { p.scribble(t[0], t[1] - t[2] * 0.6, t[2], { turns: 2.4, w: 0.36, a: 0.75 }); p.seg(t[0], t[1] + t[2] * 0.3, t[0] + 0.3, t[1] + t[2] * 1.3, { w: 0.4, a: 0.8, passes: 1 }); } });
  };
  P.fields = function (x, y, w, h, ang) {
    const r = this.r, ca = Math.cos(ang || 0), sa = Math.sin(ang || 0), M = (u, v) => [x + u * ca - v * sa, y + u * sa + v * ca];
    this.paint(x - w - h, y - w - h, x + w + h, y + w + h, (px, py, cur) => { const dx = px - x, dy = py - y, u = dx * ca + dy * sa, v = -dx * sa + dy * ca; return Math.abs(u) < w / 2 && Math.abs(v) < h / 2 && cur === T.PLAIN ? T.FIELD : -1; });
    const nx = Math.max(2, Math.round(w / 22)), ny = Math.max(2, Math.round(h / 16));
    this.item([x - w - h, y - w - h, x + w + h, y + w + h], (p, rr) => {
      for (let i = 0; i <= nx; i++) p.line([M(-w / 2 + i * w / nx + (rr() - 0.5) * 2, -h / 2), M(-w / 2 + i * w / nx + (rr() - 0.5) * 2, h / 2)], { w: 0.28, a: 0.45, passes: 1 });
      for (let j = 0; j <= ny; j++) p.line([M(-w / 2, -h / 2 + j * h / ny + (rr() - 0.5) * 2), M(w / 2, -h / 2 + j * h / ny + (rr() - 0.5) * 2)], { w: 0.28, a: 0.45, passes: 1 });
      for (let i = 0; i < nx * ny * 5; i++) { const q = M((rr() - 0.5) * w, (rr() - 0.5) * h); tick(p, rr, q[0], q[1], q[0] + 0.3, q[1] - 1.2, 0.25, 0.4); }
    });
  };
  P.road = function (pts) {
    const q = smooth(pts, false, 2), bb = [1e9, 1e9, -1e9, -1e9]; q.forEach(p => { bb[0] = Math.min(bb[0], p[0] - 6); bb[1] = Math.min(bb[1], p[1] - 6); bb[2] = Math.max(bb[2], p[0] + 6); bb[3] = Math.max(bb[3], p[1] + 6); });
    this.paint(bb[0], bb[1], bb[2], bb[3], (x, y, cur) => dLine(x, y, q) < 3.2 && (cur === T.PLAIN || cur === T.FIELD || cur === T.WOOD || cur === T.HILL) ? T.ROAD : -1);
    const rs = resample(q, 7);
    this.item(bb, (p, rr) => { for (let i = 0; i < rs.length - 1; i += 2) for (const s of [-1, 1]) { const a = rs[i], b = rs[i + 1]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; tick(p, rr, a[0] + nx / l * 2.4 * s, a[1] + ny / l * 2.4 * s, b[0] + nx / l * 2.4 * s, b[1] + ny / l * 2.4 * s, 0.3, 0.5); } });
  };
  /* 구덩이 고리: 군데군데 건널목을 남긴다 */
  P.ditch = function (pts, w, gaps) {
    const q = resample(smooth(pts, true, 2), 4, true), n = q.length, open = i => (gaps || []).some(g => { let d = Math.abs(i / n - g); d = Math.min(d, 1 - d); return d < 0.012; });
    const bb = [1e9, 1e9, -1e9, -1e9]; q.forEach(p => { bb[0] = Math.min(bb[0], p[0] - w); bb[1] = Math.min(bb[1], p[1] - w); bb[2] = Math.max(bb[2], p[0] + w); bb[3] = Math.max(bb[3], p[1] + w); });
    for (let i = 0; i < n; i++) { if (open(i)) continue; const a = q[i]; this.paint(a[0] - w, a[1] - w, a[0] + w, a[1] + w, (x, y, cur) => Math.hypot(x - a[0], y - a[1]) < w * 0.75 && cur !== T.DEEP && cur !== T.SHAL ? T.DITCH : -1); }
    this.item(bb, (p, rr) => {
      for (let i = 0; i < n; i++) { if (open(i)) continue; const a = q[i], b = q[(i + 1) % n]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
        tick(p, rr, a[0] + nx * w / 2, a[1] + ny * w / 2, b[0] + nx * w / 2, b[1] + ny * w / 2, 0.5, 0.85); tick(p, rr, a[0] - nx * w / 2, a[1] - ny * w / 2, b[0] - nx * w / 2, b[1] - ny * w / 2, 0.4, 0.7);
        for (let k = 0; k < 3; k++) { const t = rr(); tick(p, rr, a[0] + (b[0] - a[0]) * t + nx * w / 2, a[1] + (b[1] - a[1]) * t + ny * w / 2, a[0] + (b[0] - a[0]) * t - nx * w / 2 + 1.2, a[1] + (b[1] - a[1]) * t - ny * w / 2, 0.3, 0.6); } }
    });
  };

  /* 구조물 하나 */
  P.struct = function (o) {
    const s = Object.assign({ id: this.structs.length, side: 1, hp: 600, a: 0, tall: false, cells: [], top: null, name: '', post: 0 }, o); s.hp0 = s.hp;
    const gw = this.gw, gh = this.gh, hw = o.hw || 4.2, len = o.len || 0, ca = Math.cos(s.a), sa = Math.sin(s.a), ax = s.x - ca * len / 2, ay = s.y - sa * len / 2, bx = s.x + ca * len / 2, by = s.y + sa * len / 2;
    const x0 = Math.max(0, ((Math.min(ax, bx) - hw) / CS) | 0), x1 = Math.min(gw - 1, ((Math.max(ax, bx) + hw) / CS) | 0), y0 = Math.max(0, ((Math.min(ay, by) - hw) / CS) | 0), y1 = Math.min(gh - 1, ((Math.max(ay, by) + hw) / CS) | 0);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const c = j * gw + i; if (this.sid[c]) continue; if (dSeg(i * CS + 2, j * CS + 2, ax, ay, bx, by) < hw) { this.sid[c] = s.id + 1; s.cells.push(c); if (this.ter[c] !== T.DEEP) this.ter[c] = s.side === 1 && s.kind !== 'pal' ? T.IN : T.PLAIN; } }
    this.structs.push(s); return s;
  };
  /* 성벽 고리: 12칸 마디로 나눈다. 문과 망루는 가장 가까운 마디에 올린다 */
  P.wallLoop = function (pts, o) {
    o = o || {}; const q = resample(pts, 12, true), n = q.length, segs = [], r = this.r;
    const x0 = Math.min.apply(null, pts.map(p => p[0])), x1 = Math.max.apply(null, pts.map(p => p[0])), y0 = Math.min.apply(null, pts.map(p => p[1])), y1 = Math.max.apply(null, pts.map(p => p[1]));
    this.paint(x0, y0, x1, y1, (x, y) => inPoly(x, y, pts) ? T.IN : -1);
    for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n]; segs.push(this.struct({ kind: 'wall', art: 'wall', x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, a: Math.atan2(b[1] - a[1], b[0] - a[0]), len: Math.hypot(b[0] - a[0], b[1] - a[1]) + 1.5, hp: o.hp || 600, v: (r() * 3) | 0, post: o.post == null ? 4 : o.post })); }
    const near = (x, y) => { let m = 1e9, k = 0; segs.forEach((s, i) => { const d = Math.hypot(s.x - x, s.y - y); if (d < m) { m = d; k = i; } }); return segs[k]; };
    (o.gates || []).forEach(g => { const s = near(g.x, g.y); s.kind = 'gate'; s.hp = s.hp0 = (o.hp || 600) * 0.7; s.top = { art: g.art || 'gate', h: 20 }; s.name = g.name; s.tall = true; if (g.label !== false) this.label(g.name, s.x + (g.lx || 0), s.y + (g.ly == null ? 9 : g.ly), 7.5, 0.75); });
    (o.towers || []).forEach(g => { const s = near(g.x, g.y); s.top = { art: g.art || 'tower', h: 22 }; s.name = g.name || '망루'; s.tall = true; s.hp = s.hp0 = (o.hp || 600) * 1.2; });
    return segs;
  };
  /* 목책 고리 (틈을 남긴다) */
  P.palLoop = function (pts, o) {
    o = o || {}; const q = resample(smooth(pts, true, 2), 13, true), n = q.length, out = [];
    for (let i = 0; i < n; i++) { if (o.gap && i % o.gap === (o.off || 0)) continue; const a = q[i], b = q[(i + 1) % n]; out.push(this.struct({ kind: 'pal', art: 'pal', side: o.side == null ? 0 : o.side, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, a: Math.atan2(b[1] - a[1], b[0] - a[0]), len: Math.hypot(b[0] - a[0], b[1] - a[1]) + 1, hp: o.hp || 130, hw: 3.2, v: i % 3 })); }
    return out;
  };
  /* 우뚝 선 건물(본진·누각·토산·막사) */
  P.building = function (o) { const s = this.struct(Object.assign({ kind: 'bld', tall: true, len: o.w || 10, hw: o.hw || 5, hp: 800 }, o)); s.top = { art: o.art, h: o.h || 24 }; if (o.name && o.label !== false) this.label(o.name, o.x + (o.lx || 0), o.y + (o.ly == null ? 9 : o.ly), o.lpx || 8, 0.8); return s; };
  /* 성벽 위 수비병 자리 */
  P.postWalls = function (segs, ty) { const r = this.r; segs.forEach(s => { for (let k = 0; k < s.post; k++) { const t = (k + 0.5) / s.post - 0.5; this.posts.push({ x: s.x + Math.cos(s.a) * s.len * t + (r() - 0.5) * 1.6, y: s.y + Math.sin(s.a) * s.len * t + (r() - 0.5) * 1.6, ty: ty == null ? 1 : ty, sid: s.id }); } }); };
  P.postBlock = function (x, y, w, h, n, ty, tag, cut) {      // cut: 네 모서리를 그만큼 비운다(둥근 목책 안에 맞춘다)
    const r = this.r, area = w * h - (cut ? 2 * cut * cut : 0), sp = Math.sqrt(area / n) * 0.985, cols = Math.max(1, Math.floor(w / sp)), dx = w / cols, dy = sp * sp / dx * 0.985; let k = 0;
    for (let cy = 0; k < n && cy < 4000; cy++) for (let cx = 0; cx < cols && k < n; cx++) { const px = (cx + 0.5) * dx, py = Math.min(h - 0.4, (cy + 0.5) * dy); if (cut) { const ex = Math.min(px, w - px), ey = Math.min(py, h - py); if (ex + ey < cut) continue; } this.posts.push({ x: x - w / 2 + px + (r() - 0.5) * 0.4, y: y - h / 2 + py + (r() - 0.5) * 0.4, ty: ty, sid: -1, tag: tag || 0 }); k++; }
  };
  P.houses = function (list) { list.forEach(h => this.deco.push({ art: h[2] || 'house', x: h[0], y: h[1], h: 12 })); };

  /* ───────── 전장별 배치 ───────── */
  const BUILD = [];

  /* 1. 봉의산성(사료의 춘주성) — 봉의산 위의 산성. 북서쪽으로 소양강이 흐른다 */
  BUILD[0] = function (L, r) {
    L.river([[-20, 70], [140, 44], [330, 58], [520, 34], [720, 52], [980, 30]], 40);
    L.label('소양강', 250, 50, 10, 0.6);
    const cx = 480, cy = 250;
    L.hill(cx, cy, 178, 122, { inner: 0.62, peaks: 3, den: 1.3 }); L.label('봉의산', cx - 150, cy - 96, 10);
    const wall = blob(cx, cy, 118, 76, 22, r, 0.14);
    const segs = L.wallLoop(wall, { hp: 520, post: 4, gates: [{ x: cx, y: cy + 80, name: '남문' }, { x: cx + 122, y: cy, name: '동문', lx: 16, ly: 0 }, { x: cx - 122, y: cy, name: '서문', lx: -16, ly: 0 }], towers: [{ x: cx + 70, y: cy - 62 }, { x: cx - 76, y: cy - 58 }] });
    L.postWalls(segs, 1);
    const keep = L.building({ art: 'gwana', x: cx + 6, y: cy - 8, w: 22, hw: 6, h: 26, hp: 2600, name: '관아', keep: true }); L.keep = keep.id;
    L.houses([[cx - 50, cy - 22], [cx - 34, cy + 22], [cx + 52, cy + 26], [cx + 60, cy - 28], [cx - 70, cy + 6], [cx + 22, cy + 40], [cx - 10, cy - 44], [cx + 84, cy + 2]]);
    L.deco.push({ art: 'well', x: cx - 26, y: cy + 4, h: 8 }); L.label('우물', cx - 26, cy + 12, 6.5, 0.7);
    L.postBlock(cx + 6, cy + 20, 40, 14, 120, 0, 1);      // 결사대가 될 사졸
    L.postBlock(cx - 40, cy - 14, 30, 16, 270, 0);
    L.palLoop(blob(cx, cy, 196, 138, 28, r, 0.05), { gap: 6, off: 1, hp: 120 });
    L.palLoop(blob(cx, cy, 212, 152, 30, r, 0.05), { gap: 6, off: 4, hp: 120 });
    L.ditch(blob(cx, cy, 232, 170, 32, r, 0.04), 9, [0.08, 0.33, 0.58, 0.83]);
    L.woods(120, 400, 70, 40, 46); L.woods(880, 130, 50, 36, 34); L.woods(70, 180, 44, 50, 30);
    L.fields(800, 420, 150, 70, 0.05); L.fields(170, 300, 90, 60, -0.1);
    L.road([[480, 480], [486, 430], [478, 390], [480, 334]]); L.road([[960, 250], [820, 256], [720, 250], [606, 250]]);
    const hq = L.building({ art: 'ger', x: 856, y: 250, w: 20, hw: 6, h: 22, hp: 900, side: 0, name: '야굴 본진', hq: true }); L.hq = hq.id;
    [[820, 226], [884, 232], [836, 280], [892, 276], [470, 452], [510, 456], [120, 240], [100, 280]].forEach(g => L.deco.push({ art: 'gers', x: g[0], y: g[1], h: 14 }));
    L.blobs = [{ x: cx, y: cy + 178, rx: 190, ry: 26, w: 3 }, { x: cx + 250, y: cy, rx: 30, ry: 130, w: 3 }, { x: cx - 250, y: cy, rx: 30, ry: 130, w: 3 }, { x: cx, y: cy - 150, rx: 150, ry: 14, w: 1 }];
    L.spawn = [{ x0: 940, y0: 150, x1: 958, y1: 400, w: 3 }, { x0: 300, y0: 462, x1: 700, y1: 478, w: 3 }, { x0: 2, y0: 160, x1: 20, y1: 420, w: 2 }];
    for (let i = 0; i < 6; i++) { const a = -0.5 + i * 0.5 + (i > 2 ? 1.6 : 0); L.ents.push({ k: 'cat', side: 0, x: cx + Math.cos(a) * 262, y: cy + Math.sin(a) * 196, hp: 260, r: 6 }); }
    L.start = { k9: [850, 430, -2.5], k2: [700, 400, PI], lah: [860, 420, PI], ddg: [480, 250, 0], chunmoo: [880, 446, -2.5], bigyeok: [820, 446, -2.5] };
    L.sortie = { x: cx, y: cy + 96, gx: cx, gy: 470 };
  };

  /* 2. 진주성 — 남강 북쪽 벼랑 위의 성. 서쪽과 북쪽은 물 채운 참호 */
  BUILD[1] = function (L, r) {
    L.river([[-20, 412], [200, 396], [420, 404], [640, 394], [820, 402], [980, 396]], 62);
    L.label('남강', 800, 404, 11, 0.6);
    const wall = [[250, 336], [256, 280], [300, 244], [380, 228], [470, 222], [580, 226], [668, 240], [716, 276], [722, 330], [690, 358], [600, 362], [470, 366], [340, 362], [276, 356]];
    const segs = L.wallLoop(wall, { hp: 640, post: 5, gates: [{ x: 722, y: 304, name: '동문', lx: 16, ly: 0 }, { x: 252, y: 306, name: '서문', lx: -16, ly: 0 }, { x: 470, y: 222, name: '신북문', ly: -9 }], towers: [{ x: 700, y: 256 }, { x: 300, y: 244 }, { x: 600, y: 226 }] });
    L.postWalls(segs, 1);
    // 서쪽과 북쪽의 참호(물)
    const moat = [[232, 352], [236, 272], [288, 228], [376, 210], [470, 204], [584, 208], [650, 218]];
    L.river(moat, 16, { allShallow: true, shallow: 0 }); L.label('참호', 330, 204, 7, 0.6);
    const keep = L.building({ art: 'chok', x: 478, y: 346, w: 30, hw: 6, h: 30, hp: 3000, name: '촉석루', keep: true, ly: -24 }); L.keep = keep.id;
    L.deco.push({ art: 'rock', x: 506, y: 374, h: 8 }); L.label('의암', 520, 378, 6.5, 0.65);
    L.houses([[330, 290], [360, 320], [400, 270], [430, 310], [540, 280], [570, 320], [610, 270], [640, 310], [510, 262], [370, 256], [300, 318], [660, 284]]);
    L.postBlock(680, 304, 40, 64, 1900, 0); L.postBlock(470, 252, 90, 22, 1500, 0); L.postBlock(300, 300, 30, 44, 1000, 0); L.postBlock(478, 322, 70, 14, 950, 0);
    // 동문 밖 토산 셋, 서문 밖 둘
    [[792, 262], [806, 304], [792, 346], [196, 288], [192, 326]].forEach((m, i) => { const s = L.building({ art: 'mound', x: m[0], y: m[1], w: 14, hw: 6, h: 26, hp: 700, side: 0, name: '토산', label: i === 1 }); s.mound = true; L.postBlock(m[0], m[1] - 2, 9, 5, 14, 1, 0); L.posts.slice(-14).forEach(p => { p.side = 0; p.sid = s.id; }); });
    for (let i = 0; i < 6; i++) L.ents.push({ k: 'gwi', side: 0, x: 850 + (i % 2) * 26, y: 250 + i * 22, hp: 320, r: 6 });
    const hq = L.building({ art: 'jin', x: 896, y: 150, w: 24, hw: 6, h: 20, hp: 900, side: 0, name: '일본군 본진', hq: true }); L.hq = hq.id;
    L.hill(140, 110, 120, 80, { inner: 0.2, peaks: 3 }); L.hill(860, 90, 110, 60, { inner: 0.25, peaks: 2 }); L.label('비봉산', 470, 60, 9, 0.6); L.hill(470, 80, 130, 54, { inner: 0.2, peaks: 3 });
    L.woods(90, 230, 60, 40, 30); L.woods(900, 260, 40, 50, 26);
    L.fields(600, 150, 150, 60, 0.04); L.fields(330, 150, 130, 54, -0.05); L.fields(860, 330, 90, 60, 0.02); L.fields(480, 456, 240, 34, 0);
    L.road([[960, 304], [860, 300], [790, 304], [740, 304]]); L.road([[470, 0], [476, 110], [470, 200]]);
    L.blobs = [{ x: 850, y: 300, rx: 70, ry: 130, w: 5 }, { x: 470, y: 160, rx: 260, ry: 34, w: 3 }, { x: 150, y: 300, rx: 60, ry: 90, w: 2 }];
    L.spawn = [{ x0: 940, y0: 40, x1: 958, y1: 360, w: 5 }, { x0: 200, y0: 2, x1: 800, y1: 18, w: 3 }, { x0: 2, y0: 120, x1: 20, y1: 360, w: 2 }];
    L.start = { k9: [480, 452, -PI / 2], k2: [760, 304, 0], lah: [480, 446, -PI / 2], ddg: [480, 300, 0], chunmoo: [440, 456, -PI / 2], bigyeok: [520, 456, -PI / 2] };
    L.shipGun = true; L.rainWall = segs.filter(s => s.x > 680 && s.y > 250 && s.y < 350).map(s => s.id);
  };

  /* 3. 칠천량 — 칠천도(위)와 거제도(아래) 사이의 물목 */
  BUILD[2] = function (L, r) {
    L.ter.fill(T.DEEP);
    const isl = (pts, name, lx, ly, peaks) => {
      const q = smooth(pts, true, 2), bb = [1e9, 1e9, -1e9, -1e9]; q.forEach(p => { bb[0] = Math.min(bb[0], p[0] - 8); bb[1] = Math.min(bb[1], p[1] - 8); bb[2] = Math.max(bb[2], p[0] + 8); bb[3] = Math.max(bb[3], p[1] + 8); });
      L.paint(bb[0], bb[1], bb[2], bb[3], (x, y) => inPoly(x, y, q) ? T.PLAIN : -1);
      L.item(bb, (p, rr) => { p.line(q.concat([q[0]]), { s: true, w: 0.7, a: 0.9 }); const rs = resample(q, 3.4, true); for (let i = 0; i < rs.length; i++) { const a = rs[i], b = rs[(i + 1) % rs.length]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; const s = inPoly(a[0] + nx / l * 3, a[1] + ny / l * 3, q) ? 1 : -1; tick(p, rr, a[0], a[1], a[0] + nx / l * s * (2.5 + rr() * 3), a[1] + ny / l * s * (2.5 + rr() * 3), 0.3, 0.55); } });
      if (name) L.label(name, lx, ly, 12, 0.7);
    };
    isl([[150, -20], [190, 60], [260, 96], [380, 112], [520, 104], [640, 118], [720, 84], [760, 30], [770, -20]], '칠천도', 460, 44);
    isl([[-20, 500], [-20, 380], [60, 366], [150, 392], [260, 384], [380, 402], [520, 392], [640, 410], [760, 396], [860, 418], [980, 404], [980, 500]], '거제도', 520, 452);
    isl([[-20, 120], [40, 110], [70, 160], [50, 230], [-20, 240]], '', 0, 0);
    L.hill(460, 40, 200, 44, { inner: 0.15, peaks: 3 }); L.hill(520, 450, 300, 30, { inner: 0.1, peaks: 4 }); L.woods(250, 440, 60, 18, 22); L.woods(760, 446, 60, 16, 20);
    // 물결
    L.item([0, 0, 960, 480], (p, rr) => { for (let i = 0; i < 1500; i++) { const x = rr() * 960, y = rr() * 480; if (L.ter[L.cell(x, y)] !== T.DEEP) continue; const l = 2 + rr() * 4; tick(p, rr, x - l, y, x, y - 0.8, 0.28, 0.42); tick(p, rr, x, y - 0.8, x + l, y, 0.28, 0.42); } });
    L.label('칠천량', 620, 250, 10, 0.5);
    // 조선 함대: 물목 한가운데에 닻을 내렸다
    const n = DS.STAGES[2].ally, fx = 430, fy = 250;
    L.ents.push({ k: 'flag', side: 1, x: fx, y: fy, hp: 420, r: 9, keep: true, a: 0 });
    for (let i = 0; i < 3; i++) L.ents.push({ k: 'geobuk', side: 1, x: fx + 60 + i * 22, y: fy - 30 + i * 30, hp: 200, r: 6, a: 0 });
    let k = 0, tries = 20000; while (k < n - 4 && tries-- > 0) { const a = r() * 6.2832, q = Math.sqrt(r()), x = fx + Math.cos(a) * 200 * q, y = fy + Math.sin(a) * 96 * q; if (L.ter[L.cell(x, y)] === T.DEEP && L.ents.every(e => Math.hypot(e.x - x, e.y - y) > 13)) { L.ents.push({ k: 'panok', side: 1, x: x, y: y, hp: 130, r: 6, a: (r() - 0.5) * 0.5 }); k++; } }
    L.spawn = [{ x0: 930, y0: 140, x1: 956, y1: 380, w: 6 }, { x0: 80, y0: 250, x1: 100, y1: 350, w: 2, late: 2400 }, { x0: 780, y0: 20, x1: 900, y1: 60, w: 2 }];
    L.blobs = [{ x: 800, y: 260, rx: 110, ry: 100, w: 1 }];
    L.start = { k9: [330, 440, -PI / 2], k2: [330, 424, -PI / 2], lah: [150, 300, 0], ddg: [150, 290, 0], chunmoo: [300, 444, -PI / 2], bigyeok: [360, 440, -PI / 2] };
  };

  /* 4. 남한산성 — 산 위의 성, 동남쪽 고개의 두 진 */
  BUILD[3] = function (L, r) {
    const cx = 330, cy = 236;
    L.hill(cx, cy, 262, 176, { inner: 0.66, peaks: 5, den: 1.4 }); L.label('청량산', cx - 210, cy - 140, 10);
    const wall = blob(cx, cy, 176, 116, 26, r, 0.2);
    const segs = L.wallLoop(wall, { hp: 700, post: 5, gates: [{ x: cx + 10, y: cy + 120, name: '남문' }, { x: cx + 180, y: cy + 6, name: '동문', lx: 16, ly: 0 }, { x: cx - 6, y: cy - 120, name: '북문', ly: -9 }, { x: cx - 180, y: cy - 10, name: '서문', lx: -16, ly: 0 }], towers: [{ x: cx + 120, y: cy - 86 }, { x: cx - 130, y: cy + 80 }, { x: cx + 130, y: cy + 82 }] });
    L.postWalls(segs, 1);
    const keep = L.building({ art: 'haeng', x: cx + 14, y: cy + 4, w: 30, hw: 7, h: 30, hp: 3200, name: '행궁', keep: true }); L.keep = keep.id;
    L.building({ art: 'sueo', x: cx - 112, y: cy - 6, w: 14, hw: 5, h: 30, hp: 900, name: '수어장대' });
    L.houses([[cx - 40, cy - 28], [cx + 60, cy - 40], [cx + 80, cy - 8], [cx - 72, cy + 40], [cx + 84, cy + 72], [cx + 30, cy - 72], [cx - 84, cy - 24], [cx + 128, cy - 54], [cx + 52, cy - 12]]);
    L.postBlock(cx + 14, cy + 36, 110, 40, 3200, 0); L.postBlock(cx + 124, cy + 8, 50, 88, 2600, 0); L.postBlock(cx - 60, cy - 66, 104, 36, 2200, 0); L.postBlock(cx - 30, cy + 80, 100, 26, 1700, 0); L.postBlock(cx - 126, cy + 34, 44, 60, 1900, 0);
    L.river([[-20, 60], [60, 110], [70, 220], [40, 340], [70, 500]], 26); L.label('탄천', 96, 330, 9, 0.6);
    const hq = L.building({ art: 'tentq', x: 110, y: 96, w: 26, hw: 6, h: 24, hp: 1000, side: 0, name: '청 태종 본진', hq: true }); L.hq = hq.id;
    L.road([[cx + 190, cy + 6], [640, 262], [760, 290], [860, 284], [1040, 280], [1200, 292]]); L.road([[cx + 10, cy + 130], [350, 420], [360, 480]]);
    // 쌍령: 왼쪽 낮은 곳에 허완, 오른쪽 등성이에 민영
    L.hill(1116, 280, 96, 150, { inner: 0.0, peaks: 2, den: 0.5 }); L.hill(930, 96, 110, 44, { inner: 0.2, peaks: 2 }); L.hill(960, 462, 120, 26, { inner: 0.2, peaks: 1 });
    L.label('쌍령', 1028, 128, 12, 0.7); L.label('허완의 진', 941, 141, 8, 0.75); L.label('민영의 진', 1115, 141, 8, 0.75);
    const camp = (x0, y0, x1, y1, c) => [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]], campA = camp(864, 150, 1018, 420, 26), campB = camp(1038, 150, 1192, 420, 26);
    L.campPal = [L.palLoop(campA, { side: 1, hp: 110 }).map(s => s.id), L.palLoop(campB, { side: 1, hp: 110 }).map(s => s.id)];
    L.postBlock(941, 285, 138, 254, 20000, 1, 2, 26); L.postBlock(1115, 285, 138, 254, 20000, 1, 3, 26);
    L.camps = [{ x: 941, y: 285, tag: 2, name: '허완' }, { x: 1115, y: 285, tag: 3, name: '민영' }];
    L.woods(620, 120, 70, 50, 40); L.woods(700, 420, 80, 40, 40); L.woods(1150, 80, 40, 40, 20);
    L.fields(600, 330, 140, 70, 0.1); L.fields(760, 200, 100, 60, -0.06);
    L.blobs = [{ x: cx, y: cy + 196, rx: 240, ry: 30, w: 3 }, { x: cx + 290, y: cy, rx: 34, ry: 150, w: 3 }, { x: cx - 250, y: cy + 40, rx: 26, ry: 130, w: 2 }, { x: cx, y: cy - 196, rx: 230, ry: 26, w: 3 }];
    L.spawn = [{ x0: 100, y0: 2, x1: 700, y1: 18, w: 4 }, { x0: 2, y0: 20, x1: 30, y1: 60, w: 2 }, { x0: 100, y0: 462, x1: 560, y1: 478, w: 3 }];
    L.start = { k9: [640, 440, -2.4], k2: [600, 380, PI], lah: [640, 420, PI], ddg: [330, 236, 0], chunmoo: [676, 446, -2.4], bigyeok: [610, 446, -2.4] };
    L.ssang = { x: 760, y: 288, gx: 1010, gy: 285 };
  };

  /* 5. 강화도 — 가운데로 염하가 흐른다. 서쪽이 강화도, 동쪽이 통진이다 */
  BUILD[4] = function (L, r) {
    const ch = [[500, -30], [488, 80], [472, 190], [476, 290], [494, 390], [488, 510]];
    L.river(ch, 172, { shallow: 9 }); L.label('염하', 478, 60, 12, 0.6); L.label('염하', 486, 430, 12, 0.6);
    // 강화도: 강화부성과 갑곶 나루
    const cx = 172, cy = 246;
    L.hill(336, 214, 40, 30, { inner: 0.1, peaks: 1 }); L.hill(150, 70, 130, 50, { inner: 0.2, peaks: 3 }); L.label('고려산 쪽', 60, 40, 8, 0.55); L.hill(250, 440, 120, 34, { inner: 0.2, peaks: 2 });
    const jin = L.building({ art: 'gate', x: 372, y: 252, w: 16, hw: 5, h: 26, hp: 700, name: '진해루', ly: 10 });
    L.postBlock(356, 262, 34, 30, 320, 1, 0);      // 중군 황선신의 군사 (나룻가)
    L.postBlock(360, 226, 22, 14, 110, 1, 1);      // 검찰사 김경징의 군사
    const wall = blob(cx, cy, 104, 78, 22, r, 0.12);
    const segs = L.wallLoop(wall, { hp: 480, post: 3, gates: [{ x: cx + 108, y: cy + 4, name: '동문', lx: 16, ly: 0 }, { x: cx - 4, y: cy + 82, name: '남문' }, { x: cx - 108, y: cy, name: '서문', lx: -16, ly: 0 }], towers: [{ x: cx + 70, y: cy - 56 }, { x: cx - 74, y: cy + 54 }] });
    L.postWalls(segs, 1); L.postBlock(cx + 34, cy + 22, 50, 24, 420, 0);
    const keep = L.building({ art: 'gwana', x: cx - 6, y: cy - 6, w: 22, hw: 6, h: 26, hp: 2400, name: '강화유수부', keep: true }); L.keep = keep.id;
    L.houses([[cx - 54, cy - 20], [cx - 36, cy + 26], [cx + 44, cy + 24], [cx + 56, cy - 26], [cx + 18, cy + 42], [cx - 12, cy - 44], [cx + 72, cy + 2], [cx - 70, cy + 14]]);
    L.houses([[330, 300], [346, 316], [322, 280]]);
    L.road([[392, 252], [340, 256], [300, 250], [cx + 110, cy + 4]]); L.road([[cx - 4, cy + 84], [176, 400], [170, 480]]);
    L.fields(310, 370, 110, 60, 0.06); L.fields(300, 130, 120, 54, -0.08); L.woods(60, 400, 50, 40, 30); L.woods(330, 60, 44, 30, 24);
    L.label('갑곶 나루', 372, 284, 8, 0.75); L.label('연미정 쪽', 372, 14, 7.5, 0.6); L.label('광성진 쪽', 372, 468, 7.5, 0.6);
    // 통진: 문수산 아래 청군 진영과 홍이포 포대
    L.hill(770, 96, 160, 78, { inner: 0.15, peaks: 4, den: 1.2 }); L.label('문수산', 770, 40, 10, 0.65); L.hill(820, 440, 120, 36, { inner: 0.2, peaks: 2 });
    const hq = L.building({ art: 'tentq', x: 846, y: 262, w: 26, hw: 6, h: 24, hp: 1000, side: 0, name: '도르곤 본진', hq: true }); L.hq = hq.id;
    [[800, 236], [880, 240], [812, 296], [884, 292], [720, 200], [716, 330]].forEach(g => L.deco.push({ art: 'gers', x: g[0], y: g[1], h: 14 }));
    L.road([[960, 262], [860, 286], [740, 262], [640, 256], [572, 254]]);
    L.fields(700, 400, 130, 56, 0.05); L.woods(900, 180, 40, 40, 22); L.woods(640, 120, 36, 26, 16);
    L.label('통진 나루', 610, 284, 8, 0.75);
    for (let i = 0; i < 6; i++) L.ents.push({ k: 'hongi', side: 0, x: 590 + (i % 2) * 14, y: 196 + i * 22, hp: 150, r: 5 });
    // 조선 수군: 북쪽 어귀에 충청수사 강진흔 7척, 남쪽 어귀에 주사대장 장신 27척
    for (let i = 0; i < 7; i++) L.ents.push({ k: 'panok', side: 1, wet: true, grp: 0, x: 448 + (i % 3) * 30 + (r() - 0.5) * 8, y: 26 + ((i / 3) | 0) * 20 + (r() - 0.5) * 6, hp: 130, r: 6, a: PI / 2 });
    for (let i = 0; i < 27; i++) L.ents.push({ k: 'panok', side: 1, wet: true, grp: 1, x: 440 + (i % 6) * 22 + (r() - 0.5) * 6, y: 404 + ((i / 6) | 0) * 15 + (r() - 0.5) * 4, hp: 130, r: 6, a: -PI / 2 });
    // 나루: [통진 쪽 x, y, 강화 쪽 x, y]
    L.strait = { piers: [[566, 150, 392, 170], [562, 254, 390, 254], [574, 352, 396, 338]], boats: 44, load: 70 };
    L.blobs = [{ x: 630, y: 250, rx: 56, ry: 170, w: 5 }, { x: 740, y: 300, rx: 90, ry: 110, w: 3 }];
    L.spawn = [{ x0: 940, y0: 150, x1: 958, y1: 420, w: 5 }, { x0: 640, y0: 462, x1: 920, y1: 478, w: 2 }];
    L.start = { k9: [300, 420, 0], k2: [330, 320, 0], lah: [300, 380, 0], ddg: [484, 330, -PI / 2], chunmoo: [276, 438, 0], bigyeok: [312, 400, 0] };
    L.flee = { x: 386, y: 400 };      // 김경징의 군사가 달아나는 남쪽 물가
  };

  /* 6. 평양성 — 대동강과 보통강 사이의 성. 북쪽에서 신라군이, 남쪽에서 당군이 에워싼다 */
  BUILD[5] = function (L, r) {
    const cx = 420, cy = 228;
    L.river([[836, -20], [804, 60], [764, 150], [728, 240], [702, 320], [664, 390], [606, 440], [548, 500]], 46); L.label('대동강', 770, 196, 10, 0.6);
    L.river([[128, -20], [150, 60], [138, 150], [150, 240], [174, 330], [226, 410], [262, 500]], 22, { allShallow: true }); L.label('보통강', 112, 250, 9, 0.6);
    L.hill(290, 26, 130, 26, { inner: 0.1, peaks: 3, den: 1.1 }); L.label('영류산', 290, 12, 10);
    const wall = blob(cx, cy, 150, 94, 26, r, 0.12);
    const segs = L.wallLoop(wall, { hp: 720, post: 5, gates: [{ x: cx + 6, y: cy + 98, name: '대문' }, { x: cx - 8, y: cy - 98, name: '북문', ly: -9 }, { x: cx + 154, y: cy + 4, name: '동문', lx: 16, ly: 0 }, { x: cx - 154, y: cy - 4, name: '서문', lx: -16, ly: 0 }], towers: [{ x: cx + 104, y: cy - 70 }, { x: cx - 108, y: cy - 66 }, { x: cx + 108, y: cy + 68 }, { x: cx - 104, y: cy + 70 }] });
    L.postWalls(segs, 1);
    const south = segs.filter(s => s.kind === 'gate' && s.name === '대문')[0]; L.openGate = south.id;
    const keep = L.building({ art: 'gung', x: cx - 4, y: cy - 10, w: 32, hw: 7, h: 30, hp: 3400, name: '왕궁', keep: true }); L.keep = keep.id;
    L.houses([[cx - 62, cy - 34], [cx + 58, cy - 44], [cx + 86, cy - 6], [cx - 84, cy + 30], [cx + 70, cy + 44], [cx + 30, cy - 62], [cx - 104, cy - 14], [cx + 112, cy + 24], [cx - 36, cy + 58], [cx - 30, cy - 62]]);
    L.postBlock(cx + 6, cy + 62, 96, 24, 1500, 0, 1);      // 연남건이 성 밖으로 내보낼 군사
    L.postBlock(cx - 4, cy + 26, 120, 30, 4300, 0); L.postBlock(cx + 100, cy + 2, 46, 84, 3900, 0); L.postBlock(cx - 104, cy + 4, 46, 80, 3700, 0); L.postBlock(cx - 6, cy - 58, 150, 30, 4400, 0); L.postBlock(cx + 58, cy - 20, 30, 26, 1900, 0);
    L.woods(60, 400, 44, 50, 30); L.woods(880, 90, 50, 40, 30); L.woods(900, 400, 44, 50, 30); L.woods(40, 110, 30, 60, 22);
    L.fields(860, 250, 130, 90, 0.08); L.label('사천 들판', 866, 250, 10, 0.6); L.fields(650, 60, 90, 50, -0.06);
    L.road([[cx + 6, cy + 106], [430, 380], [400, 430], [396, 480]]); L.road([[cx - 8, cy - 106], [404, 70], [410, -4]]); L.road([[cx - 162, cy - 4], [200, 226], [150, 232], [60, 240], [-4, 244]]);
    const hq = L.building({ art: 'tentt', x: 330, y: 438, w: 26, hw: 6, h: 24, hp: 1100, side: 0, name: '이적 본진', hq: true }); L.hq = hq.id;
    [[290, 420], [372, 446], [300, 458], [470, 440], [500, 60], [330, 66], [80, 200], [70, 290]].forEach(g => L.deco.push({ art: 'gers', x: g[0], y: g[1], h: 14 }));
    L.blobs = [{ x: cx, y: cy + 152, rx: 196, ry: 28, w: 3 }, { x: cx, y: cy - 150, rx: 196, ry: 26, w: 3 }, { x: cx - 214, y: cy, rx: 28, ry: 118, w: 2 }, { x: cx + 204, y: cy, rx: 26, ry: 112, w: 2 }];
    L.spawn = [{ x0: 190, y0: 2, x1: 700, y1: 18, w: 4 }, { x0: 290, y0: 462, x1: 520, y1: 478, w: 4 }, { x0: 2, y0: 120, x1: 20, y1: 400, w: 2 }];
    L.start = { k9: [712, 84, 2.6], k2: [660, 120, PI], lah: [700, 100, PI], ddg: [cx, cy, 0], chunmoo: [724, 112, 2.6], bigyeok: [694, 142, 2.6] };
    L.sortie = { x: cx + 6, y: cy + 112, gx: 400, gy: 404 };
  };

  DS.buildLevel = function (si, seed, scale) { return new Level(si, seed, scale); };

  /* 땅 한 조각(240칸 네모)을 연필로 그린다. 조각에 걸친 것은 같은 시드로 그려 이음매가 맞는다 */
  DS.drawTile = function (L, tx, ty) {
    const x0 = tx * TILE, y0 = ty * TILE, pen = new DS.Pen(TILE, TILE, 1, { noFill: true, origin: [-x0, -y0] });
    for (const it of L.items) { if (it.bb[2] < x0 || it.bb[0] > x0 + TILE || it.bb[3] < y0 || it.bb[1] > y0 + TILE) continue; const rr = RNG(it.seed); pen.rng = RNG(it.seed ^ 0x9e37); it.fn(pen, rr); }
    // 맨땅의 풀 자국
    const rr = RNG(L.seed * 31 + tx * 977 + ty * 131 + 5);
    for (let i = 0; i < 260; i++) { const x = x0 + rr() * TILE, y = y0 + rr() * TILE; if (x >= L.ww || y >= L.wh) continue; const t = L.ter[L.cell(x, y)]; if (t === T.PLAIN && !L.sid[L.cell(x, y)]) { tick(pen, rr, x, y, x + 0.6, y - 1.6, 0.26, 0.4); tick(pen, rr, x + 1, y, x + 1.8, y - 1.3, 0.26, 0.36); } }
    const cv = pen.done(0.3), c = cv.getContext('2d'), S = DS.S;
    c.setTransform(1, 0, 0, 1, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const lb of L.labels) { if (lb.x < x0 - 60 || lb.x > x0 + TILE + 60 || lb.y < y0 - 12 || lb.y > y0 + TILE + 12) continue; c.font = '700 ' + Math.round(lb.px * S) + 'px ' + DS.FONT; c.globalAlpha = lb.a * 0.85; c.lineWidth = 2.2 * S; c.strokeStyle = DS.FILL; c.strokeText(lb.t, (lb.x - x0) * S, (lb.y - y0) * S); c.globalAlpha = lb.a; c.fillStyle = DS.INK; c.fillText(lb.t, (lb.x - x0) * S, (lb.y - y0) * S); }
    c.globalAlpha = 1;
    return cv;
  };
})();
