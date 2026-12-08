/* 그림 등록부 — 성곽·누각·진영·차량·함·군선·공성 병기를 연필로 그려 미리 만들어 둔다.
   우뚝 선 것(문루·망루·누각·본진)은 옛 지도처럼 세운 모습으로, 움직이는 것은 위에서 본 모습으로 그린다.
   구조물은 방어력에 따라 네 단계(멀쩡함 · 금 감 · 반쯤 무너짐 · 잔해)의 그림을 가진다. */
(function () {
  'use strict';
  const DS = window.DS, Pen = DS.Pen, RNG = DS.RNG, PI = Math.PI;
  const ART = DS.ART = { defs: {}, cache: {} };
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  DS.hash = hash;
  function def(name, w, h, fn, o) { ART.defs[name] = { w: w, h: h, fn: fn, o: o || {} }; }
  ART.def = def;
  ART.get = function (name) {
    let s = ART.cache[name];
    if (s) return s;
    const d = ART.defs[name];
    if (!d) throw new Error('그림 없음: ' + name);
    const n = d.o.boil == null ? 2 : d.o.boil, frames = [];
    for (let i = 0; i < n; i++) {
      const pen = new Pen(d.w, d.h, hash(name) + i * 7919, { k: d.o.k, noFill: d.o.noFill, ink: d.o.ink, bold: d.o.bold, origin: d.o.base ? [d.w / 2, d.h - 3] : null });
      pen.lay = RNG(hash(d.o.lay || name) ^ 0x51ed);
      d.fn(pen, i);
      frames.push(pen.done(d.o.grain));
    }
    s = ART.cache[name] = { name: name, w: d.w, h: d.h, frames: frames, o: d.o };
    return s;
  };
  ART.clear = function () { Object.keys(ART.cache).forEach(n => { ART.cache[n].frames.forEach(f => { f.width = f.height = 0; }); delete ART.cache[n]; }); };      // 종이 색이 바뀌면 모두 다시 그린다

  const SH = (side, f, a, gap, ang) => ({ side: side || 'b', f: f == null ? 0.55 : f, a: a == null ? 0.45 : a, gap: gap || 1.2, ang: ang == null ? -0.95 : ang });
  DS.SH = SH;
  const L1 = { w: 0.42, a: 0.9, passes: 1 }, L0 = { w: 0.3, a: 0.6, passes: 1 };

  /* ───────── 도우미 ───────── */
  /* 기와지붕: 처마 끝이 살짝 들린 팔작지붕. (cx, y)는 처마 가운데, hw는 반 너비, h는 높이 */
  function roof(p, cx, y, hw, h, o) {
    o = o || {}; const rw = hw * (o.ridge == null ? 0.56 : o.ridge), up = o.up == null ? 1.5 : o.up, pts = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8 * 2 - 1; pts.push([cx + t * hw, y - up * t * t * t * t - (Math.abs(t) > 0.95 ? 0.5 : 0)]); }
    pts.push([cx + hw * 0.86, y - h * 0.42], [cx + rw + 0.6, y - h * 0.9], [cx + rw, y - h], [cx - rw, y - h], [cx - rw - 0.6, y - h * 0.9], [cx - hw * 0.86, y - h * 0.42]);
    p.poly(pts, { tone: o.tone == null ? 0.3 : o.tone, hatch: { ang: PI / 2, gap: o.gap || 1.05, a: 0.55, w: 0.28 }, w: 0.6 });
    p.seg(cx - rw - 0.4, y - h, cx + rw + 0.4, y - h, { w: 0.9, a: 1, passes: 2 });
    p.line(pts.slice(0, 9).map(q => [q[0], q[1] + 0.7]), { w: 0.34, a: 0.7, passes: 1 });
    p.dot(cx - rw - 0.6, y - h - 0.3, 0.55, 0.9); p.dot(cx + rw + 0.6, y - h - 0.3, 0.55, 0.9);
  }
  /* 초가지붕 */
  function thatch(p, cx, y, hw, h) {
    p.poly([[cx - hw, y], [cx - hw * 0.8, y - h * 0.6], [cx - hw * 0.3, y - h], [cx + hw * 0.3, y - h], [cx + hw * 0.8, y - h * 0.6], [cx + hw, y]], { s: true, tone: 0.1, hatch: { ang: PI / 2 + 0.2, gap: 1, a: 0.4, w: 0.26 }, w: 0.5 });
    for (let i = 0; i < hw * 1.4; i++) { const x = cx - hw + 0.6 + p.lay() * (hw * 2 - 1.2); p.seg(x, y - 0.2, x + (p.lay() - 0.5) * 0.5, y + 0.9, L0); }
  }
  /* 돌 쌓은 면 */
  function stones(p, x0, y0, x1, y1, rows, o) {
    p.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], Object.assign({ tone: 0.06, hatch: SH('b', 0.6, 0.35, 1.3), w: 0.55 }, o || {}));
    const rh = (y1 - y0) / rows;
    for (let r = 1; r < rows; r++) p.seg(x0 + 0.3, y0 + r * rh, x1 - 0.3, y0 + r * rh, L0);
    for (let r = 0; r < rows; r++) { const n = Math.max(1, Math.round((x1 - x0) / 3.2)); for (let i = 1; i < n; i++) { const x = x0 + (i + (r & 1 ? 0.5 : 0)) * (x1 - x0) / n; if (x < x1 - 0.5) p.seg(x, y0 + r * rh + 0.2, x, y0 + (r + 1) * rh - 0.2, { w: 0.26, a: 0.5, passes: 1 }); } }
  }
  /* 기둥 늘어선 몸채 */
  function hall(p, cx, y0, y1, hw, bays, o) {
    o = o || {};
    p.poly([[cx - hw, y0], [cx + hw, y0], [cx + hw, y1], [cx - hw, y1]], { tone: o.tone == null ? 0.04 : o.tone, w: 0.5 });
    for (let i = 0; i <= bays; i++) { const x = cx - hw + i * hw * 2 / bays; p.seg(x, y0, x, y1, { w: 0.6, a: 0.95, passes: 1 }); }
    if (o.open) return;
    for (let i = 0; i < bays; i++) { const x = cx - hw + (i + 0.5) * hw * 2 / bays, w = hw * 2 / bays - 1.2; if (w > 1.2) { p.rect(x, (y0 + y1) / 2 + 0.3, w, (y1 - y0) - 1.4, { paper: false, tone: i === (bays >> 1) && o.door ? 0.5 : 0.14, w: 0.3, a: 0.7, passes: 1 }); } }
  }
  function flag(p, x, y, h, kind) {      // 깃대와 깃발
    p.seg(x, y, x, y - h, { w: 0.5, a: 1, passes: 1 });
    if (kind === 'nobori') p.poly([[x + 0.3, y - h], [x + 3, y - h], [x + 3, y - h * 0.35], [x + 0.3, y - h * 0.35]], { tone: 0.12, w: 0.4 }), p.ell(x + 1.65, y - h * 0.78, 0.9, 0.9, { paper: false, tone: 0.7, w: 0.25, passes: 1 }), p.seg(x + 0.5, y - h * 0.55, x + 2.8, y - h * 0.55, L0);
    else if (kind === 'tug') { p.ell(x, y - h - 0.6, 1, 1, { tone: 0.6, w: 0.3 }); for (let i = -2; i <= 2; i++) p.seg(x + i * 0.5, y - h, x + i * 0.9, y - h + 3.4, { w: 0.3, a: 0.8, passes: 1 }); }
    else if (kind === 'dragon') p.poly([[x + 0.3, y - h], [x + 7, y - h + 0.6], [x + 5.4, y - h + 1.8], [x + 7, y - h + 3], [x + 5.4, y - h + 4.2], [x + 6.6, y - h + 5.4], [x + 0.3, y - h + 5]], { tone: 0.3, hatch: SH('b', 0.4, 0.5, 0.9), w: 0.45 });
    else p.poly([[x + 0.3, y - h], [x + 4.6, y - h + 0.5], [x + 4, y - h + 1.6], [x + 4.6, y - h + 2.8], [x + 0.3, y - h + 3.2]], { tone: kind === 'dark' ? 0.6 : 0.1, w: 0.42 });
  }
  /* 무너진 자리: 돌무더기와 부러진 재목 */
  function rubble(p, hw, hh, wood, tile) {
    const r = p.lay;
    p.poly([[-hw, 0], [-hw * 0.7, -hh * 0.45], [-hw * 0.2, -hh * 0.8], [hw * 0.25, -hh * 0.6], [hw * 0.7, -hh * 0.75], [hw, 0]], { s: true, tone: 0.1, hatch: SH('b', 0.4, 0.4, 1.2), w: 0.5 });
    const n = Math.round(hw * 1.6);
    for (let i = 0; i < n; i++) { const x = (r() - 0.5) * hw * 1.8, y = -r() * hh * 0.7 * (1 - Math.abs(x) / hw * 0.7), s = 0.8 + r() * 1.3; p.poly([[x - s, y], [x - s * 0.4, y - s * 0.8], [x + s * 0.6, y - s * 0.7], [x + s, y + s * 0.1], [x + s * 0.2, y + s * 0.5]], { tone: 0.05 + r() * 0.25, w: 0.36 }); }
    if (wood) for (let i = 0; i < 3 + wood; i++) { const x = (r() - 0.5) * hw * 1.5, a = -PI / 2 + (r() - 0.5) * 1.6, l = 3 + r() * hh * 0.8; p.seg(x, -1, x + Math.cos(a) * l, -1 + Math.sin(a) * l, { w: 0.8, a: 0.95, passes: 2 }); }
    if (tile) for (let i = 0; i < 5; i++) { const x = (r() - 0.5) * hw * 1.6, y = -r() * hh * 0.4; p.line([[x - 1.2, y], [x, y - 0.8], [x + 1.2, y]], { s: true, w: 0.4, a: 0.8, passes: 1 }); }
  }
  /* 맞은 자국: 금과 뚫린 구멍. d=1 금 · d=2 크게 뚫리고 연기 */
  function wreck(p, hw, top, d, smoke) {
    const r = p.lay;
    for (let i = 0; i < d * 2 + 1; i++) { let x = (r() - 0.5) * hw * 1.6, y = top * (0.15 + r() * 0.75); const pts = [[x, y]]; for (let k = 0; k < 3 + d; k++) { x += (r() - 0.5) * 2.4; y += 1 + r() * 1.6; if (y > -0.5) break; pts.push([x, y]); } if (pts.length > 1) p.line(pts, { w: 0.42, a: 0.95, passes: 1, jit: 0.1 }); }
    for (let i = 0; i < d * 2 - 1; i++) { const x = (r() - 0.5) * hw * 1.5, y = top * (0.3 + r() * 0.6), s = 1.2 + r() * (0.8 + d * 0.9), pts = []; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832, q = s * (0.6 + r() * 0.7); pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8]); } p.poly(pts, { tone: 0.62, w: 0.45 }); }
    if (d >= 2 && smoke !== false) for (let i = 0; i < 2; i++) { const x = (r() - 0.5) * hw, y = top - 1 - i * 2.5; p.scribble(x + i * 1.5, y, 2 + r() * 1.4, { turns: 2.6, w: 0.3, a: 0.5 }); }
  }
  /* 세워 그리는 구조물: 네 단계 그림을 한꺼번에 등록한다. 그림의 바닥 가운데가 원점이다 */
  function tall(name, w, h, draw, o) {
    o = o || {};
    for (let d = 0; d < 4; d++) def(name + d, w, h, p => {
      if (d === 3) { rubble(p, o.rw || w * 0.36, o.rh || 6, o.wood == null ? 2 : o.wood, o.tile !== false); if (o.after) o.after(p, 3); return; }
      if (d === 2) p.at(0, 0, o.tilt == null ? 0.05 : o.tilt, q => draw(q, d)); else draw(p, d);
      if (d) wreck(p, o.rw || w * 0.34, o.top || -(h - 8), d, o.smoke);
      if (o.after) o.after(p, d);
    }, { base: true, lay: name, grain: 0.34 });
  }

  /* ───────── 성벽과 목책: 위에서 본 띠. 마디마다 돌려서 잇는다. 바깥쪽(여장)이 위 ───────── */
  for (let d = 0; d < 4; d++) def('wall' + d, 20, 14, p => {
    const r = p.lay;
    if (d === 3) { for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * 15, y = (r() - 0.5) * 7.4, s = 0.7 + r() * 1.2; p.poly([[x - s, y], [x - s * 0.3, y - s * 0.8], [x + s * 0.7, y - s * 0.6], [x + s, y + s * 0.2], [x, y + s * 0.6]], { tone: 0.04 + r() * 0.22, w: 0.34 }); } for (let i = 0; i < 12; i++) p.dot((r() - 0.5) * 16, (r() - 0.5) * 8, 0.3, 0.5); return; }
    stones(p, -7.4, -2.6, 7.4, 3.4, 2, { tone: 0.05, hatch: SH('b', 0.55, 0.42, 1.1) });
    for (let i = 0; i < 5; i++) { if (d === 2 && (i === 1 || i === 3)) continue; if (d === 1 && i === 2) continue; const x = -6 + i * 3; p.poly([[x - 1.1, -2.6], [x - 1.1, -4.9], [x + 1.1, -4.9], [x + 1.1, -2.6]], { tone: 0.1, w: 0.5 }); p.seg(x, -4.4, x, -3.4, { w: 0.3, a: 0.7, passes: 1 }); }
    p.seg(-7.4, 3.9, 7.4, 3.9, { w: 0.3, a: 0.4, passes: 1 });
    if (d) { for (let i = 0; i < d * 2; i++) { let x = (r() - 0.5) * 12, y = -2.4; const pts = [[x, y]]; for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 2.2; y += 1.2 + r(); pts.push([x, Math.min(3.2, y)]); } p.line(pts, { w: 0.42, a: 0.95, passes: 1, jit: 0.1 }); } }
    if (d === 2) { const x = (r() - 0.5) * 6; p.poly([[x - 2.6, -2.8], [x - 1.2, 0.4], [x, -0.6], [x + 1.4, 1], [x + 2.8, -2.8]], { tone: 0.5, w: 0.45 }); for (let i = 0; i < 4; i++) { const sx = x + (r() - 0.5) * 6, sy = -4.6 - r() * 1.6; p.poly([[sx - 0.7, sy], [sx, sy - 0.6], [sx + 0.8, sy + 0.1], [sx, sy + 0.6]], { tone: 0.2, w: 0.3 }); } }
  }, { lay: 'wall', grain: 0.3 });
  for (let d = 0; d < 4; d++) def('pal' + d, 19, 12, p => {
    const r = p.lay;
    if (d === 3) { for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 13, y = (r() - 0.5) * 5, a = r() * PI, l = 1.6 + r() * 2; p.seg(x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, { w: 0.7, a: 0.9, passes: 1 }); } return; }
    p.seg(-7, 0.8, 7, 0.8, { w: 0.5, a: 0.9, passes: 1 }); p.seg(-7, -1.4, 7, -1.4, { w: 0.4, a: 0.7, passes: 1 });
    for (let i = 0; i < 9; i++) { if (d && r() < d * 0.28) continue; const x = -6.6 + i * 1.65, t = d ? (r() - 0.5) * d * 0.9 : (r() - 0.5) * 0.2; p.poly([[x - 0.6, 2.6], [x - 0.6 + t, -2.6], [x + t, -3.9], [x + 0.6 + t, -2.6], [x + 0.6, 2.6]], { tone: 0.16, w: 0.45 }); }
  }, { lay: 'pal', grain: 0.3 });

  /* ───────── 성문과 망루 ───────── */
  tall('gate', 30, 32, p => {
    stones(p, -10, -11, 10, 0, 3);
    p.poly([[-3.2, 0], [-3.2, -5], [-2.2, -7.2], [0, -8.2], [2.2, -7.2], [3.2, -5], [3.2, 0]], { tone: 0.66, w: 0.6 });
    p.seg(0, -8, 0, 0, { w: 0.3, a: 0.5, passes: 1 });
    hall(p, 0, -16, -11, 8, 3, { open: true }); p.seg(-8, -13, 8, -13, L0);
    roof(p, 0, -15.6, 12.6, 7.4);
  }, { top: -24, wood: 3 });
  tall('tower', 22, 32, p => {
    stones(p, -5.6, -9, 5.6, 0, 3);
    hall(p, 0, -14.4, -9, 4.6, 2, { open: true }); p.seg(-4.6, -11.4, 4.6, -11.4, L0);
    roof(p, 0, -14, 8, 6, { ridge: 0.4 });
    flag(p, 5.2, -14, 11);
  }, { top: -22, rw: 6, wood: 2 });

  /* ───────── 지켜야 할 곳 ───────── */
  /* 관아(춘천봉의산성): 돌 기단 위의 다섯 칸 집 */
  tall('gwana', 42, 32, p => {
    stones(p, -15, -3, 15, 0, 1); p.poly([[-2.4, 0], [-2.4, -3], [2.4, -3], [2.4, 0]], { tone: 0.02, w: 0.4 }); p.seg(-2.4, -1.5, 2.4, -1.5, L0);
    hall(p, 0, -11, -3, 13, 5, { door: true });
    roof(p, 0, -10.4, 17.6, 10);
    flag(p, -17.4, 0, 16);
  }, { top: -22, rw: 14, wood: 4 });
  /* 촉석루(진주성): 벼랑 위, 돌기둥에 올린 큰 누각 */
  tall('chok', 52, 40, p => {
    p.poly([[-23, 0], [-21, -3.4], [-15, -4.6], [-8, -6], [2, -5.4], [12, -6.2], [19, -4.4], [23, -1.6], [24, 0]], { tone: 0.12, hatch: SH('b', 0.3, 0.5, 1), w: 0.6 });
    for (let i = 0; i < 6; i++) p.seg(-18 + i * 7.4 + p.lay() * 2, -4.6, -19 + i * 7.4, -0.6, L0);
    for (let i = 0; i <= 6; i++) { const x = -15 + i * 5; p.poly([[x - 0.7, -5.6], [x - 0.7, -11], [x + 0.7, -11], [x + 0.7, -5.6]], { tone: 0.3, w: 0.42 }); }
    p.poly([[-17, -11], [17, -11], [17, -12.6], [-17, -12.6]], { tone: 0.2, w: 0.5 });
    hall(p, 0, -19.6, -12.6, 15, 6, { open: true });
    p.seg(-15, -14.8, 15, -14.8, { w: 0.4, a: 0.8, passes: 1 }); for (let x = -14; x <= 14; x += 2) p.seg(x, -14.8, x, -12.8, { w: 0.26, a: 0.6, passes: 1 });
    roof(p, 0, -19, 21.6, 12.4, { ridge: 0.5, up: 2.2 });
    p.rect(0, -23.4, 8, 2.4, { tone: 0.02, w: 0.36 }); p.seg(-2.6, -23.4, 2.6, -23.4, { w: 0.5, a: 0.9, passes: 1 });
  }, { top: -31, rw: 18, rh: 8, wood: 5 });
  /* 행궁(남한산성): 가운데 큰 집과 양옆 낮은 채 */
  tall('haeng', 54, 38, p => {
    stones(p, -23, -2.4, 23, 0, 1);
    hall(p, -16.4, -8, -2.4, 5.6, 2); roof(p, -16.4, -7.6, 8.4, 5.6, { ridge: 0.5 });
    hall(p, 16.4, -8, -2.4, 5.6, 2); roof(p, 16.4, -7.6, 8.4, 5.6, { ridge: 0.5 });
    stones(p, -10.6, -4.6, 10.6, 0, 1); p.poly([[-2, 0], [-2, -4.6], [2, -4.6], [2, 0]], { tone: 0.02, w: 0.4 }); p.seg(-2, -1.6, 2, -1.6, L0); p.seg(-2, -3.1, 2, -3.1, L0);
    hall(p, 0, -13.4, -4.6, 9.6, 5, { door: true });
    roof(p, 0, -12.8, 14, 7.4, { ridge: 0.62 }); hall(p, 0, -21.6, -19.4, 7.4, 5, { open: true }); roof(p, 0, -21, 11, 7.6, { ridge: 0.5 });
  }, { top: -29, rw: 19, rh: 8, wood: 5 });
  /* 수어장대: 이층 장대 */
  tall('sueo', 30, 40, p => {
    stones(p, -9.6, -3, 9.6, 0, 1);
    hall(p, 0, -10, -3, 8, 5, { open: true }); roof(p, 0, -9.6, 12.4, 6.4, { ridge: 0.62 });
    hall(p, 0, -19.4, -15.4, 5, 3, { tone: 0.1 }); roof(p, 0, -19, 9, 7.2, { ridge: 0.42 });
    flag(p, 11.6, 0, 20);
  }, { top: -27, rw: 10, wood: 4 });

  /* ───────── 적의 본진 ───────── */
  /* 몽골 게르와 툭(말총 깃대) */
  function ger(p, s) {
    p.at(0, 0, 0, q => {
      q.poly([[-8, 0], [-8, -6], [8, -6], [8, 0]], { tone: 0.08, hatch: [{ ang: 0.9, gap: 1.5, a: 0.4, w: 0.26 }, { ang: -0.9, gap: 1.5, a: 0.4, w: 0.26 }], w: 0.55 });
      q.poly([[-8.8, -5.6], [-3, -11.4], [-1.2, -12.2], [1.2, -12.2], [3, -11.4], [8.8, -5.6]], { tone: 0.04, w: 0.6 });
      for (let i = -3; i <= 3; i++) q.seg(i * 0.4, -12, i * 2.6, -6, L0);
      q.rect(0, -12.6, 2.8, 1.2, { tone: 0.5, w: 0.36 });
      q.poly([[-1.8, 0], [-1.8, -5], [1.8, -5], [1.8, 0]], { tone: 0.55, w: 0.45 });
      q.seg(-8, -3, -2, -3, { w: 0.4, a: 0.7, passes: 1 }); q.seg(2, -3, 8, -3, { w: 0.4, a: 0.7, passes: 1 });
    }, s || 1);
  }
  tall('ger', 36, 30, p => { ger(p, 1.25); flag(p, 13.4, 0, 19, 'tug'); flag(p, -13.4, 0, 14, 'dark'); }, { top: -15, rw: 11, rh: 5, wood: 3, tile: false });
  def('gers', 24, 20, p => { ger(p, 1); }, { base: true, grain: 0.34 });
  /* 일본군 진막: 문장을 찍은 장막과 노보리 깃발 */
  tall('jin', 46, 32, p => {
    [-15, -9.4, 9.4, 15].forEach((x, i) => flag(p, x, -2, 20 - (i % 2) * 3, 'nobori'));
    p.poly([[-18, 0], [-18, -8.4], [-9, -9], [0, -8.4], [9, -9], [18, -8.4], [18, 0]], { tone: 0.03, w: 0.55 });
    for (let x = -15; x <= 15; x += 3) p.seg(x, -8.2, x + 0.3, -0.4, { w: 0.26, a: 0.45, passes: 1 });
    [-12, -4, 4, 12].forEach(x => { p.ell(x, -4.6, 1.9, 1.9, { paper: false, tone: 0.7, w: 0.3, passes: 1 }); });
    p.seg(-18, -9.6, 18, -9.6, { w: 0.4, a: 0.7, passes: 1 }); [-18, -9, 0, 9, 18].forEach(x => p.seg(x, -10.4, x, 0, { w: 0.6, a: 0.95, passes: 1 }));
  }, { top: -16, rw: 15, rh: 4, wood: 4, tile: false, smoke: false });
  /* 청 태종의 장막: 큰 천막과 용 깃발 */
  tall('tentq', 46, 34, p => {
    flag(p, -17.6, 0, 24, 'dragon'); flag(p, 16, 0, 20, 'dragon');
    p.poly([[-13, 0], [-13, -7], [13, -7], [13, 0]], { tone: 0.06, w: 0.55 });
    for (let x = -11; x <= 11; x += 2.2) p.seg(x, -6.6, x, -0.4, { w: 0.26, a: 0.45, passes: 1 });
    p.poly([[-2.4, 0], [-2.4, -5.6], [0, -6.6], [2.4, -5.6], [2.4, 0]], { tone: 0.6, w: 0.45 });
    p.poly([[-15, -6.4], [-7, -13], [0, -18], [7, -13], [15, -6.4]], { tone: 0.16, hatch: SH('r', 0.5, 0.5, 1), w: 0.62 });
    for (let i = -6; i <= 6; i++) p.poly([[i * 2.3 - 1.1, -6.6], [i * 2.3, -4.8], [i * 2.3 + 1.1, -6.6]], { tone: 0.4, w: 0.3 });
    p.ell(0, -19, 1.1, 1.1, { tone: 0.7, w: 0.36 }); p.seg(-7, -13, 7, -13, L0);
  }, { top: -18, rw: 14, rh: 5, wood: 3, tile: false });
  /* 토산과 그 위의 토산옥: 성 안을 내려다보고 쏜다 */
  tall('mound', 32, 36, p => {
    p.poly([[-13, 0], [-10.4, -9], [-7.6, -15], [7.6, -15], [10.4, -9], [13, 0]], { tone: 0.12, hatch: [SH('r', 0.5, 0.5, 1.1), { ang: 0.4, gap: 2.2, a: 0.3, w: 0.26 }], w: 0.62 });
    for (let i = 0; i < 4; i++) p.seg(-11 + i * 0.9, -3 - i * 3.6, 11 - i * 0.9, -3 - i * 3.6, { w: 0.28, a: 0.45, passes: 1 });
    p.poly([[-6.4, -15], [-6.4, -20.4], [6.4, -20.4], [6.4, -15]], { tone: 0.1, w: 0.55 });
    for (let x = -5; x <= 5; x += 2) p.seg(x, -20.2, x, -15.2, { w: 0.3, a: 0.6, passes: 1 });
    [-3.6, 0, 3.6].forEach(x => p.rect(x, -17.6, 1.5, 1, { paper: false, tone: 0.8, w: 0.26, passes: 1 }));
    p.poly([[-7.6, -20.2], [0, -24], [7.6, -20.2]], { tone: 0.3, w: 0.5 });
  }, { top: -22, rw: 12, rh: 9, wood: 3, tile: false, tilt: 0.03 });

  /* ───────── 꾸밈: 초가·우물·바위 ───────── */
  def('house', 20, 16, p => { p.poly([[-5.4, 0], [-5.4, -4.4], [5.4, -4.4], [5.4, 0]], { tone: 0.03, w: 0.5 }); p.rect(-1.6, -2, 2, 3.6, { paper: false, tone: 0.45, w: 0.3, passes: 1 }); p.rect(2.6, -2.6, 1.6, 1.4, { paper: false, tone: 0.2, w: 0.26, passes: 1 }); thatch(p, 0, -4, 7.4, 6); }, { base: true, grain: 0.34 });
  def('house3', 20, 12, p => { rubble(p, 6.4, 3.6, 2, false); }, { base: true, grain: 0.34 });
  def('well', 14, 14, p => { p.ell(0, -2.4, 3.8, 2, { tone: 0.08, w: 0.55 }); p.ell(0, -2.6, 2.4, 1.1, { tone: 0.7, w: 0.36 }); p.seg(-3.8, -2.4, -3.8, -0.4, L1); p.seg(3.8, -2.4, 3.8, -0.4, L1); p.line([[-3.8, -0.4], [0, 0.6], [3.8, -0.4]], { s: true, w: 0.45, a: 0.9, passes: 1 }); p.seg(-4.4, -2, -4.4, -8.4, L1); p.seg(4.4, -2, 4.4, -8.4, L1); p.seg(-5, -8.4, 5, -8.4, { w: 0.6, a: 0.95, passes: 1 }); p.seg(0, -8.4, 0, -4, L0); }, { base: true, grain: 0.34 });
  def('rock', 18, 14, p => { p.poly([[-6.6, 0], [-5.6, -4.4], [-2, -7.4], [2.6, -6.6], [6, -3.6], [7, 0]], { tone: 0.14, hatch: SH('r', 0.5, 0.5, 1), w: 0.6 }); p.line([[-2, -7.2], [-0.6, -3.6], [-2.4, -0.4]], { w: 0.3, a: 0.6, passes: 1 }); p.line([[2.6, -6.4], [3, -2.6]], { w: 0.3, a: 0.6, passes: 1 }); }, { base: true, grain: 0.34 });

  /* ───────── 내 무기: 위에서 본 모습. 앞이 오른쪽이다 ───────── */
  function tracks(p, len, y, w) { [-1, 1].forEach(s => { p.poly([[-len, s * y - w], [len, s * y - w], [len + 0.8, s * y], [len, s * y + w], [-len, s * y + w], [-len - 0.8, s * y]], { tone: 0.5, w: 0.45 }); for (let x = -len + 0.8; x < len; x += 1.5) p.seg(x, s * y - w + 0.3, x, s * y + w - 0.3, { w: 0.24, a: 0.5, passes: 1 }); }); }
  def('k9h', 30, 18, p => {
    tracks(p, 10.4, 5, 1.5);
    p.poly([[-10.6, -4.2], [8.6, -4.2], [11.4, -2.4], [11.4, 2.4], [8.6, 4.2], [-10.6, 4.2]], { tone: 0.08, hatch: SH('b', 0.6, 0.4, 1.1), w: 0.6 });
    p.rect(7.4, -1.8, 2.6, 2.2, { tone: 0.2, w: 0.36 }); p.seg(4.6, -4, 4.6, 4, L0); p.rect(-9.4, 0, 1.4, 5, { tone: 0.2, w: 0.3 });
  }, { grain: 0.34 });
  def('k9t', 40, 14, p => {
    p.poly([[-2.4, -0.75], [15, -0.6], [15, 0.6], [-2.4, 0.75]], { tone: 0.2, w: 0.45 });
    p.rect(15.8, 0, 2.6, 2, { tone: 0.35, w: 0.42 }); p.seg(15.8, -1, 15.8, 1, L0); p.rect(7, 0, 2.2, 1.9, { tone: 0.3, w: 0.36 });
    p.poly([[-7.6, -4], [1.4, -4.4], [3.4, -2.6], [3.4, 2.6], [1.4, 4.4], [-7.6, 4]], { tone: 0.12, hatch: SH('b', 0.55, 0.45, 1), w: 0.62 });
    p.ell(-1.4, -1.9, 1.3, 1.3, { tone: 0.25, w: 0.36 }); p.rect(-4.6, 1.6, 2.6, 2, { tone: 0.2, w: 0.3 }); p.seg(-1.4, -1.9, 1.6, -3.4, { w: 0.5, a: 1, passes: 1 }); p.seg(-7.6, -2, -7.6, 2, L0);
  }, { grain: 0.34 });
  def('k2h', 30, 18, p => {
    tracks(p, 10.6, 4.8, 1.3);
    p.poly([[-10.8, -4.6], [7.6, -4.6], [11.8, -2.2], [11.8, 2.2], [7.6, 4.6], [-10.8, 4.6]], { tone: 0.2, hatch: SH('b', 0.55, 0.5, 1), w: 0.6 });
    p.line([[7.6, -4.4], [9, 0], [7.6, 4.4]], { w: 0.3, a: 0.6, passes: 1 }); p.rect(-9.4, 0, 2, 6, { tone: 0.36, hatch: { ang: 0, gap: 0.8, a: 0.5, w: 0.24 }, w: 0.3 });
    [-3, 3].forEach(y => p.seg(-10, y, 6, y, { w: 0.26, a: 0.45, passes: 1 }));
  }, { grain: 0.34 });
  def('k2t', 44, 14, p => {
    p.poly([[2, -0.62], [17.6, -0.5], [17.6, 0.5], [2, 0.62]], { tone: 0.3, w: 0.45 }); p.rect(10, 0, 3.4, 1.7, { tone: 0.42, w: 0.36 }); p.rect(17.9, 0, 0.9, 1.4, { tone: 0.5, w: 0.3 });
    p.poly([[-7, -3.6], [-1.6, -4.2], [3.6, -2.2], [5, 0], [3.6, 2.2], [-1.6, 4.2], [-7, 3.6], [-8, 0]], { tone: 0.26, hatch: SH('b', 0.5, 0.5, 0.95), w: 0.62 });
    p.line([[-1.6, -4], [0.6, 0], [-1.6, 4]], { w: 0.3, a: 0.6, passes: 1 });
    p.ell(-2.6, 1.7, 1.2, 1.2, { tone: 0.4, w: 0.36 }); p.ell(-3.4, -1.7, 1.05, 1.05, { tone: 0.3, w: 0.32 }); p.seg(-3.4, -1.7, -0.4, -2.6, { w: 0.46, a: 1, passes: 1 }); p.rect(-6.6, 0, 1.6, 4.6, { tone: 0.36, w: 0.3 });
  }, { grain: 0.34 });
  /* 대호김종서함: 위에서 본 이지스 구축함. 뱃머리가 오른쪽 */
  def('ddg', 76, 22, p => {
    p.poly([[-30, -3.6], [-31, 0], [-30, 3.6], [-12, 5], [10, 4.8], [22, 3], [31, 0], [22, -3], [10, -4.8], [-12, -5]], { s: true, tone: 0.1, hatch: SH('b', 0.6, 0.45, 1.05), w: 0.7 });
    p.line([[-29, 0], [29, 0]], { w: 0.22, a: 0.25, passes: 1 });
    p.ell(20.6, 0, 1.3, 1.3, { tone: 0.3, w: 0.4 }); p.seg(20.6, 0, 24.6, 0, { w: 0.6, a: 1, passes: 1 });
    p.rect(14.4, 0, 5, 4.4, { tone: 0.16, hatch: [{ ang: 0, gap: 1.1, a: 0.5, w: 0.24 }, { ang: PI / 2, gap: 1.1, a: 0.5, w: 0.24 }], w: 0.4 });
    p.poly([[4, -4], [10, -3.4], [11.6, 0], [10, 3.4], [4, 4], [2, 2.8], [2, -2.8]], { tone: 0.22, w: 0.55 }); p.ell(6.6, 0, 1.5, 1.5, { tone: 0.06, w: 0.36 }); p.seg(6.6, 0, 6.6, -3, L0);
    p.rect(-1.6, 0, 4, 4.4, { tone: 0.3, w: 0.45 }); p.ell(-1.6, 0, 1.2, 1.2, { tone: 0.75, w: 0.3 });
    p.rect(-7.6, 0, 4, 4.8, { tone: 0.16, hatch: [{ ang: 0, gap: 1.1, a: 0.5, w: 0.24 }, { ang: PI / 2, gap: 1.1, a: 0.5, w: 0.24 }], w: 0.4 });
    p.rect(-13.4, 0, 4, 4.2, { tone: 0.3, w: 0.45 }); p.ell(-13.4, 0, 1.1, 1.1, { tone: 0.75, w: 0.3 });
    p.rect(-17.4, 0, 2, 5.4, { tone: 0.22, w: 0.4 }); p.ell(-17.4, 0, 0.9, 0.9, { tone: 0.5, w: 0.3 });
    p.ell(-24.4, 0, 3, 3, { paper: false, w: 0.3, a: 0.6, passes: 1 }); p.seg(-25.4, -1.2, -25.4, 1.2, L0); p.seg(-23.4, -1.2, -23.4, 1.2, L0); p.seg(-25.4, 0, -23.4, 0, L0);
  }, { grain: 0.34 });
  /* LAH-1 미르온: 위에서 본 기체. 기수가 오른쪽. 회전 날개는 따로 그려 돌린다 */
  def('lah', 34, 22, p => {
    p.poly([[-3, -0.8], [-14, -0.55], [-14, 0.55], [-3, 0.8]], { tone: 0.42, w: 0.6 });
    p.poly([[-12.6, -3], [-11.4, -3], [-11.4, 3], [-12.6, 3]], { tone: 0.3, w: 0.36 }); p.seg(-14.6, -2.2, -14.6, 1.2, { w: 0.6, a: 0.9, passes: 1 });
    p.poly([[-1, -2.4], [1.6, -6], [3.4, -6], [3, -2.4]], { tone: 0.38, w: 0.55 }); p.poly([[-1, 2.4], [1.6, 6], [3.4, 6], [3, 2.4]], { tone: 0.38, w: 0.55 });
    [-6.4, 6.4].forEach(y => { p.rect(2.6, y, 4.4, 1.7, { tone: 0.5, w: 0.36 }); p.seg(4.8, y - 0.5, 4.8, y + 0.5, L0); });
    p.poly([[-4, 0], [-2.4, -2.4], [3, -2.8], [7.4, -2], [9.6, 0], [7.4, 2], [3, 2.8], [-2.4, 2.4]], { s: true, tone: 0.34, hatch: SH('b', 0.5, 0.6, 0.95), w: 0.85 });
    p.poly([[5, -1.7], [8.2, -1.1], [8.8, 0], [8.2, 1.1], [5, 1.7]], { s: true, tone: 0.45, w: 0.36 }); p.seg(9.6, 0.5, 12.4, 0.5, { w: 0.5, a: 1, passes: 1 });
    p.ell(1, 0, 0.9, 0.9, { tone: 0.7, w: 0.3 });
  }, { grain: 0.34 });
  def('rotor', 32, 32, (p, i) => {
    p.ell(0, 0, 14, 14, { paper: false, w: 0.22, a: 0.22, passes: 1, jit: 0.1 });
    for (let k = 0; k < 4; k++) { const a = i * 0.52 + k * PI / 2; p.seg(Math.cos(a) * 1, Math.sin(a) * 1, Math.cos(a) * 14, Math.sin(a) * 14, { w: 0.7, a: 0.5, passes: 1, jit: 0.1, noOver: true }); p.seg(Math.cos(a + 0.2) * 5, Math.sin(a + 0.2) * 5, Math.cos(a + 0.2) * 13.4, Math.sin(a + 0.2) * 13.4, { w: 0.4, a: 0.2, passes: 1, jit: 0.1, noOver: true }); }
  }, { noFill: true, boil: 3, grain: 0.3 });

  /* ───────── 고르는 화면의 옆모습 ───────── */
  function wheels(p, x0, x1, y, n, r) { for (let i = 0; i < n; i++) { const x = x0 + i * (x1 - x0) / (n - 1); p.ell(x, y, r, r, { tone: 0.2, w: 0.5 }); p.ell(x, y, r * 0.4, r * 0.4, { tone: 0.6, w: 0.3 }); } }
  def('pk9', 110, 56, p => {
    p.poly([[-34, 8], [-39, 13], [-36, 20], [22, 20], [28, 14], [24, 8]], { s: true, tone: 0.4, w: 0.6 }); wheels(p, -31, 18, 14.4, 6, 4.4); p.ell(24.4, 11, 2.6, 2.6, { tone: 0.3, w: 0.45 }); p.ell(-36.4, 12, 2.4, 2.4, { tone: 0.3, w: 0.45 });
    p.poly([[-38, 8], [-38, -1], [16, -1], [30, 3], [30, 8]], { tone: 0.08, hatch: SH('b', 0.5, 0.45, 1.2), w: 0.7 }); p.seg(8, -0.6, 8, 7.6, L0);
    p.poly([[-10, -8], [44, -18.4], [44.6, -15.8], [-9, -4.6]], { tone: 0.2, w: 0.55 }); p.poly([[42.4, -19.6], [49.6, -21], [50.4, -17], [43.4, -15.4]], { tone: 0.35, w: 0.5 }); p.seg(46.4, -20.2, 47.2, -16.4, L0); p.poly([[14, -13.6], [20, -14.8], [20.6, -10.6], [14.8, -9.4]], { tone: 0.3, w: 0.45 });
    p.poly([[-36, -1], [-36, -14], [-30, -17], [-6, -17], [0, -12], [2, -1]], { tone: 0.12, hatch: SH('b', 0.5, 0.45, 1.1), w: 0.7 }); p.seg(-36, -6, 1, -6, L0);
    p.rect(-16, -18.6, 6, 2.6, { tone: 0.3, w: 0.45 }); p.seg(-16, -19.6, -8, -23, { w: 0.7, a: 1, passes: 1 }); p.seg(-30, -17, -30, -27, { w: 0.45, a: 0.9, passes: 1 });
  }, { boil: 1, grain: 0.34 });
  def('pk2', 110, 56, p => {
    p.poly([[-38, 9], [-43, 13.4], [-39, 20], [28, 20], [35, 13.4], [30, 9]], { s: true, tone: 0.45, w: 0.6 }); wheels(p, -34, 24, 14.8, 6, 4.2); p.ell(31, 11.6, 2.6, 2.6, { tone: 0.3, w: 0.45 }); p.ell(-40.4, 12, 2.4, 2.4, { tone: 0.3, w: 0.45 });
    p.poly([[-42, 9], [-42, 2], [-30, 0], [22, 0], [38, 6], [36, 9]], { tone: 0.2, hatch: SH('b', 0.5, 0.5, 1.1), w: 0.7 }); p.poly([[-40, 9], [-40, 12], [30, 12], [32, 9]], { tone: 0.3, w: 0.4 }); for (let x = -32; x < 30; x += 9) p.seg(x, 9.2, x, 11.8, L0);
    p.poly([[4, -6.6], [52, -8.6], [52, -6.2], [4, -3.4]], { tone: 0.3, w: 0.5 }); p.poly([[26, -9], [36, -9.4], [36, -5.2], [26, -4.6]], { tone: 0.42, w: 0.45 }); p.rect(52.6, -7.4, 1.6, 3.4, { tone: 0.5, w: 0.36 });
    p.poly([[-28, 0], [-30, -9.4], [-18, -12.4], [0, -12.4], [14, -6], [10, 0]], { tone: 0.26, hatch: SH('b', 0.5, 0.5, 1), w: 0.7 }); p.line([[0, -12.2], [4, -5], [2, -0.4]], { w: 0.3, a: 0.6, passes: 1 });
    p.rect(-14, -14.2, 7, 2.8, { tone: 0.36, w: 0.45 }); p.seg(-14, -15.4, -5, -17.6, { w: 0.6, a: 1, passes: 1 }); p.seg(-26, -10.4, -26, -22, { w: 0.42, a: 0.9, passes: 1 }); p.rect(-4, -14, 3, 2, { tone: 0.5, w: 0.36 });
  }, { boil: 1, grain: 0.34 });
  def('pddg', 110, 56, p => {
    p.line([[-54, 15.4], [-40, 14.4], [-26, 15.6], [-10, 14.4], [8, 15.6], [24, 14.4], [40, 15.6], [54, 14.6]], { s: true, w: 0.4, a: 0.6, passes: 1 });
    p.poly([[-48, 3], [-46, 14], [42, 14], [51, 1], [38, 3.4]], { tone: 0.14, hatch: SH('b', 0.45, 0.5, 1.1), w: 0.72 }); p.seg(-46, 9, 44, 9, L0);
    p.rect(34.6, 0.6, 3.6, 3.6, { tone: 0.3, w: 0.45 }); p.seg(36, 0, 42.4, -1.6, { w: 0.6, a: 1, passes: 1 }); p.rect(27, 1.6, 6, 2.6, { tone: 0.2, w: 0.4 });
    p.poly([[10, 3.4], [10, -10], [14, -13], [22, -13], [24, -4], [24, 3.4]], { tone: 0.16, hatch: SH('b', 0.5, 0.4, 1.1), w: 0.66 });
    p.poly([[12.6, -9], [17.6, -10.4], [17.6, -5], [12.6, -4]], { tone: 0.5, w: 0.4 }); p.seg(19, -9.6, 23, -9.6, { w: 0.5, a: 0.9, passes: 1 });
    p.seg(15.6, -13, 14, -27, { w: 0.7, a: 1, passes: 1 }); p.seg(10.6, -22, 18.4, -22, { w: 0.5, a: 0.9, passes: 1 }); p.seg(11.6, -18, 17.4, -18, { w: 0.42, a: 0.9, passes: 1 }); p.ell(14.2, -27.6, 1, 1, { tone: 0.6, w: 0.3 });
    p.poly([[-2, 3.4], [-1, -8.4], [6, -8.4], [7, 3.4]], { tone: 0.3, w: 0.55 }); p.poly([[-0.4, -8.4], [0.2, -11], [4.8, -11], [5.4, -8.4]], { tone: 0.6, w: 0.4 });
    p.rect(-9, 1.6, 8, 3.4, { tone: 0.2, w: 0.42 });
    p.poly([[-24, 3.4], [-23, -7.4], [-15, -7.4], [-14, 3.4]], { tone: 0.3, w: 0.55 }); p.poly([[-22, -7.4], [-21.4, -10], [-16.6, -10], [-16, -7.4]], { tone: 0.6, w: 0.4 }); p.ell(-19, -12, 1.5, 1.8, { tone: 0.06, w: 0.4 });
    p.poly([[-36, 3.2], [-36, -3], [-26, -3], [-26, 3.2]], { tone: 0.2, w: 0.5 }); p.seg(-47, 3, -37, 3, { w: 0.4, a: 0.8, passes: 1 }); p.seg(-48, 3, -48, -3, { w: 0.42, a: 0.9, passes: 1 });
  }, { boil: 1, grain: 0.34 });
  def('plah', 110, 56, p => {
    p.seg(-36, -19, 40, -19, { w: 0.9, a: 0.95, passes: 2 }); p.seg(2, -19, 2, -13, { w: 0.9, a: 1, passes: 1 }); p.rect(2, -13, 9, 3, { tone: 0.4, w: 0.45 });
    p.poly([[-8, -8], [-44, -4.4], [-44, -1.4], [-8, 3]], { tone: 0.16, w: 0.6 });
    p.poly([[-46, -14], [-42, -14.6], [-39, -2], [-45, -1]], { tone: 0.26, w: 0.55 }); p.ell(-44.6, -6, 5.6, 5.6, { paper: false, w: 0.3, a: 0.45, passes: 1 }); p.ell(-44.6, -6, 1, 1, { tone: 0.7, w: 0.3 });
    p.poly([[-12, -9], [-6, -12.4], [14, -12.4], [26, -8], [31, -1], [28, 6], [10, 9.6], [-8, 8]], { s: true, tone: 0.12, hatch: SH('b', 0.5, 0.45, 1.05), w: 0.72 });
    p.poly([[15, -10.6], [24, -7.4], [28.4, -1.2], [16, -1.2]], { s: true, tone: 0.42, w: 0.45 }); p.seg(20, -9.4, 21, -1.4, L0);
    p.rect(2, -4, 8, 6, { paper: false, tone: 0.3, w: 0.36, passes: 1 });
    p.seg(-2, 4, 8, 6, { w: 0.6, a: 0.9, passes: 1 }); p.poly([[-6, 4.4], [-6, 7.6], [10, 7.6], [12, 6], [10, 4.4]], { tone: 0.5, w: 0.45 }); p.poly([[-4, 8.4], [-4, 10.4], [8, 10.4], [8, 8.4]], { tone: 0.3, w: 0.36 });
    p.poly([[24, 5.4], [27, 9], [36, 9.6], [36, 8.4], [28, 5]], { tone: 0.5, w: 0.4 });
    p.seg(-4, 9, -6, 15, L1); p.seg(16, 9, 18, 15, L1); p.seg(-12, 15.4, 24, 15.4, { w: 0.7, a: 1, passes: 1 }); p.line([[24, 15.4], [27, 14]], { w: 0.6, a: 1, passes: 1 });
  }, { boil: 1, grain: 0.34 });

  /* ───────── 공성 병기 ───────── */
  function catapult(p, fired) {
    p.poly([[-6, 4], [-6, 2.6], [6, 2.6], [6, 4]], { tone: 0.3, w: 0.45 }); p.ell(-4.6, 4.4, 1.5, 1.5, { tone: 0.2, w: 0.4 }); p.ell(4.6, 4.4, 1.5, 1.5, { tone: 0.2, w: 0.4 });
    p.line([[-4.6, 2.6], [0, -5.4], [4.6, 2.6]], { w: 0.75, a: 1, passes: 2 }); p.seg(-2.4, -1, 2.4, -1, L1);
    if (fired) { p.seg(-6.4, 1, 6.6, -9.6, { w: 0.85, a: 1, passes: 2 }); p.line([[6.6, -9.6], [8.6, -7], [8, -5]], { s: true, w: 0.36, a: 0.8, passes: 1 }); }
    else { p.seg(-7.4, -8.4, 6, 0.6, { w: 0.85, a: 1, passes: 2 }); p.line([[-7.4, -8.4], [-8.4, -4.6]], { w: 0.36, a: 0.8, passes: 1 }); p.ell(-8.4, -3.8, 1.2, 1.2, { tone: 0.5, w: 0.36 }); }
    for (let i = 0; i < 3; i++) p.seg(6 - i * 0.5, 0.4, 7 + i, 4.4, L0);
  }
  def('cat', 22, 22, p => catapult(p, false), { grain: 0.34 });
  def('catf', 22, 22, p => catapult(p, true), { grain: 0.34 });
  /* 귀갑차: 거북 등 같은 덮개를 씌운 수레 */
  def('gwi', 22, 16, p => {
    p.ell(-4.4, 4.2, 1.7, 1.7, { tone: 0.2, w: 0.42 }); p.ell(4.4, 4.2, 1.7, 1.7, { tone: 0.2, w: 0.42 });
    p.poly([[-8, 3.4], [-7.4, -1.6], [-4, -5], [4, -5], [7.4, -1.6], [8, 3.4]], { s: true, tone: 0.22, w: 0.62 });
    for (let j = 0; j < 3; j++) for (let i = -3; i <= 3; i++) { const x = i * 2 + (j & 1 ? 1 : 0), y = -3.4 + j * 2.2; if (Math.abs(x) < 7 - (2 - j)) p.poly([[x - 0.9, y], [x, y - 0.9], [x + 0.9, y], [x, y + 0.9]], { paper: false, w: 0.26, a: 0.7, passes: 1 }); }
    p.seg(-8, 3.4, 8, 3.4, { w: 0.5, a: 0.9, passes: 1 });
  }, { grain: 0.34 });

  /* ───────── 군선: 위에서 본 모습. 뱃머리가 오른쪽 ───────── */
  function oars(p, x0, x1, y, n) { for (let i = 0; i < n; i++) { const x = x0 + i * (x1 - x0) / (n - 1); p.seg(x, y, x - 0.8, y + (y > 0 ? 2.2 : -2.2), { w: 0.3, a: 0.7, passes: 1 }); } }
  def('seki', 18, 12, p => {
    oars(p, -3.6, 2.6, 1.9, 4); oars(p, -3.6, 2.6, -1.9, 4);
    p.poly([[-6, -1.9], [3, -2], [7, 0], [3, 2], [-6, 1.9]], { tone: 0.42, w: 0.55 });
    p.rect(-1, 0, 4.4, 2.4, { tone: 0.2, w: 0.36 }); p.seg(1, -3.4, 1, 3.4, { w: 0.6, a: 0.95, passes: 1 }); p.dot(1, 0, 0.6, 0.9);
  }, { grain: 0.34 });
  def('atake', 26, 16, p => {
    oars(p, -6.6, 5, 3.6, 6); oars(p, -6.6, 5, -3.6, 6);
    p.poly([[-9.6, -3.6], [5.6, -3.8], [10.6, 0], [5.6, 3.8], [-9.6, 3.6]], { tone: 0.3, w: 0.62 });
    p.rect(-1.4, 0, 12.6, 5.4, { tone: 0.5, hatch: [{ ang: 0.8, gap: 1.2, a: 0.5, w: 0.24 }, { ang: -0.8, gap: 1.2, a: 0.5, w: 0.24 }], w: 0.5 });
    p.rect(-2.4, 0, 4, 3.4, { tone: 0.12, w: 0.45 }); p.seg(-4.4, -1.7, -0.4, 1.7, L0); p.seg(-4.4, 1.7, -0.4, -1.7, L0); p.seg(3.4, -5, 3.4, 5, { w: 0.6, a: 0.95, passes: 1 });
  }, { grain: 0.34 });
  function panok(p, big) {
    const s = big ? 1.3 : 1;
    p.at(0, 0, 0, q => {
      oars(q, -5, 4, 3.3, 6); oars(q, -5, 4, -3.3, 6);
      q.poly([[-7.4, -3], [5.6, -3.2], [8, -1.6], [8, 1.6], [5.6, 3.2], [-7.4, 3]], { tone: 0.03, w: 0.62 });
      q.rect(-0.6, 0, 11.4, 4.6, { tone: 0.06, w: 0.45 }); for (let x = -5; x <= 4; x += 1.8) { q.dot(x, -2.3, 0.3, 0.7); q.dot(x, 2.3, 0.3, 0.7); }
      q.rect(-1, 0, 3.2, 2.6, { tone: 0.16, w: 0.42 }); q.seg(-2.6, -1.3, 0.6, 1.3, L0); q.seg(-2.6, 1.3, 0.6, -1.3, L0); q.dot(3.6, 0, 0.6, 0.85); q.dot(-4.6, 0, 0.5, 0.85);
      if (big) { q.seg(-1, 0, -1, -6.4, { w: 0.5, a: 1, passes: 1 }); q.poly([[-0.8, -6.4], [3.6, -5.8], [3.6, -3.4], [-0.8, -3.6]], { tone: 0.02, w: 0.42 }); q.ell(1.4, -4.8, 0.8, 0.8, { paper: false, w: 0.26, a: 0.8, passes: 1 }); }
    }, s);
  }
  def('panok', 22, 14, p => panok(p, false), { grain: 0.34 });
  /* 나룻배: 병사를 가득 태우고 염하를 건넌다 (narue는 빈 배) */
  function naru(p, full) {
    oars(p, -2.4, 1.6, 2, 3); oars(p, -2.4, 1.6, -2, 3);
    p.poly([[-5.2, -1.5], [-4, -2.1], [2.6, -2.1], [5.6, 0], [2.6, 2.1], [-4, 2.1], [-5.2, 1.5]], { tone: 0.12, w: 0.55 });
    p.seg(-3.4, -1.9, -3.4, 1.9, L0); p.seg(2.2, -1.9, 2.2, 1.9, L0);
    if (full) for (let j = -1; j <= 1; j++) for (let i = 0; i < 5; i++) p.dot(-2.6 + i * 1.1 + (j ? 0.4 : 0), j * 1.05, 0.46, 0.92);
  }
  def('naru', 14, 10, p => naru(p, true), { grain: 0.34 });
  def('narue', 14, 10, p => naru(p, false), { grain: 0.34 });
  /* 홍이포: 옆에서 본 모습. 포구가 왼쪽(강화도 쪽) */
  def('hongi', 20, 14, p => {
    p.poly([[-1, 1.2], [7.6, 4.4], [7.6, 5.2], [-1.6, 2.6]], { tone: 0.3, w: 0.42 });
    p.poly([[-8.6, -3.2], [-8.2, -4.6], [2.6, -1.9], [3.4, 0.2], [2.4, 1.3]], { tone: 0.72, w: 0.55 }); p.seg(-5.4, -3.9, -5.8, -2.4, L0); p.seg(-1.6, -3, -2, -0.9, L0); p.dot(3.6, 0.1, 0.7, 0.9);
    p.ell(0.4, 2.6, 2.9, 2.9, { tone: 0.08, w: 0.55 }); p.dot(0.4, 2.6, 0.6, 0.9); for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.3; p.seg(0.4, 2.6, 0.4 + Math.cos(a) * 2.7, 2.6 + Math.sin(a) * 2.7, L0); }
  }, { grain: 0.34 });
  def('flag', 30, 22, p => panok(p, true), { grain: 0.34 });
  def('geobuk', 24, 14, p => {
    oars(p, -5, 4, 3.3, 5); oars(p, -5, 4, -3.3, 5);
    p.poly([[-7.6, 0], [-6, -2.8], [0, -3.6], [6, -2.8], [8, 0], [6, 2.8], [0, 3.6], [-6, 2.8]], { s: true, tone: 0.2, w: 0.62 });
    for (let j = -1; j <= 1; j++) for (let i = -3; i <= 3; i++) { const x = i * 1.9 + (j ? 0.95 : 0), y = j * 1.7; if (Math.abs(x) < 6.4 - Math.abs(j)) p.poly([[x - 0.8, y], [x, y - 0.8], [x + 0.8, y], [x, y + 0.8]], { paper: false, w: 0.24, a: 0.75, passes: 1 }); }
    p.poly([[7.6, -0.8], [10.4, -0.9], [11.2, 0], [10.4, 0.9], [7.6, 0.8]], { tone: 0.3, w: 0.45 }); p.dot(10.2, -0.3, 0.3, 0.9);
  }, { grain: 0.34 });

  /* ───────── 터지는 것 ───────── */
  def('burst', 40, 40, (p, i) => {
    const r = p.rng, n = 11, pts = [], R = 15;
    for (let k = 0; k < n * 2; k++) { const a = k / (n * 2) * 6.2832 + i * 0.3, q = (k & 1 ? 0.48 : 1) * R * (0.78 + r() * 0.3); pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
    p.poly(pts, { tone: 0.02, w: 0.9, a: 1 });
    const q = []; for (let k = 0; k < n * 2; k++) { const a = k / (n * 2) * 6.2832 + i * 0.3 + 0.2, d = (k & 1 ? 0.3 : 0.62) * R * (0.8 + r() * 0.3); q.push([Math.cos(a) * d, Math.sin(a) * d]); }
    p.poly(q, { paper: false, w: 0.5, a: 0.7 }); p.scribble(0, 0, 4, { turns: 2.4, w: 0.4, a: 0.7 });
    for (let k = 0; k < 9; k++) { const a = r() * 6.28; p.seg(Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05, Math.cos(a) * R * (1.2 + r() * 0.12), Math.sin(a) * R * (1.2 + r() * 0.12), { w: 0.6, a: 0.9, passes: 1 }); }
  }, { boil: 3, grain: 0.3 });
  def('dust', 26, 22, p => { [[-4.4, 1, 4.4], [3.4, 1.6, 4.8], [0, -3, 5.2], [-1, 3, 3.4]].forEach(q => p.scribble(q[0], q[1], q[2], { turns: 2.6, w: 0.34, a: 0.55 })); }, { noFill: true, boil: 3, grain: 0.3 });
  def('puff', 12, 12, p => { p.scribble(0, 0, 3.6, { turns: 2.2, w: 0.3, a: 0.6 }); }, { noFill: true, boil: 3, grain: 0.3 });
  def('deb', 8, 8, p => { p.poly([[-2, 0.4], [-0.8, -1.8], [1.4, -1.4], [2.2, 0.6], [0.4, 1.8]], { tone: 0.2, w: 0.5 }); }, { boil: 2, grain: 0.3 });
  def('stick', 10, 6, p => { p.seg(-3.6, 0.4, 3.6, -0.4, { w: 0.9, a: 1, passes: 2 }); }, { noFill: true, boil: 2, grain: 0.3 });
  def('drop', 6, 8, p => { p.poly([[0, -2.6], [1.3, 0.6], [0, 2], [-1.3, 0.6]], { s: true, tone: 0.04, w: 0.42 }); }, { boil: 2, grain: 0.3 });
  def('splash', 26, 30, (p, i) => {
    const h = [6, 12, 9][i], w = [3, 5, 7][i];
    for (let k = -3; k <= 3; k++) p.line([[k * 0.8, 8], [k * w * 0.36, 8 - h * (1 - Math.abs(k) * 0.14)], [k * w * 0.5 + (k < 0 ? -1 : 1), 8 - h * (0.7 - Math.abs(k) * 0.1)]], { s: true, w: 0.5, a: 0.85, passes: 1 });
    p.ell(0, 9, w + 2, 1.8, { paper: false, w: 0.4, a: 0.7, passes: 1 }); if (i) p.ell(0, 9.4, w + 5, 2.8, { paper: false, w: 0.3, a: 0.4, passes: 1 });
  }, { noFill: true, boil: 3, grain: 0.3 });
  /* 날아가는 병사: 적은 꽉 찬 먹색에 저마다의 쓰개(몽골 털모자 · 일본 진가사 · 청 투구), 아군은 흰 옷에 갓 */
  function bodyE(p, hat) {
    p.ell(0, -2.2, 1.1, 1.1, { tone: 0.85, w: 0.4 }); p.poly([[-1.1, -1], [1.1, -1], [0.9, 1.6], [-0.9, 1.6]], { tone: 0.85, w: 0.4 }); p.seg(-1, -0.6, -3, -2, L1); p.seg(1, -0.6, 3, -1.6, L1); p.seg(-0.6, 1.6, -1.8, 3.6, L1); p.seg(0.6, 1.6, 2, 3.4, L1);
    if (hat === 'm') { p.poly([[-1.7, -2.7], [0, -4.6], [1.7, -2.7]], { tone: 0.6, w: 0.4 }); p.seg(-1.7, -2.7, -1.8, -1.5, L1); p.seg(1.7, -2.7, 1.8, -1.5, L1); }
    else if (hat === 'j') { p.poly([[-2.6, -2.8], [0, -4.1], [2.6, -2.8]], { tone: 0.5, w: 0.4 }); p.seg(1.2, 0.2, 4.6, 1.6, { w: 0.5, a: 1, passes: 1 }); }
    else { p.poly([[-1.5, -2.8], [-1, -3.8], [1, -3.8], [1.5, -2.8]], { tone: 0.6, w: 0.4 }); p.seg(0, -3.8, 0, -5.2, { w: 0.45, a: 1, passes: 1 }); }
  }
  def('bodyEm', 12, 12, p => bodyE(p, 'm'), { boil: 1, grain: 0.3 });
  def('bodyEj', 12, 12, p => bodyE(p, 'j'), { boil: 1, grain: 0.3 });
  def('bodyEq', 12, 12, p => bodyE(p, 'q'), { boil: 1, grain: 0.3 });
  def('bodyA', 10, 10, p => { p.poly([[-1.1, -1], [1.1, -1], [1.3, 2], [-1.3, 2]], { tone: 0, w: 0.42 }); p.ell(0, -2, 0.9, 0.9, { tone: 0, w: 0.36 }); p.seg(-2.2, -2.6, 2.2, -2.6, { w: 0.6, a: 1, passes: 1 }); p.rect(0, -3.4, 1.6, 1.2, { tone: 0.85, w: 0.3 }); p.seg(-1, -0.4, -3, -1.4, L1); p.seg(1, -0.4, 3, -1.2, L1); p.seg(-0.6, 2, -1.6, 3.8, L1); p.seg(0.6, 2, 1.8, 3.6, L1); }, { boil: 1, grain: 0.3 });
  /* 탄 */
  def('shell', 8, 6, p => { p.poly([[-2.6, -0.8], [1, -0.8], [2.8, 0], [1, 0.8], [-2.6, 0.8]], { tone: 0.7, w: 0.4 }); }, { boil: 1, grain: 0.3 });
  def('stone', 6, 6, p => { p.ell(0, 0, 1.6, 1.5, { tone: 0.3, w: 0.5 }); }, { boil: 1, grain: 0.3 });
  def('msl', 16, 6, p => { p.poly([[-6, -0.9], [4, -0.9], [6.6, 0], [4, 0.9], [-6, 0.9]], { tone: 0.1, w: 0.45 }); p.poly([[-6, -0.9], [-7, -2.2], [-4.6, -0.9]], { tone: 0.5, w: 0.3 }); p.poly([[-6, 0.9], [-7, 2.2], [-4.6, 0.9]], { tone: 0.5, w: 0.3 }); p.seg(1, -0.8, 1, 0.8, L0); }, { boil: 1, grain: 0.3 });

  /* 싸움터를 열기 전에 미리 그려 둘 그림 */
  DS.WARM = ['wall0', 'wall1', 'wall2', 'wall3', 'pal0', 'pal1', 'pal2', 'pal3', 'house', 'house3', 'burst', 'dust', 'puff', 'deb', 'stick', 'drop', 'splash', 'bodyEm', 'bodyEj', 'bodyEq', 'bodyA', 'shell', 'stone', 'msl'];
  DS.STAGEART = [['gate', 'tower', 'gwana', 'ger', 'gers', 'well', 'cat', 'catf'], ['gate', 'tower', 'chok', 'jin', 'mound', 'rock', 'gwi'], ['seki', 'atake', 'panok', 'flag', 'geobuk'], ['gate', 'tower', 'haeng', 'sueo', 'tentq'], ['gate', 'tower', 'gwana', 'tentq', 'gers', 'hongi', 'naru', 'narue', 'panok']];
  DS.WEAPONART = [['k9h', 'k9t'], ['k2h', 'k2t'], ['ddg'], ['lah', 'rotor']];
  DS.artNames = function (si, wi) { const o = DS.WARM.slice(); DS.STAGEART[si].forEach(n => { if (ART.defs[n + '0']) for (let d = 0; d < 4; d++) o.push(n + d); else o.push(n); }); DS.WEAPONART[wi].forEach(n => o.push(n)); return o; };
})();
