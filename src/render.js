/* 화면 그리기 — 연필로 그린 땅 조각 위에 구조물·병사·탄·터지는 것을 얹는다.
   병사는 수가 많아 한 명씩 점으로 찍는다. 적은 꽉 찬 먹색, 아군은 흰 옷에 갓이다. */
(function () {
  'use strict';
  const DS = window.DS, W = DS.W, H = DS.H, VH = DS.VH, S = DS.S, ART = DS.ART, PI = Math.PI, K = DS.K, CS = DS.CS, TILE = DS.TILE, T = DS.T;
  const FONT = "Gaegu, 'Nanum Pen Script', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
  DS.FONT = FONT;
  const SW = W * S, SH = VH * S;
  const fmt = DS.fmt = n => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  function Render(cv) {
    this.cv = cv; cv.width = W * S; cv.height = H * S;
    this.c = cv.getContext('2d', { alpha: false, desynchronized: true });
    this.paper = DS.makePaper(W * S, H * S, 11);
    this.tiles = {}; this.L = null; this.turn = 0; this.jr = DS.RNG(77);
    this.sol = DS.mk(SW, SH); this.sc = this.sol.getContext('2d'); this.img = this.sc.createImageData(SW, SH); this.u32 = new Uint32Array(this.img.data.buffer);
    this.mini = null; this.miniDyn = null; this.fc = 0;
  }
  const R = Render.prototype;

  /* 전장이 바뀌면 앞 전장의 땅 그림은 버린다 */
  R.prepare = function (g) {
    Object.keys(this.tiles).forEach(k => { this.tiles[k].width = this.tiles[k].height = 0; }); this.tiles = {};
    const L = this.L = g.L; this.ntx = Math.ceil(L.ww / TILE); this.nty = Math.ceil(L.wh / TILE);
    const kp = L.keep >= 0 ? L.structs[L.keep] : { x: L.ww / 2, y: L.wh / 2 };
    L.structs.forEach(s => {
      let cx = kp.x, cy = kp.y; if (s.side === 0 && s.kind === 'pal') { cx = kp.x; cy = kp.y; } if (L.camps && s.side === 1 && s.kind === 'pal') { let cp = L.camps[0], bd = 1e12; for (const q of L.camps) { const dd = (q.x - s.x) * (q.x - s.x) + (q.y - s.y) * (q.y - s.y); if (dd < bd) { bd = dd; cp = q; } } cx = cp.x; cy = cp.y; }
      s.rot = (Math.sin(s.a) * (s.x - cx) - Math.cos(s.a) * (s.y - cy)) > 0 ? s.a : s.a + PI;
    });
    this.tall = L.structs.filter(s => s.top).map(s => ({ s: s, y: s.y })).concat(L.deco.map(d => ({ d: d, y: d.y }))).sort((a, b) => a.y - b.y);
    DS.artNames(g.stage, g.wi).forEach(n => ART.get(n));
    this.miniBase(L); this.miniT = -99;
  };
  R.tile = function (tx, ty) { const k = tx + ty * 16; return this.tiles[k] || (this.tiles[k] = DS.drawTile(this.L, tx, ty)); };
  R.pump = function (g) {      // 아직 그리지 않은 땅 조각 하나를 그린다. 다 그렸으면 false
    if (!this.L) return false;
    const cx = Math.floor((g.cam.x + W / 2) / TILE), cy = Math.floor((g.cam.y + VH / 2) / TILE); let best = null, bd = 1e9;
    for (let ty = 0; ty < this.nty; ty++) for (let tx = 0; tx < this.ntx; tx++) if (!this.tiles[tx + ty * 16]) { const d = Math.abs(tx - cx) + Math.abs(ty - cy); if (d < bd) { bd = d; best = [tx, ty]; } }
    if (!best) return false; this.tile(best[0], best[1]); return true;
  };
  R.warm = function () { DS.WARM.forEach(n => ART.get(n)); };

  const fidx = (fi, n) => { const i = (fi | 0) % n; return i < 0 ? i + n : i; };      // 그림 번호가 음수여도(지도 왼쪽·위쪽 밖의 효과) 있는 장을 고른다
  R.spr = function (name, x, y, rot, sx, sy, fi, alpha) {
    const s = ART.get(name), c = this.c, f = s.frames[fidx(fi, s.frames.length)];
    if (alpha != null) c.globalAlpha = alpha;
    if (rot || (sx != null && sx !== 1) || (sy != null && sy !== 1)) {
      c.save(); c.translate(x * S, y * S); if (rot) c.rotate(rot); c.scale(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy);
      c.drawImage(f, -s.w * S / 2, -s.h * S / 2); c.restore();
    } else c.drawImage(f, Math.round((x - s.w / 2) * S), Math.round((y - s.h / 2) * S));
    if (alpha != null) c.globalAlpha = 1;
    return s;
  };
  /* 바닥 가운데를 (x, y)에 맞춰 세운 그림 */
  R.up = function (name, x, y, alpha, fi, sc, dy) {
    const s = ART.get(name), c = this.c, f = s.frames[fidx(fi, s.frames.length)], k = sc || 1;
    if (alpha != null) c.globalAlpha = alpha;
    c.drawImage(f, Math.round((x - s.w / 2 * k) * S), Math.round((y - (s.h - 3) * k + (dy || 0)) * S), Math.round(s.w * S * k), Math.round(s.h * S * k));
    if (alpha != null) c.globalAlpha = 1;
  };
  R.text = function (txt, x, y, px, align, alpha, weight) {
    const c = this.c; c.font = (weight || 700) + ' ' + Math.round(px * S) + 'px ' + FONT; c.textAlign = align || 'left'; c.textBaseline = 'middle'; c.wordSpacing = (-px * S * 0.14).toFixed(1) + 'px';
    c.lineWidth = Math.min(px * 0.22, 3) * S; c.strokeStyle = DS.FILL; c.lineJoin = 'round'; c.globalAlpha = (alpha == null ? 1 : alpha) * 0.8; c.strokeText(txt, x * S, y * S);
    c.globalAlpha = (alpha == null ? 1 : alpha) * 0.9; c.fillStyle = DS.INK; c.fillText(txt, x * S, y * S); c.globalAlpha = 1;
  };
  /* 출전 준비 화면 제목: 손글씨 그림(src/title.png)이 있으면 그것을, 없으면 글꼴로 쓴다 */
  R.titleReady = new Promise(function (done) {
    if (!DS.TITLE_PNG || typeof Image === 'undefined') return done();
    const im = new Image(); im.onload = function () { R.titleImg = im; done(); }; im.onerror = function () { done(); }; im.src = DS.TITLE_PNG;
  });
  R.title = function (x, y, w) {      // 가운데 (x, y), 너비 w칸
    const im = this.titleImg;
    if (!im) { this.text('동현맅', x, y, w / 3.1, 'center'); this.text('TM', x + w / 2 + 2, y - w / 9, 8, 'left', 0.88); return; }
    const h = w * im.height / im.width, c = this.c;
    this.text('TM', x + w / 2 + 3, y - h / 2 + 6, 8, 'left', 0.88);
    const dx = Math.round((x - w / 2) * S), dy = Math.round((y - h / 2) * S), dw = Math.round(w * S), dh = Math.round(h * S);
    c.save(); c.shadowColor = DS.FILL; c.shadowBlur = 3 * S; c.globalAlpha = 0.92; c.drawImage(im, dx, dy, dw, dh); c.drawImage(im, dx, dy, dw, dh); c.restore();      // 글씨 둘레에 종이 색을 번지게 깔아 뒤 그림과 가른다
  };
  /* 연필로 두 번 그은 네모 */
  R.box = function (x, y, w, h, seed, lw, alpha, fill) {
    const c = this.c, j = (n) => ((DS.hash('b' + (seed * 31 + n)) % 1000) / 1000 - 0.5) * 1.6 * S;
    if (fill != null) { c.globalAlpha = fill; c.fillStyle = DS.FILL; c.fillRect(x * S, y * S, w * S, h * S); }
    c.strokeStyle = DS.INK; c.lineCap = 'round'; c.lineWidth = (lw || 0.8) * S;
    for (let k = 0; k < 2; k++) {
      c.globalAlpha = (alpha == null ? 0.8 : alpha) * (k ? 0.5 : 1);
      const a = k * 8, x0 = x * S, y0 = y * S, x1 = (x + w) * S, y1 = (y + h) * S;
      c.beginPath();
      c.moveTo(x0 + j(a), y0 + j(a + 1)); c.lineTo(x1 + j(a + 2), y0 + j(a + 3)); c.lineTo(x1 + j(a + 4), y1 + j(a + 5)); c.lineTo(x0 + j(a + 6), y1 + j(a + 7)); c.closePath(); c.stroke();
    }
    c.globalAlpha = 1;
  };
  R.stroke = function (pts, lw, alpha) {      // 화면 칸으로 적은 꺾은선
    const c = this.c; c.strokeStyle = DS.INK; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = (lw || 0.7) * S; c.globalAlpha = alpha == null ? 0.85 : alpha;
    c.beginPath(); c.moveTo(pts[0][0] * S, pts[0][1] * S); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0] * S, pts[i][1] * S); c.stroke(); c.globalAlpha = 1;
  };
  /* 손으로 돌려 그린 동그라미 */
  R.ring = function (x, y, r, lw, alpha, seed, ry) {
    const c = this.c, n = Math.max(10, Math.min(40, Math.round(r * 1.2))), ph = (seed || 0) * 1.7; c.strokeStyle = DS.INK; c.lineCap = 'round'; c.lineWidth = (lw || 0.7) * S; c.globalAlpha = alpha == null ? 0.8 : alpha;
    c.beginPath(); for (let i = 0; i <= n + 1; i++) { const a = ph + i / n * 6.2832, q = r * (1 + 0.05 * Math.sin(a * 3 + ph * 2) + 0.03 * Math.sin(a * 7 + ph)); const px = (x + Math.cos(a) * q) * S, py = (y + Math.sin(a) * q * (ry || 1)) * S; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke(); c.globalAlpha = 1;
  };
  R.wash = function (alpha) { const c = this.c; c.globalAlpha = alpha; c.drawImage(this.paper, 0, 0); c.globalAlpha = 1; };
  R.bar = function (x, y, w, h, fr) {
    const c = this.c; c.globalAlpha = 0.75; c.fillStyle = DS.FILL; c.fillRect(x * S, y * S, w * S, h * S);
    c.globalAlpha = 0.72; c.fillStyle = DS.INK; c.fillRect(x * S, y * S, w * Math.max(0, Math.min(1, fr)) * S, h * S);
    c.globalAlpha = 0.9; c.strokeStyle = DS.INK; c.lineWidth = 0.7 * S; c.strokeRect(x * S - 1, y * S - 1, w * S + 2, h * S + 2); c.globalAlpha = 1;
  };

  R.draw = function (g, bare) {      // bare: 계기판 없이 장면만 (출전 준비 화면의 시범)
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    c.drawImage(this.paper, 0, 0);
    if (!g) return;
    this.fc++;
    this.scene(g);
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (bare) return;
    c.drawImage(this.paper, 0, VH * S, W * S, (H - VH) * S, 0, VH * S, W * S, (H - VH) * S);
    this.hud(g);
    if (this.turn > 0) this.pageTurn(this.turn);
  };

  /* 땅에 남는 자국: 쓰러진 병사, 포탄 구덩이, 흩어진 돌. 땅 조각 그림에 곧바로 그려 넣는다 */
  R.decals = function (g) {
    const q = g.dq, r = this.jr; let n = Math.min(q.length, 500);
    for (let i = 0; i < n; i++) {
      const d = q[i], tx = Math.floor(d[1] / TILE), ty = Math.floor(d[2] / TILE), tl = this.tiles[tx + ty * 16]; if (!tl || tx < 0 || ty < 0) continue;
      const c = tl.getContext('2d'), x = (d[1] - tx * TILE) * S, y = (d[2] - ty * TILE) * S; c.setTransform(1, 0, 0, 1, 0, 0); c.strokeStyle = DS.INK; c.fillStyle = DS.INK; c.lineCap = 'round';
      if (d[0] === 4) { blood(c, x, y, (d[3] || 1) * 2.2, r); c.globalAlpha = 1; continue; }
      if (d[0] === 0 || d[0] === 1) { blood(c, x, y, 4.6 + r() * 3.4, r); c.strokeStyle = DS.INK; c.fillStyle = DS.INK; }
      if (d[0] === 0) { const a = r() * PI, l = 2.6 + r() * 1.6; c.globalAlpha = 0.5 + r() * 0.3; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); c.beginPath(); c.arc(x + Math.cos(a) * (l + 1), y + Math.sin(a) * (l + 1), 1.1, 0, 6.3); c.fill(); }
      else if (d[0] === 1) { const a = r() * PI, l = 2.6 + r() * 1.4; c.globalAlpha = 0.75; c.lineWidth = 3; c.strokeStyle = DS.FILL; c.beginPath(); c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); c.strokeStyle = DS.INK; c.lineWidth = 0.9; c.globalAlpha = 0.65; c.strokeRect(x - 2.4, y - 1.6, 4.8, 3.2); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 3, y - 2.4); c.lineTo(x + 3, y - 2.4); c.stroke(); }
      else if (d[0] === 2) {
        const R0 = (d[3] || 6) * S; c.globalAlpha = 0.42; c.fillStyle = DS.FILL; c.beginPath(); c.arc(x, y, R0 * 0.9, 0, 6.3); c.fill(); c.fillStyle = DS.INK;
        const m = Math.round(R0 * 0.9); for (let k = 0; k < m; k++) { const a = r() * 6.2832, q0 = R0 * (0.25 + r() * 0.5), q1 = q0 + R0 * (0.12 + r() * 0.4); c.globalAlpha = 0.22 + r() * 0.36; c.lineWidth = 0.7 + r() * 1.1; c.beginPath(); c.moveTo(x + Math.cos(a) * q0, y + Math.sin(a) * q0 * 0.8); c.lineTo(x + Math.cos(a) * q1, y + Math.sin(a) * q1 * 0.8); c.stroke(); }
        c.globalAlpha = 0.5; c.lineWidth = 1.3; c.beginPath(); for (let k = 0; k <= 14; k++) { const a = k / 14 * 6.2832 + 0.4, qq = R0 * 0.36 * (0.8 + r() * 0.4); if (k) c.lineTo(x + Math.cos(a) * qq, y + Math.sin(a) * qq * 0.8); else c.moveTo(x + Math.cos(a) * qq, y + Math.sin(a) * qq * 0.8); } c.stroke();
      } else { const s = (d[3] || 1) * 2.4; c.globalAlpha = 0.7; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x - s, y); c.lineTo(x - s * 0.3, y - s * 0.8); c.lineTo(x + s * 0.8, y - s * 0.5); c.lineTo(x + s, y + s * 0.3); c.closePath(); c.stroke(); c.globalAlpha = 0.14; c.fill(); }
      c.globalAlpha = 1;
    }
    q.splice(0, n);
  };

  /* 피: 빨간 색연필로 문지른 자국. 겹칠수록 짙어진다 */
  function blood(c, x, y, R0, r) {
    c.strokeStyle = DS.RED; c.fillStyle = DS.RED; c.lineCap = 'round';
    c.globalAlpha = 0.16 + r() * 0.14; c.beginPath(); c.ellipse(x + (r() - 0.5) * 2, y + 0.8, R0 * (0.8 + r() * 0.5), R0 * (0.46 + r() * 0.3), (r() - 0.5) * 0.8, 0, 6.3); c.fill();
    const m = 2 + ((R0 * 0.5) | 0), a = -0.6 + (r() - 0.5) * 0.5, ca = Math.cos(a), sa = Math.sin(a); c.lineWidth = 1.2;
    for (let k = 0; k < m; k++) { const px = x + (r() - 0.5) * R0 * 1.7, py = y + 0.8 + (r() - 0.5) * R0, l = R0 * (0.3 + r() * 0.6); c.globalAlpha = 0.3 + r() * 0.4; c.beginPath(); c.moveTo(px - ca * l, py - sa * l); c.lineTo(px + ca * l, py + sa * l); c.stroke(); }
  }
  /* 병사 도장: 글자 그림을 화소 자리로 바꾼다. # 먹 · + 옅은 먹 · o 종이. 맨 아랫줄의 ax째 칸이 발 */
  function stamp(rows, ax, legs) {
    const mk = (rs, a) => {
      const off = [], col = [], h = rs.length, w = rs[0].length, at = (i, j) => j >= 0 && j < h && i >= 0 && i < w && rs[j][i] !== '.';
      for (let j = -1; j < h - 1; j++) for (let i = -1; i <= w; i++) if (!at(i, j) && (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1))) { off.push((j - (h - 1)) * SW + (i - a)); col.push(2); }      // 종이 색 테두리: 무리 속에서도 한 명씩 보인다
      rs.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch === '.') continue; off.push((j - (h - 1)) * SW + (i - a)); col.push(ch === '#' ? 0 : ch === '+' ? 1 : 2); } });
      return { off: Int32Array.from(off), col: Uint8Array.from(col) };
    };
    const rev = q => q.split('').reverse().join(''), w = rows[0].length, A = rows.concat([legs[0]]), B = rows.concat([legs[1]]);
    return [mk(A, ax), mk(B, ax), mk(A.map(rev), w - 1 - ax), mk(B.map(rev), w - 1 - ax)];      // [서기, 걷기, 뒤집은 서기, 뒤집은 걷기]
  }
  const HORSE = ['+########..', '.########..'], HL = ['.#.#..#.#..', '..##..##...'], FL = ['..+.+..', '...+...'];
  const STAMP = {
    m: [      // 몽골군: 귀덮개 달린 뾰족한 털모자
      stamp(['...#...', '..###..', '.#####.', '.#ooo#.', '..###..', '.#####.', '..###..'], 3, FL),
      stamp(['...#.....', '..###....', '.#####...', '.#ooo#.+.', '..###...+', '.#####..+', '..###..+.'], 3, ['..+.+....', '...+.....']),
      stamp(['....#......', '...###.....', '..#####....', '..#ooo#.##.', '...###.###.'].concat(HORSE), 4, HL)],
    j: [      // 일본군: 진가사와 긴 창, 조총수는 총을 겨누고, 말 탄 무사는 뿔 달린 투구
      stamp(['........#', '........#', '...#....#', '.#####..#', '#######.#', '..ooo...#', '..###...#', '..###...#'], 3, ['..+.+...#', '...+....#']),
      stamp(['...#......', '.#####....', '#######...', '..ooo.....', '..###.....', '.#########', '..###.....'], 3, ['..+.+.....', '...+......']),
      stamp(['..#...#....', '..#...#....', '...###.....', '..#####....', '...ooo..##.', '...###.###.'].concat(HORSE), 4, HL)],
    q: [      // 청군: 꼭지가 솟은 투구
      stamp(['...#...', '...#...', '..###..', '.#####.', '..ooo..', '..###..', '.#####.', '..###..'], 3, FL),
      stamp(['...#.....', '...#.....', '..###....', '.#####...', '..ooo..+.', '..###...+', '.#####..+', '..###..+.'], 3, ['..+.+....', '...+.....']),
      stamp(['....#......', '....#......', '...###.....', '..#####....', '...ooo..##.', '...###.###.'].concat(HORSE), 4, HL)],
    t: [      // 나당 연합군: 둥근 투구에 목가리개, 창을 세운 보병
      stamp(['......#', '..##..#', '.####.#', '#ooo#.#', '.###..#', '#####.#', '.###..#'], 2, ['.+.+..#', '..+...#']),
      stamp(['..##.....', '.####....', '#ooo#..+.', '.###....+', '#####...+', '.###...+.'], 2, ['.+.+.....', '..+......']),
      stamp(['...##......', '..####.....', '.#ooo#..##.', '..###..###.'].concat(HORSE), 4, HL)],
    h: [      // 한나라군: 두건에 극을 세운 보병, 쇠뇌수, 기병
      stamp(['......#', '.##..##', '.####.#', '.ooo..#', '.###..#', '#####.#', '.###..#'], 2, ['.+.+..#', '..+...#']),
      stamp(['.##......', '.####....', '.ooo..#..', '.########', '#####.#..', '.###.....'], 2, ['.+.+.....', '..+......']),
      stamp(['...##......', '..####.....', '..ooo#..##.', '..###..###.'].concat(HORSE), 4, HL)],
    s: [      // 신라군: 깃 둘을 꽂은 투구
      stamp(['..#.#..', '..###..', '.#####.', '..ooo..', '..###..', '.#####.', '..###..'], 3, FL),
      stamp(['..#.#....', '..###....', '.#####...', '..ooo..+.', '..###...+', '.#####..+', '..###..+.'], 3, ['..+.+....', '...+.....']),
      stamp(['...#.#.....', '...###.....', '..#####....', '...ooo..##.', '...###.###.'].concat(HORSE), 4, HL)],
    c: (() => {      // 중공군: 귀덮개 모자와 솜옷. 소총수와 기관총수
      const a = stamp(['.###....', '#####...', '#ooo#..#', '.###..#.', '.#####..', '.###....'], 2, ['.+.+....', '..+.....']), b = stamp(['.###.....', '#####....', '#ooo#....', '.########', '.###.....'], 2, ['.+.+.....', '..+......']);
      return [a, b, a]; })(),
    k: stamp(['..###..', '.#####.', '..ooo..', '.#####.', '.#####.', '..###..'], 3, FL),      // 국군 · 유엔군: 철모
    a: stamp(['..###..', '..###..', '#######', '..ooo..', '.#ooo#.', '.#ooo#.', '.#ooo#.'], 3, FL)      // 조선군: 갓과 흰 옷
  };
  DS.HAT = { '몽골군': 'm', '일본군': 'j', '일본 수군': 'j', '청군': 'q', '나당 연합군': 't', '한나라군': 'h', '신라군': 's', '당 수군': 't', '중공군': 'c' };
  const hexU32 = h => { const v = parseInt(h.slice(1), 16); return (0xff000000 | ((v & 0xff) << 16) | (v & 0xff00) | (v >> 16)) >>> 0; };
  /* 병사 한 명 한 명을 점으로 찍는다 */
  R.soldiers = function (g, cx, cy) {
    const u = this.u32, n = g.n, x = g.x, y = g.y, st = g.st, sd = g.sd, ty = g.ty, tg = g.tg, ps = g.ps, INK = hexU32(DS.INK), PAP = hexU32(DS.FILL), INK2 = (INK & 0x00ffffff) | 0xc8000000, INK3 = (INK & 0x00ffffff) | 0xa0000000;
    u.fill(0);
    const x0 = cx - 3, x1 = cx + W + 3, y0 = cy - 1, y1 = cy + VH + 3, wob = g.t >> 3, ST = STAMP[DS.HAT[g.S.foe] || 'q'], SA = STAMP[g.S.allyHat] || STAMP.a, kx = g.keepS ? g.keepS.x : 0, C = this.sc3 || (this.sc3 = new Uint32Array(3));
    C[1] = INK3; C[2] = PAP;
    for (let i = 0; i < n; i++) {
      if (!st[i]) continue; const X = x[i], Y = y[i]; if (X < x0 || X > x1 || Y < y0 || Y > y1) continue;
      const px = ((X - cx) * S) | 0, py = ((Y - cy) * S) | 0; if (px < 11 || py < 12 || px >= SW - 11 || py >= SH - 1) continue;
      const o = py * SW + px, h = (i * 2654435761) >>> 0, walk = st[i] === 1 && ((h + wob) & 1) ? 1 : 0; let m;
      if (sd[i] === 0) { m = ST[ty[i]][walk + (X > kx ? 2 : 0)]; C[0] = (h & 3) === 0 ? INK2 : INK; }
      else if (tg[i] >= 2 || (st[i] === 2 && ps[i] < 0)) { u[o - SW * 2] = INK; u[o - SW * 2 + 1] = INK; u[o - SW] = INK3; u[o - SW + 1] = INK3; u[o] = INK3; continue; }      // 빽빽이 선 진의 군사는 작게 그린다
      else { m = SA[walk]; C[0] = INK; }
      const off = m.off, col = m.col; for (let k = 0, kn = off.length; k < kn; k++) u[o + off[k]] = C[col[k]];
    }
    this.sc.putImageData(this.img, 0, 0);
    this.c.drawImage(this.sol, 0, 0);
  };

  const stage = s => s.dead ? 3 : s.hp > s.hp0 * 0.66 ? 0 : s.hp > s.hp0 * 0.33 ? 1 : 2;
  R.scene = function (g) {
    const c = this.c, L = g.L, P = g.P, t = g.t, jr = this.jr;
    const shk = g.shake > 0.1 ? g.shake : 0, cx = Math.round((g.cam.x + (shk ? (jr() - 0.5) * shk * 1.6 : 0)) * S) / S, cy = Math.round((g.cam.y + (shk ? (jr() - 0.5) * shk * 1.6 : 0)) * S) / S;
    c.save(); c.beginPath(); c.rect(0, 0, SW, SH); c.clip();
    try { this.sceneIn(g, cx, cy); } finally { c.restore(); }      // 그리다 멈춰도 전장 틀(자르기)이 계기판과 고르기 화면에 남지 않게 한다
  };
  R.sceneIn = function (g, cx, cy) {
    const c = this.c, L = g.L, P = g.P, t = g.t, jr = this.jr;
    this.decals(g);
    // 땅
    const tx0 = Math.max(0, Math.floor(cx / TILE)), tx1 = Math.min(this.ntx - 1, Math.floor((cx + W) / TILE)), ty0 = Math.max(0, Math.floor(cy / TILE)), ty1 = Math.min(this.nty - 1, Math.floor((cy + VH) / TILE));
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) c.drawImage(this.tile(tx, ty), Math.round((tx * TILE - cx) * S), Math.round((ty * TILE - cy) * S));
    const on = (x, y, m) => x > cx - m && x < cx + W + m && y > cy - m && y < cy + VH + m;
    // 성벽과 목책
    for (const s of L.structs) { if (s.kind === 'bld' || !on(s.x, s.y, 14)) continue; const d = stage(s), hx = s.hit ? (jr() - 0.5) * 0.9 : 0; this.spr((s.kind === 'pal' ? (s.art || 'pal') : 'wall') + d, s.x - cx + hx, s.y - cy + hx, d === 3 ? s.a : s.rot, 1, 1, s.v); }
    // 물 위 · 땅 위의 큰 것
    for (const e of g.ents) { if (e.dead || !on(e.x, e.y, 20)) continue;
      if (L.sea || e.wet) { if (Math.abs(e.vx) + Math.abs(e.vy) > 0.12) { const bx = e.x - Math.cos(e.a) * (e.r + 2), by = e.y - Math.sin(e.a) * (e.r + 2); this.stroke([[bx - cx, by - cy - 1.4], [bx - cx - Math.cos(e.a) * 5, by - cy - Math.sin(e.a) * 5 - 2.4]], 0.4, 0.3); this.stroke([[bx - cx, by - cy + 1.4], [bx - cx - Math.cos(e.a) * 5, by - cy - Math.sin(e.a) * 5 + 2.4]], 0.4, 0.3); } this.spr(e.k === 'naru' && !e.load ? 'narue' : e.k, e.x - cx, e.y - cy + (e.side ? Math.sin(t * 0.05 + e.x) * 0.3 : 0), e.a, 1, 1, (t >> 4) + (e.x | 0)); if (e.hq || e.keep) this.ring(e.x - cx, e.y - cy, e.r + 5, 0.5, 0.5, 3); }
      else this.spr(e.k === 'cat' && e.fire ? 'catf' : e.k, e.x - cx + (e.k === 'hongi' && e.fire ? e.fire * 0.12 : 0), e.y - cy + (e.work ? Math.sin(t * 0.5) * 0.4 : 0), 0, Math.cos(e.a) < -0.2 ? -1 : 1, 1, 0);
    }
    // 내 차량 · 함 (하늘을 나는 것은 맨 위에 그린다)
    if (!P.off && !P.air) this.vehicle(g, cx, cy);
    if (!L.sea) this.soldiers(g, cx, cy);
    // 우뚝 선 것: 위쪽부터 차례로
    for (const o of this.tall) {
      if (o.d) { if (on(o.d.x, o.d.y, 20)) this.up(o.d.art, o.d.x - cx, o.d.y - cy + 3); continue; }
      const s = o.s; if (!on(s.x, s.y, 46)) continue; const d = stage(s), hx = s.hit ? (jr() - 0.5) * 1.1 : 0, a = s.top.art;
      if (s.dead && t - s.fallT < 34) { const k = (t - s.fallT) / 34; this.up(a + 3, s.x - cx, s.y - cy + 3, k); this.up(a + 2, s.x - cx + (jr() - 0.5) * 2, s.y - cy + 3, 1 - k, 0, 1, k * 10); }
      else this.up(a + d, s.x - cx + hx, s.y - cy + 3);
    }
    // 탄
    for (const p of g.pr) { const q = p.t / p.T, x = p.x0 + (p.x1 - p.x0) * q, y = p.y0 + (p.y1 - p.y0) * q, z = Math.sin(q * PI) * p.h; if (!on(x, y - z, 30) && !on(x, y, 30)) continue;
      const q2 = Math.min(1, q + 0.03), z2 = Math.sin(q2 * PI) * p.h, ang = Math.atan2((p.y1 - p.y0) * (q2 - q) - (z2 - z), (p.x1 - p.x0) * (q2 - q));
      c.globalAlpha = 0.22; c.fillStyle = DS.INK; c.beginPath(); c.ellipse((x - cx) * S, (y - cy) * S, 2.4 * S, 1.2 * S, 0, 0, 6.3); c.fill(); c.globalAlpha = 1;
      if (p.k === 'msl') this.spr('msl', x - cx, y - z - cy, ang, 1.5, 1.5); else if (p.k === 'atgm') this.spr('msl', x - cx, y - z - cy, ang, 0.8, 0.8); else if (p.k === 'stone') this.spr('stone', x - cx, y - z - cy, q * 9, 1.2, 1.2); else if (p.k === 'ball') this.spr('stone', x - cx, y - z - cy, 0, 0.6, 0.6); else this.spr('shell', x - cx, y - z - cy, ang, p.k === 'rocket' ? 0.9 : 1.3, p.k === 'rocket' ? 0.9 : 1.3);
    }
    this.effects(g, cx, cy, on);
    if (P.air) this.vehicle(g, cx, cy);
    this.aim(g, cx, cy);
    if (g.stage === 1 && g.ev.rain && t < 9000) { c.strokeStyle = DS.INK; c.lineWidth = 1; c.globalAlpha = 0.3; c.beginPath(); for (let i = 0; i < 90; i++) { const x = jr() * SW * 1.1, y = jr() * SH; c.moveTo(x, y); c.lineTo(x - 8, y + 30); } c.stroke(); c.globalAlpha = 1; }
  };

  R.vehicle = function (g, cx, cy) {
    const P = g.P, t = g.t, x = P.x - cx, y = P.y - cy, c = this.c, jr = this.jr, st = P.stun > 0, jx = st ? (jr() - 0.5) * 0.6 : 0;
    if (P.w === 'k9' || P.w === 'k2' || P.w === 'chunmoo' || P.w === 'bigyeok' || P.w === 'chunho') {
      const h = P.w + 'h', tu = P.w + 't', rc = P.w === 'chunmoo' ? 0 : P.fire * 0.35, bk = P.w === 'k9' ? 2 : P.w === 'chunmoo' ? 4 : P.w === 'bigyeok' ? 3 : 0, bd = P.w === 'chunmoo' ? 5 : P.w === 'bigyeok' ? 9 : 20;
      this.spr(h, x + jx, y, P.hd, 1, 1, P.mv ? (t >> 2) : 0);
      this.spr(tu, x + jx - Math.cos(P.td) * rc - Math.cos(P.hd) * bk, y - Math.sin(P.td) * rc - Math.sin(P.hd) * bk, P.td, 1, 1, 0);
      if (P.w === 'chunho') { if (P.fire > 3) for (const sg of [-1, 1]) this.spr('burst', x + Math.cos(P.td) * 14 - Math.sin(P.td) * 3.1 * sg, y + Math.sin(P.td) * 14 + Math.cos(P.td) * 3.1 * sg, t + sg, 0.2, 0.2, t + sg); }      // 포 둘의 포구 불꽃
      else if (P.fire > 4) this.spr('burst', x - Math.cos(P.hd) * bk + Math.cos(P.td) * bd, y - Math.sin(P.hd) * bk + Math.sin(P.td) * bd, t, 0.36, 0.36, t);
    } else if (P.ship) {
      const hl = P.hl || 24, gl = hl - 3.4;
      if (P.v > 0.1) for (let k = 0; k < 4; k++) { const d = hl + 6 + k * 9 + (t % 9), w = 4 + k * 2.4; this.stroke([[x - Math.cos(P.hd) * d - Math.sin(P.hd) * w, y - Math.sin(P.hd) * d + Math.cos(P.hd) * w], [x - Math.cos(P.hd) * (d + 6) - Math.sin(P.hd) * (w + 1.6), y - Math.sin(P.hd) * (d + 6) + Math.cos(P.hd) * (w + 1.6)]], 0.45, 0.4 - k * 0.08); this.stroke([[x - Math.cos(P.hd) * d + Math.sin(P.hd) * w, y - Math.sin(P.hd) * d - Math.cos(P.hd) * w], [x - Math.cos(P.hd) * (d + 6) + Math.sin(P.hd) * (w + 1.6), y - Math.sin(P.hd) * (d + 6) - Math.cos(P.hd) * (w + 1.6)]], 0.45, 0.4 - k * 0.08); }
      this.spr(P.ffg ? 'ffg' : 'ddg', x + jx, y, P.hd, 1, 1, t >> 4);
      const gx = x + Math.cos(P.hd) * gl, gy = y + Math.sin(P.hd) * gl; this.stroke([[gx, gy], [gx + Math.cos(P.td) * 5, gy + Math.sin(P.td) * 5]], 0.9, 1);
      if (P.fire > 3) this.spr('burst', gx + Math.cos(P.td) * 8, gy + Math.sin(P.td) * 8, t, 0.3, 0.3, t);
    } else {
      c.globalAlpha = 0.16; c.fillStyle = DS.INK; c.beginPath(); c.ellipse((x + 9) * S, (y + 15) * S, 9 * S, 4 * S, P.hd, 0, 6.3); c.fill(); c.globalAlpha = 1;
      this.spr('lah', x + jx, y + Math.sin(t * 0.08) * 0.6, P.hd, 1, 1, 0); this.spr('rotor', x + Math.cos(P.hd) * 1, y + Math.sin(P.hd) * 1 + Math.sin(t * 0.08) * 0.6, 0, 1, 1, t >> 1);
    }
    if (st && (t >> 2) % 3 === 0) this.spr('puff', x + (jr() - 0.5) * 8, y - 4 - jr() * 6, 0, 1.2, 1.2, t);
  };

  /* 조준 표시 */
  /* 종이색 밑칠: 병사가 빽빽한 곳에서도 표식이 묻히지 않게 한다 */
  R.halo = function (x, y, r, a) { const c = this.c; c.globalAlpha = a == null ? 0.4 : a; c.fillStyle = DS.FILL; c.beginPath(); c.arc(x * S, y * S, r * S, 0, 6.3); c.fill(); c.globalAlpha = 1; };
  R.pring = function (x, y, r, lw, a) { const c = this.c; c.globalAlpha = a == null ? 0.85 : a; c.strokeStyle = DS.FILL; c.lineWidth = lw * S; c.beginPath(); c.arc(x * S, y * S, r * S, 0, 6.3); c.stroke(); c.globalAlpha = 1; };
  R.pline = function (pts, lw, a) { const c = this.c; c.globalAlpha = a == null ? 0.85 : a; c.strokeStyle = DS.FILL; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = lw * S; c.beginPath(); pts.forEach((q, i) => { if (i) c.lineTo(q[0] * S, q[1] * S); else c.moveTo(q[0] * S, q[1] * S); }); c.stroke(); c.globalAlpha = 1; };
  R.cross = function (x, y) {      // 조준 십자
    this.halo(x, y, 7, 0.78); this.pring(x, y, 7, 1.6, 0.9); this.ring(x, y, 7, 0.5, 0.75, 3);
    this.stroke([[x - 6, y], [x - 1.8, y]], 1.1, 1); this.stroke([[x + 1.8, y], [x + 6, y]], 1.1, 1); this.stroke([[x, y - 6], [x, y - 1.8]], 1.1, 1); this.stroke([[x, y + 1.8], [x, y + 6]], 1.1, 1);
  };
  R.bracket = function (x, y, q, lw) {      // 잠근 표적의 네 귀
    const d4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]], m = Math.max(3, q * 0.45);
    d4.forEach(d => { const pts = [[x + d[0] * q, y + d[1] * (q - m)], [x + d[0] * q, y + d[1] * q], [x + d[0] * (q - m), y + d[1] * q]]; this.pline(pts, lw + 1.6); this.stroke(pts, lw, 1); });
  };
  R.tag = function (txt, x, y, px) {      // 종이색 바탕 위의 작은 글
    const c = this.c, w = txt.length * px * 0.92 + 4; c.globalAlpha = 0.86; c.fillStyle = DS.FILL; c.fillRect((x - w / 2) * S, (y - px * 0.62) * S, w * S, px * 1.24 * S); c.globalAlpha = 1; this.text(txt, x, y, px, 'center', 1);
  };
  R.aim = function (g, cx, cy) {
    const P = g.P, t = g.t, c = this.c;
    if (g.mode !== 'play') return;
    const KX = DS.touch ? 'A' : 'X', KZ = DS.touch ? 'B' : 'Z', KS = DS.touch ? '전장 누르기' : 'Shift', MR = (P.ffg ? K.HR : K.MSL).r;
    if (P.ship && !P.off && !P.aim) {      // 조타 상태의 함: 함이 스스로 고른 표적을 화면에 적는다
      const sx = P.x - cx, sy = P.y - cy, gl = (P.hl || 24) - 3.4, gx = sx + Math.cos(P.hd) * gl, gy = sy + Math.sin(P.hd) * gl;
      if (!P.ffg) { c.setLineDash([1.2 * S, 5 * S]); this.ring(sx, sy, K.PHX_RANGE, 0.4, 0.34, 1); c.setLineDash([]); }
      P.mt.forEach((q, i) => {      // 유도탄이 떨어질 무리
        const x = q[0] - cx, y = q[1] - cy; this.halo(x, y, MR, 0.2); this.pring(x, y, MR, 2); c.setLineDash([3 * S, 2.4 * S]); this.ring(x, y, MR, 0.7, 0.8, i + ((t >> 4) & 3)); c.setLineDash([]);
        this.tag(P.ffg ? '해룡' : String(i + 1), x, y - MR - 1, 7.5);
      });
      if (P.mt.length) this.tag(KS + (P.ffg ? ' 해룡 발사' : ' 유도탄 ' + Math.min(P.mt.length, P.am3) + '발'), sx, sy - 15, 7);
      if (P.ht) { const x = P.ht.x - cx, y = P.ht.y - cy, q = (P.ht.r || 8) + 7 + Math.sin(t * 0.2), pts = [[x, y - q], [x + q, y], [x, y + q], [x - q, y], [x, y - q]]; this.pline(pts, 2.2); this.stroke(pts, 0.7, 0.95); this.tag(KZ + ' 해성', x, y + q + 5, 7); }
      if (P.lock) {
        const x = P.ax - cx, y = P.ay - cy, q = (P.lock === 1 && P.gt ? (P.gt.r || 6) : 5) + 4 + Math.sin(t * 0.2);
        this.pline([[gx, gy], [x, y]], 1.6, 0.5); c.setLineDash([1.5 * S, 3 * S]); this.stroke([[gx, gy], [x, y]], 0.5, 0.75); c.setLineDash([]);
        if (P.lock === 2) { this.halo(x, y, K.G5.r, 0.22); this.pring(x, y, K.G5.r, 1.8); this.ring(x, y, K.G5.r, 0.6, 0.75, (t >> 4) & 3); }
        this.bracket(x, y, q, 0.8); this.tag(KX + ' 함포', x, y - q - 5, 7);
      }
    }
    if (P.aim) {
      const r = P.w === 'k9' ? (P.shell ? K.DP.r : K.HE.r) : P.w === 'chunmoo' ? K.CM_SPREAD + K.R130.r : P.w === 'bigyeok' ? K.MT.r : P.off ? (g.L.shipGun ? K.G5.r : MR) : K.G5.r, x = P.ax - cx, y = P.ay - cy;
      this.halo(x, y, r, r > 40 ? 0.18 : 0.26); this.pring(x, y, r, 2.2);
      c.setLineDash([3 * S, 2.4 * S]); this.ring(x, y, r, 0.8, 0.85, (t >> 4) & 3); c.setLineDash([]);
      if (P.off || P.ship) { this.pring(x, y, MR, 1.4, 0.6); this.ring(x, y, MR, 0.4, 0.45, 2); } else if (P.w === 'chunmoo') { this.pring(x, y, K.R239.r, 1.4, 0.6); this.ring(x, y, K.R239.r, 0.4, 0.45, 2); }
      this.cross(x, y);
      if (Math.hypot(P.ax - P.x, P.ay - P.y) < (P.w === 'k9' ? 34 : P.w === 'chunmoo' ? K.CM_MIN : P.w === 'bigyeok' ? K.BG_MIN : 0)) this.tag('너무 가깝다', x, y - r - 5, 8);
    } else if (P.w === 'k2') { const x = P.x - cx, y = P.y - cy, pts = [[x + Math.cos(P.td) * 24, y + Math.sin(P.td) * 24], [x + Math.cos(P.td) * 110, y + Math.sin(P.td) * 110]]; this.pline(pts, 1.8, 0.55); c.setLineDash([1.5 * S, 4 * S]); this.stroke(pts, 0.6, 0.8); c.setLineDash([]); }
    else if (P.w === 'chunho') {      // 포탑이 겨눈 줄. 자동으로 표적을 잡았으면 그 줄 끝에 표식을 단다
      const x = P.x - cx, y = P.y - cy, far = !P.man && P.tq ? Math.max(40, Math.min(K.CH_RANGE, P.tz)) : 110, pts = [[x + Math.cos(P.td) * 20, y + Math.sin(P.td) * 20], [x + Math.cos(P.td) * far, y + Math.sin(P.td) * far]]; this.pline(pts, 1.8, 0.55); c.setLineDash([1.5 * S, 4 * S]); this.stroke(pts, 0.6, 0.8); c.setLineDash([]);
      if (!P.man && P.tq) { const q = 5 + Math.sin(t * 0.2); this.bracket(pts[1][0], pts[1][1], q, 0.8); }
    }
    else if (P.w === 'lah') { const x = P.x - cx + Math.cos(P.hd) * 120, y = P.y - cy + Math.sin(P.hd) * 120; this.halo(x, y, 6, 0.6); this.pring(x, y, 5.4, 1.8); this.ring(x, y, 5.4, 0.7, 0.9, 1); this.stroke([[x - 2.4, y], [x + 2.4, y]], 0.7, 0.95); this.stroke([[x, y - 2.4], [x, y + 2.4]], 0.7, 0.95); }
    // 화면 밖의 지킬 곳을 가리킨다
    const kp = g.keepS || g.keepE; if (kp && (kp.x < cx || kp.x > cx + W || kp.y < cy || kp.y > cy + VH)) { const a = Math.atan2(kp.y - (cy + VH / 2), kp.x - (cx + W / 2)), ex = Math.max(14, Math.min(W - 14, W / 2 + Math.cos(a) * 400)), ey = Math.max(22, Math.min(VH - 12, VH / 2 + Math.sin(a) * 400)); this.stroke([[ex - Math.cos(a - 0.5) * 6, ey - Math.sin(a - 0.5) * 6], [ex, ey], [ex - Math.cos(a + 0.5) * 6, ey - Math.sin(a + 0.5) * 6]], 0.9, 0.9); this.tag(g.S.keepName, ex - Math.cos(a) * 12, ey - Math.sin(a) * 10, 7.5); }
  };

  R.effects = function (g, cx, cy, on) {
    const c = this.c, t = g.t;
    for (const e of g.fx) {
      if (e.t < 0) continue; const k = e.t / e.T, x = e.x - cx, y = e.y - cy; if (!on(e.x, e.y - (e.z || 0), 50)) continue;
      switch (e.k) {
        case 'ring': this.ring(x, y, e.r + (e.R - e.r) * (1 - (1 - k) * (1 - k)), 1.3 * (1 - k) + 0.3, 0.9 * (1 - k), e.t & 3, 0.82); break;
        case 'flash': { const s = e.r / 15 * (0.55 + 0.6 * Math.min(1, k * 2.2)); this.spr('burst', x, y, e.s, s, s, e.s + (e.t >> 1), k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4); break; }
        case 'dust': { const s = e.s * (0.6 + k * 0.9); this.spr('dust', x, y, 0, s, s, (e.t >> 3) + (e.x | 0), 0.75 * (1 - k * k)); break; }
        case 'puff': this.spr('puff', x, y - k * 3, 0, e.s * (0.7 + k), e.s * (0.7 + k), e.t >> 2, 0.8 * (1 - k)); break;
        case 'deb': case 'stick': case 'drop': c.globalAlpha = 0.2; c.fillStyle = DS.INK; c.fillRect((x - 0.6) * S, (y - 0.3) * S, 1.4 * S, 0.7 * S); c.globalAlpha = 1; this.spr(e.k, x, y - e.z, e.a, e.s, e.s, 0); break;
        case 'body': c.globalAlpha = 0.2; c.fillStyle = DS.INK; c.fillRect((x - 0.8) * S, (y - 0.3) * S, 1.6 * S, 0.7 * S); c.globalAlpha = 1; this.spr(e.side ? 'bodyA' + (g.S.allyHat || '') : 'bodyE' + (DS.HAT[g.S.foe] || 'q'), x, y - e.z, e.a, 1, 1, 0); if ((e.t & 3) === 0) { c.fillStyle = DS.RED; c.globalAlpha = 0.8; c.fillRect((x - e.vx * 2) * S, (y - e.z + 1.5) * S, 2, 3); c.globalAlpha = 1; } break;
        case 'blood': c.strokeStyle = DS.RED; c.lineCap = 'round'; c.globalAlpha = 0.9; c.lineWidth = 1 + e.s * 1.1; c.beginPath(); c.moveTo(x * S, (y - e.z) * S); c.lineTo((x - e.vx * 1.8) * S, (y - e.z + e.vz * 1.8 - e.vy * 1.8) * S); c.stroke(); c.globalAlpha = 1; break;
        case 'splash': this.spr('splash', x, y - 6 * e.s, 0, e.s, e.s, Math.min(2, (k * 3) | 0), 1 - k * k); break;
        case 'trace': this.stroke([[x, y], [e.x2 - cx, e.y2 - cy]], e.w, 0.75 * (1 - k)); break;
        case 'tr30': {      // 30mm 예광탄: 빨간 색연필의 짧은 줄이 날아가고, 지나간 자리에 옅은 줄이 남는다
          const k1 = Math.min(1, (e.t + 1) / e.T), k0 = Math.max(0, k1 - Math.max(0.22, 26 / (Math.hypot(e.x2 - e.x, e.y2 - e.y) + 1))), dx = e.x2 - e.x, dy = e.y2 - e.y;
          c.strokeStyle = DS.RED; c.lineCap = 'round'; c.globalAlpha = 0.16; c.lineWidth = 0.5 * S; c.beginPath(); c.moveTo(x * S, y * S); c.lineTo((x + dx * k1) * S, (y + dy * k1) * S); c.stroke();
          c.globalAlpha = 0.9; c.lineWidth = 1.1 * S; c.beginPath(); c.moveTo((x + dx * k0) * S, (y + dy * k0) * S); c.lineTo((x + dx * k1) * S, (y + dy * k1) * S); c.stroke(); c.globalAlpha = 1; break;
        }
        case 'arrow': { const ax = x + (e.x2 - e.x) * k, ay = y + (e.y2 - e.y) * k - Math.sin(k * PI) * 5, bx = x + (e.x2 - e.x) * Math.max(0, k - 0.16), by = y + (e.y2 - e.y) * Math.max(0, k - 0.16) - Math.sin(Math.max(0, k - 0.16) * PI) * 5; this.stroke([[bx, by], [ax, ay]], 0.4, 0.8); break; }
        case 'sink': this.spr(e.art, x, y + k * 3, e.a + k * 0.5, 1 - k * 0.45, 1 - k * 0.45, 0, (1 - k) * 0.8); if (e.t % 12 === 0) this.ring(x, y, 4 + k * 10, 0.4, 0.4 * (1 - k), e.t); break;
        case 'txt': { const s = e.s * (k < 0.18 ? 0.5 + k / 0.18 * 0.7 : 1.2 - Math.min(0.2, (k - 0.18) * 0.6)); c.save(); c.translate(x * S, (y - k * 8) * S); c.rotate(e.a); c.scale(s, s); c.translate(-x * S, -(y - k * 8) * S); this.text(e.txt, x, y - k * 8, 15, 'center', k > 0.7 ? (1 - k) / 0.3 : 1); c.restore(); break; }
      }
    }
  };

  /* 작은 지도 */
  R.miniBase = function (L) {
    const mw = Math.round(L.ww / 12), mh = Math.round(L.wh / 12), cv = DS.mk(mw * S, mh * S), c = cv.getContext('2d'), k = S / 12;
    c.fillStyle = DS.FILL; c.globalAlpha = 0.86; c.fillRect(0, 0, cv.width, cv.height); c.globalAlpha = 1; c.fillStyle = DS.INK;
    for (let j = 0; j < L.gh; j += 2) for (let i = 0; i < L.gw; i += 2) { const tt = L.ter[j * L.gw + i]; if (tt === T.DEEP || tt === T.SHAL) { c.globalAlpha = L.sea ? 0.07 : 0.16; c.fillRect(i * CS * k, j * CS * k, 2 * CS * k + 0.5, 2 * CS * k + 0.5); } else if (L.sea) { c.globalAlpha = 0.3; c.fillRect(i * CS * k, j * CS * k, 2 * CS * k + 0.5, 2 * CS * k + 0.5); } }
    c.globalAlpha = 1; this.mini = cv; this.mw = mw; this.mh = mh; this.miniDyn = DS.mk(mw * S, mh * S);
  };
  R.minimap = function (g, mx, my) {
    const c = this.c, L = g.L, mw = this.mw, mh = this.mh, k = 1 / 12, P = g.P;
    if (g.t - this.miniT > 8 || g.t < this.miniT) {
      this.miniT = g.t; const d = this.miniDyn.getContext('2d'); d.clearRect(0, 0, mw * S, mh * S); d.fillStyle = DS.INK;
      d.globalAlpha = 0.9; for (const s of L.structs) { if (s.dead || s.kind === 'pal') continue; if (s.kind === 'bld') continue; d.fillRect(s.x * k * S - 1, s.y * k * S - 1, 2.4, 2.4); }
      if (L.sea) { for (const e of g.ents) { if (e.dead) continue; if (e.side === 0) { d.globalAlpha = 0.85; d.fillRect(e.x * k * S - 1, e.y * k * S - 1, 2.2, 2.2); } else { d.globalAlpha = 0.9; d.strokeStyle = DS.INK; d.lineWidth = 0.8; d.strokeRect(e.x * k * S - 1.2, e.y * k * S - 1.2, 2.6, 2.6); } } }
      else { for (const e of g.ents) { if (e.dead || !e.wet) continue; if (e.side === 0) { d.globalAlpha = 0.85; d.fillRect(e.x * k * S - 1, e.y * k * S - 1, 2.2, 2.2); } else { d.globalAlpha = 0.9; d.strokeStyle = DS.INK; d.lineWidth = 0.8; d.strokeRect(e.x * k * S - 1.2, e.y * k * S - 1.2, 2.6, 2.6); } } d.globalAlpha = 0.5; const n = g.n, x = g.x, y = g.y, st = g.st, sd = g.sd; for (let i = 0; i < n; i += 5) if (st[i] && sd[i] === 0) d.fillRect((x[i] * k * S) | 0, (y[i] * k * S) | 0, 1.5, 1.5); }
      d.globalAlpha = 1;
    }
    c.drawImage(this.mini, mx * S, my * S); c.drawImage(this.miniDyn, mx * S, my * S);
    this.box(mx, my, mw, mh, 9, 0.6, 0.8);
    c.strokeStyle = DS.INK; c.lineWidth = 1.2; c.globalAlpha = 0.9; c.strokeRect((mx + g.cam.x * k) * S, (my + g.cam.y * k) * S, W * k * S, VH * k * S); c.globalAlpha = 1;
    const mark = (o, sq) => { if (!o) return; const x = (mx + o.x * k) * S, y = (my + o.y * k) * S; c.fillStyle = DS.FILL; c.strokeStyle = DS.INK; c.lineWidth = 1.5; c.beginPath(); if (sq) c.rect(x - 3, y - 3, 6, 6); else { c.moveTo(x, y - 4); c.lineTo(x + 4, y); c.lineTo(x, y + 4); c.lineTo(x - 4, y); c.closePath(); } c.fill(); c.stroke(); if (!sq) { c.fillStyle = DS.INK; c.fill(); } };
    mark(g.keepS || g.keepE, true); const hq = L.hq >= 0 ? L.structs[L.hq] : g.hqE; if (hq && !hq.dead) mark(hq, false);
    if (!P.off) { const x = (mx + P.x * k) * S, y = (my + P.y * k) * S; c.fillStyle = DS.INK; c.beginPath(); c.arc(x, y, 3.2, 0, 6.3); c.fill(); c.strokeStyle = DS.FILL; c.lineWidth = 1; c.stroke(); }
    if (P.aim) { const x = (mx + P.ax * k) * S, y = (my + P.ay * k) * S; c.strokeStyle = DS.INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 4, y); c.moveTo(x, y - 4); c.lineTo(x, y + 4); c.stroke(); }
  };

  R.ammo = function (g) {      // 계기판에 적는 탄 사정
    const P = g.P;
    if (P.stun) return '정비 중';
    if (P.w === 'k9') return (P.shell ? '확산탄 ' : '고폭탄 ') + (P.rl1 ? '싣는 중' : P.am1) + ' · ' + (P.aim ? '조준' : '기동');
    if (P.w === 'k2') return '120mm · 지능탄 ' + P.am3;
    if (P.w === 'chunmoo') return '로켓 ' + (P.rl1 ? '싣는 중' : P.am1) + ' · 유도탄 ' + (P.rl2 ? '싣는 중' : P.am2) + (P.aim ? '' : ' · 기동');
    if (P.w === 'bigyeok') return '박격포 ' + (P.rl1 ? '쉼' : P.am1) + ' · ' + (P.aim ? '조준' : '기동');
    if (P.w === 'chunho') return '30mm ' + (P.rl1 ? '싣는 중' : P.am1) + ' · 겨눔 ' + (P.man ? '수동' : '자동');
    if (P.w === 'lah') return '로켓 ' + (P.rl2 ? '채우는 중' : P.am2) + ' · 천검 ' + (P.rl3 ? '다는 중' : P.am3);
    if (P.off) return (g.L.shipGun ? '함포 · ' : '') + (P.ffg ? '해룡 ' : '유도탄 ') + P.am3 + ' · 지도 밖 바다';
    if (P.ffg) return '해성 ' + P.am2 + ' · 해룡 ' + P.am3 + ' · ' + (P.aim ? '조준' : '조타');
    return '유도탄 ' + P.am3 + ' · ' + (P.aim ? '조준' : '조타');
  };
  R.hud = function (g) {
    const c = this.c, P = g.P, y = VH + 10.5, I = this.inset || 0, st = g.stats(), S_ = g.S, x0 = I + 6, x1 = W - I - 6;
    this.stroke([[2, VH + 0.4], [130, VH + 0.9], [270, VH + 0.2], [W - 2, VH + 0.7]], 0.9, 0.85); this.stroke([[3, VH + 1.2], [200, VH + 0.6], [W - 3, VH + 1.3]], 0.5, 0.4);
    const wide = x1 - x0 > 300;
    this.text(g.W.short, x0, y, 11, 'left'); const nx = x0 + g.W.short.length * 6.2 + 6;
    this.text(this.ammo(g), nx, y, 9, 'left', 0.9);
    if (wide) { this.text('피해', x0 + 172, y - 0.2, 7.5, 'left', 0.72); this.bar(x0 + 186, VH + 7.4, 40, 6, P.stun ? P.stun / 200 : P.dmg / 100); }
    this.text('적 ' + fmt(st.left) + (wide ? ' / ' + fmt(st.total) : '') + S_.unit, x1, y, 10.5, 'right');
    // 위: 전장 이름, 지킬 곳과 적 본진의 방어력, 아군 수
    const top = this.insetTop ? 0 : 1;
    c.globalAlpha = 0.93; c.drawImage(this.paper, 0, 0, W * S, 12.6 * S, 0, 0, W * S, 12.6 * S); c.globalAlpha = 1; this.stroke([[2, 12.7], [150, 12.3], [W - 2, 12.8]], 0.5, 0.4);
    this.text(S_.name, x0, 8, 9, 'left', 0.85);
    const kx = x0 + S_.name.length * 8.4 + 10; this.text(S_.keepName, kx, 8, 8.5, 'left', 0.9); const kb = kx + S_.keepName.length * 7.6 + 4; this.bar(kb, 5.2, 46, 5, st.keep);
    this.text('아군 ' + fmt(st.ally) + S_.unit, kb + 54, 8, 8.5, 'left', 0.85);
    const hq = g.L.hq >= 0 ? g.L.structs[g.L.hq] : g.hqE;
    if (hq && !hq.dead && top && wide) { const hx = kb + 54 + 62; this.text(S_.hqName, hx, 8, 8, 'left', 0.8); this.bar(hx + S_.hqName.length * 7.2 + 4, 5.2, 30, 5, hq.hp / hq.hp0); }
    if (g.mode === 'play' || g.mode === 'win' || g.mode === 'lose') this.minimap(g, W - (this.insetTop || 0) - this.mw - 5, 14);
    if (g.msg && g.mode === 'play') {
      const a = Math.min(1, g.msg.t / 20), tw = g.msg.txt.length * 9.6 + 12;
      c.globalAlpha = 0.86 * a; c.fillStyle = DS.FILL; c.fillRect((W / 2 - tw / 2) * S, (VH - 19) * S, tw * S, 12.5 * S); c.globalAlpha = 1;
      this.text(g.msg.txt, W / 2, VH - 12.4, 10.5, 'center', a);
    }
    if (g.mode === 'brief') {
      this.wash(0.55); this.box(70, 30, 260, 150, 3, 0.9, 0.85, 0.74);
      this.text(S_.year + ' · ' + S_.battle, W / 2, 43, 10, 'center', 0.85); this.text(S_.name, W / 2, 61, 22, 'center');
      this.stroke([[130, 75], [200, 77], [270, 74.5]], 0.8, 0.7);
      this.text(S_.foe + ' ' + fmt(st.total) + S_.unit + ' · 아군 ' + fmt(st.ally0) + S_.unit, W / 2, 87, 11, 'center');
      this.text(g.W.name, W / 2, 101, 11, 'center', 0.95);
      this.fit(DS.josa(S_.keepName, '이', '가') + ' 무너지면 진다. ' + DS.josa(S_.foe, '을', '를') + ' 모두 물리치면 이긴다.', W / 2, 116, 9, 248, 'center', 0.88);
      this.text('내 포탄은 아군과 성벽도 가리지 않는다.', W / 2, 127, 8.5, 'center', 0.8);
      this.stroke([[150, 134.4], [200, 135.2], [250, 134]], 0.5, 0.45);
      this.fit(S_.mean[0], W / 2, 143, 8.5, 248, 'center', 0.92); this.fit(S_.mean[1], W / 2, 154, 8.5, 248, 'center', 0.92);
      if (((g.modeT / 30) | 0) % 2 === 0) this.text(DS.touch ? '화면을 누르면 나선다' : 'X 또는 Enter로 나선다', W / 2, 171, 10, 'center');
    } else if ((g.mode === 'win' || g.mode === 'lose') && g.modeT > 100) {
      const a = Math.min(1, (g.modeT - 100) / 30), win = g.mode === 'win', mm = (st.sec / 60) | 0, ss = st.sec % 60; this.wash(a * 0.55); this.box(76, 26, 248, 158, 4, 0.9, 0.85 * a, 0.76 * a);
      this.text(win ? '승리' : '패배', W / 2, 44, 24, 'center', a); this.text(win ? (S_.sea ? DS.josa(S_.fleet || '조선 수군', '을', '를') + ' 지켰다' : DS.josa(S_.name.split(' ')[0], '을', '를') + ' 지켰다') : g.why, W / 2, 63, 10.5, 'center', a * 0.9);
      this.stroke([[130, 73], [200, 75], [270, 72.5]], 0.8, 0.7 * a);
      const rows = [['내가 물리친 적', fmt(st.kills) + S_.unit + ' (' + Math.round(st.share * 100) + '%)'], ['아군이 물리친 적', fmt(st.aKills) + S_.unit], ['달아난 적', fmt(st.fled) + S_.unit], ['남은 아군', fmt(st.ally) + ' / ' + fmt(st.ally0) + S_.unit], ['내 포화에 쓰러진 아군', fmt(st.ff) + S_.unit], ['걸린 시간', mm + '분 ' + ss + '초']];
      rows.forEach((r, i) => { if (g.modeT > 115 + i * 12) { this.text(r[0], 128, 86 + i * 11.4, 9.5, 'left', a * 0.9); this.text(r[1], 272, 86 + i * 11.4, 9.5, 'right', a); } });
      if (g.modeT > 200) this.text('실제 역사에서는 ' + S_.hist.split('. ')[0].replace(/\.$/, '') + '.', W / 2, 158, 8, 'center', a * 0.8);
      if (g.modeT > 230 && ((g.modeT / 30) | 0) % 2 === 0) this.text(DS.touch ? '화면을 누르면 전장 고르기로' : 'X 또는 Enter로 전장 고르기로', W / 2, 173, 9, 'center');
    }
  };

  /* ───────── 고르는 화면 ───────── */
  const BAR = ['빠르기', '힘', '넓이'];
  R.fit = function (txt, x, y, px, wmax, align, alpha) {      // 폭에 맞게 글자를 줄여 쓴다
    const c = this.c; c.font = '700 ' + Math.round(px * S) + 'px ' + DS.FONT; const w = c.measureText(txt).width / S; this.text(txt, x, y, w > wmax ? Math.max(5.5, px * wmax / w) : px, align, alpha);
  };
  R.menuStage = function (sel, t, done) {      // 전장 열. 다섯씩 두 줄. 누를 수 있는 자리를 돌려준다
    const c = this.c; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.paper, 0, 0);
    this.text('전장 고르기', W / 2, 17, 17, 'center'); this.stroke([[150, 28], [200, 29.4], [250, 27.6]], 0.7, 0.6);
    const NC = DS.STAGE_COLS, rects = [], gap = 4, cw = Math.floor((W - 12 - gap * (NC - 1)) / NC), x0 = (W - (cw * NC + gap * (NC - 1))) / 2, y0 = 33, ch = 80, KA = ['gwana0', 'chok0', 'flag', 'haeng0', 'gate0', 'gung0', 'wgung0', 'bon0', 'waeflag', 'cp0'], tw = cw - 8;
    DS.ORDER.forEach((id, i) => {      // i는 놓인 차례, id는 전장 번호
      const s = DS.STAGES[id], x = x0 + (i % NC) * (cw + gap), y = y0 + ((i / NC) | 0) * (ch + 4), on = i === sel, mx = x + cw / 2, al = on ? 1 : 0.7; rects.push([x, y, cw, ch]);
      this.box(x, y, cw, ch, 20 + i, on ? 1.3 : 0.6, on ? 0.95 : 0.5, on ? 0.55 : 0.2);
      if (on) this.box(x - 1.6, y - 1.6, cw + 3.2, ch + 3.2, 40 + i + ((t >> 4) & 1), 0.6, 0.6);
      const wave = (wx, wy, n) => { for (let k = 0; k < n; k++) this.stroke([[wx + k * 9, wy + (k & 1) * 2], [wx + 3 + k * 9, wy - 1.2 + (k & 1) * 2], [wx + 6 + k * 9, wy + (k & 1) * 2]], 0.4, 0.4); };
      if (s.sea) { wave(x + 14, y + 25, Math.floor((cw - 26) / 9)); this.spr(KA[id], mx, y + 17, -0.08, 0.9, 0.9, 0, al); this.spr(s.ships[0], x + 17, y + 10, 0.5, 0.8, 0.8, 0, al * 0.9); this.spr(s.ships[0], x + cw - 15, y + 23, 2.7, 0.8, 0.8, 0, al * 0.9); }
      else if (s.strait) { wave(x + cw * 0.46, y + 12, 3); wave(x + cw * 0.5, y + 25, 3); this.up('gate0', x + cw * 0.27, y + 27, al, 0, 0.56); this.spr('naru', x + cw * 0.74, y + 11, PI + 0.1, 0.9, 0.9, 0, al); this.spr('naru', x + cw * 0.64, y + 21, PI - 0.1, 0.9, 0.9, 0, al); }
      else { const a = ART.get(KA[id]), k = Math.min(0.75, (cw - 22) / a.w, 23 / a.h); this.up(KA[id], mx, y + 27, al, 0, k); }
      this.fit(s.name, mx, y + 35.4, 12.5, tw, 'center', on ? 1 : 0.8);
      this.fit(s.year, mx, y + 46, 8, tw, 'center', 0.85);
      this.fit(s.battle, mx, y + 54.6, 7, tw, 'center', 0.8);
      this.stroke([[x + 8, y + 60], [x + cw - 8, y + 60.5]], 0.4, 0.4);
      this.fit(s.foe + ' ' + fmt(s.enemy) + s.unit, mx, y + 66.4, 8.5, tw, 'center', 0.95);
      this.fit('아군 ' + fmt(s.ally) + s.unit, mx, y + 75, 7.5, tw, 'center', 0.82);
      if (done && done[id]) { this.ring(x + cw - 9, y + 9, 6.4, 0.9, 0.85, i); this.text('승', x + cw - 9, y + 9.4, 8, 'center'); }
      this.text(String(i + 1), x + 7, y + 8, 8.5, 'center', 0.6);
    });
    this.text(DS.touch ? '카드를 누르면 고르고, 한 번 더 누르면 정한다 · B 뒤로' : '방향키 고르기 · X 또는 Enter 정하기 · Z 뒤로', W / 2, 208, 9.5, 'center', 0.9);
    return rects;
  };
  R.menuWeapon = function (si, sel, t) {
    const c = this.c, s = DS.STAGES[si]; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.paper, 0, 0);
    this.text(s.name + ' — 전투장비 고르기', W / 2, 17, 17, 'center'); this.stroke([[130, 28], [200, 29.4], [270, 27.6]], 0.7, 0.6);
    const rects = [], NC = DS.WEAPON_COLS, N = DS.WEAPONS.length, gap = 4, cw = Math.floor((W - 12 - gap * (NC - 1)) / NC), x0 = (W - (cw * NC + gap * (NC - 1))) / 2, y0 = 33, ch = 80, PA = ['pk9', 'pk2', 'pddg', 'plah', 'pchunmoo', 'pbigyeok', 'pffg', 'pchunho'], land = !s.sea && !s.strait, river = DS.FFG_RIVER.indexOf(si) >= 0;      // 여덟 장을 넷씩 두 줄로 놓는다
    DS.WEAPONS.forEach((w, i) => {
      const row = (i / NC) | 0, inRow = Math.min(NC, N - row * NC), x = x0 + (i % NC) * (cw + gap) + (NC - inRow) * (cw + gap) / 2, y = y0 + row * (ch + 4), on = i === sel, off = land && (w.key === 'ddg' || (w.key === 'ffg' && !river)), riv = land && w.key === 'ffg' && river, bad = s.sea && w.key !== 'ddg' && w.key !== 'ffg' && w.key !== 'lah', lx = x + 27, rx = x + 54; rects.push([x, y, cw, ch]);
      this.box(x, y, cw, ch, 60 + i, on ? 1.3 : 0.6, on ? 0.95 : 0.5, on ? 0.55 : 0.2);
      if (on) this.box(x - 1.6, y - 1.6, cw + 3.2, ch + 3.2, 80 + i + ((t >> 4) & 1), 0.6, 0.6);
      this.spr(PA[i], lx, y + 22 + (on ? Math.sin(t * 0.08) * 0.6 : 0), 0, 0.42, 0.42, 0, on ? 1 : 0.65);
      this.fit(w.name, lx, y + 41, 10.5, 48, 'center', on ? 1 : 0.75); this.text(w.kind, lx, y + 50.4, 7, 'center', 0.75);
      BAR.forEach((b, k) => { this.text(b, rx, y + 27 + k * 7.6, 6.5, 'left', 0.8); for (let q = 0; q < 3; q++) { c.globalAlpha = q < w.bars[k] ? 0.8 : 0.16; c.fillStyle = DS.INK; c.fillRect((rx + 19 + q * 6.4) * S, (y + 25 + k * 7.6) * S, 5.2 * S, 3.8 * S); } c.globalAlpha = 1; });
      this.fit('X ' + w.main + ' · Z ' + w.sub, x + cw / 2, y + 61.6, 7, cw - 8, 'center', 0.9);
      this.fit('C ' + w.sel + (w.sp !== '—' ? ' · Shift ' + w.sp : ''), x + cw / 2, y + 71, 7, cw - 8, 'center', 0.9);
      if (s.rec.indexOf(i) >= 0) { this.halo(x + cw - 14, y + 10.6, 8, 0.7); this.ring(x + cw - 14, y + 10.6, 9.6, 0.9, 0.9, i, 0.72); this.text('추천', x + cw - 14, y + 11, 7.5, 'center'); }
      if (off || bad || riv) this.fit(off ? '지도 밖 바다에서' : riv ? '강에 들어가 쏜다' : '섬 기슭에서 쏜다', rx + 18, y + 50.4, 6.5, 38, 'center', 0.95);
      this.text(String(i + 1), x + 7, y + 8, 8.5, 'center', 0.6);
    });
    this.text(DS.touch ? '카드를 누르면 고르고, 한 번 더 누르면 나선다 · B 뒤로' : '방향키 고르기 · X 또는 Enter 정하기 · Z 뒤로', W / 2, 208, 9.5, 'center', 0.9);
    return rects;
  };

  R.pageTurn = function (k) {      // 종이를 넘기는 전환 (k: 0→1)
    const c = this.c, x = Math.round(W * S * (1 - k));
    c.drawImage(this.paper, x, 0, W * S - x, H * S, x, 0, W * S - x, H * S);
    const gr = c.createLinearGradient(x - 26 * S, 0, x, 0); gr.addColorStop(0, 'rgba(40,40,40,0)'); gr.addColorStop(1, 'rgba(40,40,40,0.3)');
    c.fillStyle = gr; c.fillRect(x - 26 * S, 0, 26 * S, H * S);
    c.fillStyle = 'rgba(60,60,60,0.5)'; c.fillRect(x - 1, 0, 2, H * S);
  };

  DS.Render = Render;
})();
