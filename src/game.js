/* 전장 — 병사 한 명이 한 개체다. 4칸 격자의 밀도와 흐름장으로 걷고, 붐비면 멈추고, 맞닿으면 싸운다.
   성벽·문·목책·누각은 방어력이 깎이면 금이 가고 무너져 잔해가 된다. 내가 조종하는 것은 고른 현대 전투장비다. */
(function () {
  'use strict';
  const DS = window.DS, RNG = DS.RNG, CS = DS.CS, T = DS.T, TSPD = DS.TSPD, PI = Math.PI;
  const VW = DS.W, VH = DS.VH;
  const MAXS = 116000, CAP = 5;
  const DXI = [1, 1, 0, -1, -1, -1, 0, 1], DYI = [0, 1, 1, 1, 0, -1, -1, -1], DXF = DXI.map((v, k) => v / (k & 1 ? 1.4142 : 1)), DYF = DYI.map((v, k) => v / (k & 1 ? 1.4142 : 1));
  const BRK = { wall: 45, gate: 28, pal: 10, bld: 30 };
  /* 병사 종류: 0 보병 · 1 궁수/조총수 · 2 기병.  sp 빠르기(칸/틱) · mel 근접 힘 · rng 사거리(칸) */
  const TY = [{ sp: 0.2, mel: 1, rng: 0 }, { sp: 0.19, mel: 0.5, rng: 46 }, { sp: 0.46, mel: 1.6, rng: 0 }];
  /* 전투장비 수치는 모두 게임 값이다 (실제 발사 속도보다 훨씬 빠르다) */
  const K = DS.K = {
    HE: { r: 21, sd: 420, ed: 400, big: 3 }, DP: { r: 38, pk: 0.55, sd: 40, ed: 70, big: 2, dp: true }, TK: { r: 16, sd: 260, ed: 320, big: 1 },
    G5: { r: 13, sd: 220, ed: 260, big: 2 }, HS: { r: 16, sd: 2600, ed: 2600, big: 3 }, HR: { r: 30, sd: 2200, ed: 2200, big: 4 }, ARROW: { r: 2.6, sd: 0, ed: 9, big: 0, src: 'a' }, MSL: { r: 32, sd: 2400, ed: 2400, big: 4 }, RK: { r: 20, sd: 110, ed: 130, big: 1, sn: 'boom_r' }, ATGM: { r: 24, sd: 900, ed: 900, big: 2 },
    R130: { r: 21, sd: 60, ed: 90, big: 1, sn: 'boom_r' }, R239: { r: 34, sd: 1100, ed: 1200, big: 3 }, MT: { r: 14, sd: 120, ed: 200, big: 1 },
    STONE: { r: 4.5, sd: 90, ed: 0, big: 0, src: 'e' }, HONGI: { r: 7, sd: 110, ed: 70, big: 1, src: 'e' }, POWDER: { r: 15, sd: 60, ed: 0, big: 3, src: 'x' }, SHIPGUN: { r: 3.4, sd: 0, ed: 24, big: 0, src: 'a' },
    K9_CD: 16, K9_MAG: 48, K9_RELOAD: 200, K2_CD: 13, K2_RANGE: 280, K2_SP: 0.95, K2_TURN0: 0.008, K2_TURN_UP: 0.0035, K2_TURN: 0.055, K2_STAM: 8, MG_RANGE: 120,
    DDG_CD: 22, DDG_MSL: 32, DDG_MSL_LAND: 32, DDG_SALVO: 4, DDG_TURN: 0.03, FFG_CD: 14, FFG_SP: 1.05, FFG_HS: 8, FFG_HS_CD: 50, FFG_HR: 8, FFG_HR_LAND: 16, BOAT_HP: 46, BOAT_SP: 0.42, DDG_SP: 0.8, PHX_RANGE: 100,
    CM_MAG: 40, CM_CD: 3, CM_RELOAD: 160, CM_G: 12, CM_GCD: 26, CM_GRELOAD: 300, CM_MIN: 50, CM_SPREAD: 34, CM_SP: 0.8, BG_CD: 6, BG_BURST: 8, BG_REST: 36, BG_MIN: 16, BG_SP: 0.62,
    CH_SP: 1.25, CH_RANGE: 250, CH_FAN: 200, CH_MAG: 600, CH_RELOAD: 150, CH_SLEW: 0.16,
    SIEGE: 0.008, LAH_SP: 1.5, LAH_ACC: 0.06, LAH_YAW: 0.09, LAH_YAW_MAX: 0.07, LAH_RK: 14, LAH_RK_RELOAD: 60, LAH_ATGM: 4, LAH_ATGM_RELOAD: 240, ROUT: 0.06, ROUT_HQ: 0.15
  };

  /* ───────── 흐름장: 목표에서 거꾸로 퍼지는 최단 거리 ───────── */
  let HK = null, HV = null;
  function flow(L, goals, side, uniform, maxD) {
    const gw = L.gw, gh = L.gh, N = gw * gh, dist = new Float32Array(N).fill(1e9), dir = new Uint8Array(N).fill(255), src = uniform ? new Int32Array(N).fill(-1) : null, cost = new Float32Array(N);
    if (!HK || HK.length < N * 8 + 64) { HK = new Float32Array(N * 8 + 64); HV = new Int32Array(N * 8 + 64); }
    for (let c = 0; c < N; c++) {
      if (uniform) { cost[c] = 1; continue; }
      const sp = TSPD[L.ter[c]]; let v = sp > 0 ? 1 / sp : 1e9; const s = L.sid[c];
      if (s) { const st = L.structs[s - 1]; if (st.side !== side) v = (sp > 0 ? v : 1) + BRK[st.kind]; else if (!(side === 1 && st.kind === 'gate')) v = 1e9; else v = 1; }
      cost[c] = v;
    }
    let hn = 0;
    const push = (d, c) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (HK[p] <= d) break; HK[i] = HK[p]; HV[i] = HV[p]; i = p; } HK[i] = d; HV[i] = c; };
    for (const c of goals) { if (c >= 0 && c < N && dist[c] > 0) { dist[c] = 0; if (src) src[c] = c; push(0, c); } }
    while (hn > 0) {
      const d = HK[0], c = HV[0]; hn--;
      if (hn > 0) { const ld = HK[hn], lc = HV[hn]; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= hn) break; if (k + 1 < hn && HK[k + 1] < HK[k]) k++; if (HK[k] >= ld) break; HK[i] = HK[k]; HV[i] = HV[k]; i = k; } HK[i] = ld; HV[i] = lc; }
      if (d > dist[c]) continue; if (maxD && d > maxD) continue;
      const cx = c % gw, cy = (c / gw) | 0, cc = cost[c] >= 1e8 && d > 0 ? 1e9 : cost[c];
      if (cc >= 1e8) continue;
      for (let k = 0; k < 8; k++) {
        const nx = cx + DXI[k], ny = cy + DYI[k]; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const n = ny * gw + nx, nd = d + (d === 0 && !uniform ? Math.min(cc, 1) : cc) * (k & 1 ? 1.4142 : 1);
        if (nd < dist[n] && (cost[n] < 1e8)) { dist[n] = nd; dir[n] = (k + 4) & 7; if (src) src[n] = src[c]; push(nd, n); }
      }
    }
    return { dist: dist, dir: dir, src: src };
  }

  /* 받침에 맞춰 조사를 붙인다 */
  const josa = DS.josa = function (w, a, b) { const c = w.charCodeAt(w.length - 1); return w + ((c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? a : b); };

  function Game(o) {
    o = o || {};
    const si = this.stage = o.stage | 0, L = this.L = DS.buildLevel(si, o.seed || 1, o.scale == null ? 100 : o.scale), S = this.S = L.S;
    this.wi = o.weapon | 0; this.W = DS.WEAPONS[this.wi]; this.seed = o.seed || 1; this.scale = o.scale == null ? 100 : o.scale;
    this.r = RNG((this.seed * 2654435761 + si * 977 + 3) >>> 0); this.sfx = o.sfx || function () { }; this.god = !!o.god; this.demo = !!o.demo; this.fr = RNG((this.seed * 40503 + 77) >>> 0);      // 그림에만 쓰는 난수 (싸움의 결과와 섞이지 않는다)
    this.t = 0; this.mode = o.demo ? 'play' : 'brief'; this.modeT = 0; this.why = '';
    const N = L.gw * L.gh;
    this.x = new Float32Array(MAXS); this.y = new Float32Array(MAXS); this.sd = new Uint8Array(MAXS); this.ty = new Uint8Array(MAXS); this.st = new Uint8Array(MAXS); this.fl = new Uint8Array(MAXS); this.tg = new Uint8Array(MAXS); this.ps = new Int16Array(MAXS);
    this.n = 0; this.hE = new Int32Array(N).fill(-1); this.hA = new Int32Array(N).fill(-1); this.nx = new Int32Array(MAXS); this.cE = new Uint16Array(N); this.cA = new Uint16Array(N);
    this.fx = []; this.pr = []; this.dq = []; this.logs = []; this.msg = null; this.shake = 0; this.stop = 0; this.bodies = 0;
    this.ents = L.ents.map(e => Object.assign({ a: 0, cd: 60 + ((this.r() * 200) | 0), tgt: -1, t: 0, vx: 0, vy: 0 }, e, { hp0: e.hp }));
    this.F = [null, null, null, null]; this.wd = null; this.dirty = false; this.lastFlow = -999;
    this.kills = 0; this.aKills = 0; this.fled = 0; this.ff = 0; this.aLost = 0; this.eField = 0; this.aAlive = 0; this.rout = false; this.hqDown = false; this.aFire = 1; this.ev = {};
    this.eTotal = Math.max(S.sea ? 20 : 200, Math.round(S.enemy * this.scale / 100)); this.eRes = this.eTotal; this.cap = S.cap;
    L.structs.forEach(s => { s.acc = 0; s.dead = false; s.hit = 0; });
    // 자리 잡은 병사(성벽 위 수비, 진 안의 군사, 토산의 조총수)
    for (const p of L.posts) { const side = p.side == null ? 1 : p.side; if (side === 0) { if (this.eRes <= 0) continue; this.eRes--; } else if (!S.sea && this.aAlive >= S.ally) continue; this.add(p.x, p.y, side, p.ty, 2, 0, p.tag || 0, p.sid); }
    if (S.sea) this.aAlive = this.ents.filter(e => e.side === 1).length; this.aTotal = this.aAlive;
    this.keepS = L.keep >= 0 ? L.structs[L.keep] : null; this.keepE = this.ents.filter(e => e.keep)[0] || null;
    this.fl0 = 0; this.nBoat = 0; this.landed = 0;
    if (L.strait) { this.fl0 = 3; const gs = []; for (const p of L.strait.piers) for (let j = -2; j <= 2; j++) for (let i = 0; i <= 2; i++) gs.push(this.cell(p[0] + 8 + i * CS, p[1] + j * CS)); this.F3goal = gs; }      // 통진 쪽 병사는 나루로 모인다
    if (S.sea) this.deploySea(); else { this.reflow(); this.deploy(); }
    this.initPlayer();
    this.cam = { x: 0, y: 0 }; this.camSnap();
    this.say(S.name + ' · ' + S.year + ' · ' + S.battle, true);
  }
  const G = Game.prototype;

  G.say = function (txt, quiet) { this.msg = { txt: txt, t: 260 }; if (!quiet) this.logs.push(txt); };
  G.cell = function (x, y) { return ((y / CS) | 0) * this.L.gw + ((x / CS) | 0); };
  G.add = function (x, y, side, ty, st, fl, tag, ps) {
    if (this.n >= MAXS) return -1; x = Math.fround(x); y = Math.fround(y); const i = this.n++, c = this.cell(x, y);
    this.x[i] = x; this.y[i] = y; this.sd[i] = side; this.ty[i] = ty; this.st[i] = st; this.fl[i] = fl; this.tg[i] = tag || 0; this.ps[i] = ps == null ? -1 : ps;
    if (side === 0) { this.cE[c]++; this.eField++; } else { this.cA[c]++; this.aAlive++; }
    return i;
  };
  G.pickTy = function () { const m = this.S.mix, v = this.r(); return v < m[0] ? 0 : v < m[0] + m[1] ? 1 : 2; };
  G.free = function (c) { const L = this.L; return TSPD[L.ter[c]] > 0 && !L.sid[c] && L.ter[c] !== T.DITCH && L.ter[c] !== T.IN; };
  /* 처음부터 성을 에워싸고 있는 적 */
  G.deploy = function () {
    const L = this.L, r = this.r, want = Math.min(this.eRes, Math.round(this.cap * 0.72)), tw = L.blobs.reduce((s, b) => s + b.w, 0);
    for (const b of L.blobs) { let n = Math.round(want * b.w / tw), tries = n * 5; while (n > 0 && tries-- > 0 && this.eRes > 0) { const a = r() * 6.2832, q = Math.sqrt(r()), x = b.x + Math.cos(a) * b.rx * q, y = b.y + Math.sin(a) * b.ry * q; if (x < 2 || y < 2 || x >= L.ww - 2 || y >= L.wh - 2) continue; const c = this.cell(x, y); if (!this.free(c) || this.cE[c] >= CAP - 1) continue; this.add(x, y, 0, this.pickTy(), 1, this.fl0, 0, -1); this.eRes--; n--; } }
  };
  G.spawnTick = function () {
    if (this.eRes <= 0 || this.rout) return; const L = this.L, r = this.r, sp = L.spawn.filter(s => !s.late || this.t > s.late), tw = sp.reduce((s, b) => s + b.w, 0);
    let k = Math.min(this.eRes, 50, this.cap - this.eField);
    while (k-- > 0) { let v = r() * tw, z = sp[0]; for (const s of sp) { v -= s.w; if (v <= 0) { z = s; break; } } const x = z.x0 + r() * (z.x1 - z.x0), y = z.y0 + r() * (z.y1 - z.y0), c = this.cell(x, y); if (!this.free(c) || this.cE[c] >= CAP) continue; this.add(x, y, 0, this.pickTy(), 1, this.fl0, 0, -1); this.eRes--; }
  };

  /* 흐름장 다시 계산: 성벽이 무너지면 길이 바뀐다 */
  G.reflow = function () {
    const L = this.L, g0 = [];
    if (this.keepS && !this.keepS.dead) this.keepS.cells.forEach(c => g0.push(c));
    this.F[0] = flow(L, g0, 0);
    const ws = []; L.structs.forEach(s => { if (!s.dead && s.side === 1 && (s.kind === 'wall' || s.kind === 'gate')) s.cells.forEach(c => ws.push(c)); });
    this.wd = flow(L, ws, 0, true, 22);
    if (this.F1goal) this.F[1] = flow(L, this.F1goal, 1);
    if (this.F3goal) this.F[3] = flow(L, this.F3goal, 0);
    if (this.rout && !this.F[2]) this.F[2] = flow(L, this.edgeCells(), 0);
    this.dirty = false; this.lastFlow = this.t;
  };
  G.edgeCells = function (fn) { const L = this.L, o = []; for (let i = 0; i < L.gw; i++) { o.push(i, (L.gh - 1) * L.gw + i); } for (let j = 0; j < L.gh; j++) { o.push(j * L.gw, j * L.gw + L.gw - 1); } return o.filter(c => TSPD[L.ter[c]] > 0 && (!fn || fn((c % L.gw) * CS, ((c / L.gw) | 0) * CS))); };

  /* ───────── 쓰러뜨리기 ───────── */
  G.kill = function (i, how, bx, by, pow) {      // how: 0 내 포화 · 1 아군 손 · 2 적 손 · 3 깔림/압사 · 4 달아남
    if (!this.st[i]) return; const side = this.sd[i], c = this.cell(this.x[i], this.y[i]); this.st[i] = 0;
    if (side === 0) { if (this.cE[c]) this.cE[c]--; this.eField--; if (how === 4) { this.fled++; return; } if (how === 0 || how === 3) this.kills++; else this.aKills++; }
    else { if (this.cA[c]) this.cA[c]--; this.aAlive--; if (how === 4) return; this.aLost++; if (how === 0 || (how === 3 && pow === -1)) this.ff++; }
    if (how === 0 && bx != null && this.bodies < 700 && this.r() < 0.5) {
      const dx = this.x[i] - bx, dy = this.y[i] - by, d = Math.hypot(dx, dy) || 1, p = (pow || 1) * (0.6 + this.r());
      this.fx.push({ k: 'body', x: this.x[i], y: this.y[i], z: 0.5, vx: dx / d * p * (0.6 + this.r()), vy: dy / d * p * (0.6 + this.r()), vz: (1.3 + this.r() * 2.6) * Math.min(1.6, pow || 1), t: 0, T: 200, a: this.r() * 6.28, va: (this.r() - 0.5) * 0.9, side: side }); this.bodies++;
    } else if (this.dq.length < 6000) this.dq.push([side, this.x[i], this.y[i]]);
    if (this.fx.length < 1500 && this.onScreen(this.x[i], this.y[i], 6) && this.fr() < 0.45) this.bleed(this.x[i], this.y[i], how === 3 ? 3 : 2, how === 0 ? Math.min(1.5, pow || 1) : 0.7);
  };
  /* 피: 빨간 색연필. 튀어 오른 방울은 떨어진 자리에 자국으로 남는다 */
  G.bleed = function (x, y, n, pow) { const f = this.fx, q = this.fr; for (let i = 0; i < n && f.length < 2300; i++) { const a = q() * 6.2832, p = (0.2 + q() * 0.8) * (pow || 1); f.push({ k: 'blood', x: x, y: y, z: 0.6 + q() * 1.2, vx: Math.cos(a) * p, vy: Math.sin(a) * p * 0.7, vz: (0.7 + q() * 1.6) * (pow || 1), t: 0, T: 90, a: a, va: 0, s: 0.5 + q() * 0.9 }); } };
  /* 폭발: 반지름 안의 병사·구조물·큰 개체가 모두 휩쓸린다 (아군도 가리지 않는다) */
  G.blast = function (x, y, o) {
    const L = this.L, gw = L.gw, gh = L.gh, r = o.r, r2 = r * r, src = o.src || 'p', how = src === 'p' ? 0 : src === 'e' ? 2 : src === 'x' ? 3 : 1, pk = o.pk || 1;
    const x0 = Math.max(0, ((x - r) / CS) | 0), x1 = Math.min(gw - 1, ((x + r) / CS) | 0), y0 = Math.max(0, ((y - r) / CS) | 0), y1 = Math.min(gh - 1, ((y + r) / CS) | 0);
    let nk = 0;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const c = j * gw + i; for (const h of [this.hE, this.hA]) { let s = h[c]; while (s >= 0) { const nx = this.nx[s]; if (this.st[s]) { const dx = this.x[s] - x, dy = this.y[s] - y; if (dx * dx + dy * dy < r2 && (pk >= 1 || this.r() < pk) && !(src === 'e' && this.sd[s] === 0)) { this.kill(s, how, x, y, 0.5 + o.big * 0.35); nk++; } } s = nx; } } }
    if (o.sd) for (const s of L.structs) { if (s.dead || (src === 'e' && s.side === 0)) continue; const d = Math.hypot(s.x - x, s.y - y) - (s.len || 8) / 2; if (d < r) s.acc += o.sd * (d < r * 0.4 ? 1 : 1 - 0.7 * (d - r * 0.4) / (r * 0.6)); }
    if (o.ed) for (const e of this.ents) { if (e.dead || (src === 'a' && e.side === 1) || (src === 'e' && e.side === 0)) continue; const d = Math.hypot(e.x - x, e.y - y) - e.r; if (d < r) { e.hp -= o.ed * (d < r * 0.4 ? 1 : 1 - 0.6 * (d - r * 0.4) / (r * 0.6)); e.by = src; } }
    const wet = L.ter[this.cell(Math.max(0, Math.min(L.ww - 1, x)), Math.max(0, Math.min(L.wh - 1, y)))];
    this.boomFx(x, y, r, o.big, wet === T.DEEP || wet === T.SHAL, o.dp, o.sn);
    return nk;
  };
  G.boomFx = function (x, y, r, big, wet, dp, sn) {
    const f = this.fx, rr = this.r;
    if (f.length < 2400) {
      f.push({ k: 'ring', x: x, y: y, r: r * 0.3, R: r * (1.25 + big * 0.12), t: 0, T: 16 + big * 4 }); if (big > 1) f.push({ k: 'ring', x: x, y: y, r: r * 0.2, R: r * (1.9 + big * 0.2), t: -5, T: 26 + big * 5 });
      f.push({ k: 'flash', x: x, y: y, r: r * (0.75 + big * 0.1), t: 0, T: 7 + big * 2, s: (rr() * 1000) | 0 });
      const nd = wet ? 0 : 3 + big * 3; for (let i = 0; i < nd; i++) { const a = rr() * 6.28, q = rr() * r * 0.7; f.push({ k: 'dust', x: x + Math.cos(a) * q, y: y + Math.sin(a) * q * 0.7, z: 0, vx: Math.cos(a) * 0.25, vy: -0.12 - rr() * 0.3, t: -((rr() * 6) | 0), T: 46 + ((rr() * 40) | 0), s: (0.5 + rr() * 0.8) * (0.6 + r / 20) }); }
      const nb = 2 + big * 3; for (let i = 0; i < nb; i++) { const a = rr() * 6.28, p = 0.6 + rr() * (1.2 + big * 0.5); f.push({ k: wet ? 'drop' : 'deb', x: x, y: y, z: 1, vx: Math.cos(a) * p, vy: Math.sin(a) * p * 0.8, vz: 1.5 + rr() * (2 + big), t: 0, T: 120, a: rr() * 6.28, va: (rr() - 0.5) * 0.6, s: 0.5 + rr() * 0.8 }); }
      if (wet) f.push({ k: 'splash', x: x, y: y, t: 0, T: 30 + big * 6, s: 0.6 + r / 16 });
      if (dp) for (let i = 0; i < 16; i++) { const a = rr() * 6.28, q = Math.sqrt(rr()) * r; f.push({ k: 'flash', x: x + Math.cos(a) * q, y: y + Math.sin(a) * q, r: 3.4, t: -((rr() * 12) | 0), T: 6, s: (rr() * 1000) | 0 }); }
      if (big >= 2 && (!this.lastTxt || this.t - this.lastTxt > 34)) { this.lastTxt = this.t; f.push({ k: 'txt', x: x + (rr() - 0.5) * 8, y: y - r * 0.6, t: 0, T: 44, txt: wet ? '첨벙' : big >= 4 ? '콰과광' : big >= 3 ? '콰쾅' : '쾅', s: 0.8 + big * 0.22, a: (rr() - 0.5) * 0.3 }); }
    }
    if (!wet && this.dq.length < 6000) this.dq.push([2, x, y, r * (dp ? 0.35 : 0.62)]);
    const vis = this.onScreen(x, y, 60);
    if (vis) { this.shake = Math.max(this.shake, 1.2 + big * 1.5); if (big >= 3) this.stop = Math.max(this.stop, big); }
    if (vis || big >= 3) this.sfx(wet ? 'splash' : sn || (big >= 4 ? 'bigboom' : big >= 2 ? 'boom' : 'boom_s'));
  };
  G.onScreen = function (x, y, m) { return x > this.cam.x - m && x < this.cam.x + VW + m && y > this.cam.y - m && y < this.cam.y + VH + m; };

  /* 직사: 선을 따라가며 맞힌다. 서 있는 구조물과 바위에 막힌다 */
  G.ray = function (x, y, ang, range, wid, pen, o) {
    const L = this.L, ca = Math.cos(ang), sa = Math.sin(ang), w2 = wid * wid; let d = 0, hit = false, lastC = -1;
    while (d < range) {
      d += 2; const px = x + ca * d, py = y + sa * d; if (px < 0 || py < 0 || px >= L.ww || py >= L.wh) break;
      const c = this.cell(px, py), s = L.sid[c];
      if (s) { const st = L.structs[s - 1]; if (!st.dead) { st.acc += o.sd || 0; hit = true; break; } }
      if (L.ter[c] === T.ROCK) { hit = true; break; }
      if (c !== lastC || wid > 2) { lastC = c; for (const h of [this.hE, this.hA]) { let q = h[c]; while (q >= 0) { const nx = this.nx[q]; if (this.st[q]) { const dx = this.x[q] - px, dy = this.y[q] - py; if (dx * dx + dy * dy < w2 + 2) { this.kill(q, 0, px - ca * 3, py - sa * 3, o.pow || 0.5); if (--pen <= 0) break; } } q = nx; } if (pen <= 0) break; } }
      if (pen <= 0) { hit = true; break; }
      if (o.ed) { let got = false; for (const e of this.ents) { if (e.dead || (e.side === 1 && !o.ff)) continue; const dx = e.x - px, dy = e.y - py, rr = e.r + wid; if (dx * dx + dy * dy < rr * rr) { e.hp -= o.ed; e.by = 'p'; got = true; break; } } if (got) { hit = true; if (!o.thru) break; } }
    }
    return { x: x + ca * d, y: y + sa * d, hit: hit, d: d };
  };

  /* ───────── 구조물 ───────── */
  G.structTick = function () {
    for (const s of this.L.structs) { if (s.dead) continue; if (s.hit > 0) s.hit--; if (s.acc > 0) { s.hp -= s.acc; if (s.acc > 3) s.hit = 8; s.acc = 0; if (s.hp <= 0) this.collapse(s); } }
  };
  G.collapse = function (s) {
    const L = this.L, rr = this.r; s.dead = true; s.hp = 0; s.fallT = this.t;
    for (const c of s.cells) { L.sid[c] = 0; if (L.ter[c] !== T.DEEP) L.ter[c] = T.RUB; }
    this.dirty = true;
    const big = s.tall ? 3 : s.kind === 'pal' ? 1 : 2, n = s.kind === 'pal' ? 4 : 9 + big * 3;
    for (let i = 0; i < n && this.fx.length < 2400; i++) { const a = rr() * 6.28, p = 0.4 + rr() * 1.6; this.fx.push({ k: s.kind === 'pal' ? 'stick' : 'deb', x: s.x + (rr() - 0.5) * (s.len || 8), y: s.y + (rr() - 0.5) * 6, z: 2 + rr() * 6, vx: Math.cos(a) * p, vy: Math.sin(a) * p * 0.7, vz: 1 + rr() * 3, t: 0, T: 140, a: rr() * 6.28, va: (rr() - 0.5) * 0.7, s: 0.7 + rr() * 1.2 }); }
    for (let i = 0; i < 4 + big * 2 && this.fx.length < 2400; i++) this.fx.push({ k: 'dust', x: s.x + (rr() - 0.5) * (s.len || 10), y: s.y + (rr() - 0.5) * 6, z: 0, vx: (rr() - 0.5) * 0.4, vy: -0.15 - rr() * 0.3, t: -((rr() * 8) | 0), T: 60 + ((rr() * 50) | 0), s: 1 + rr() * 1.4 });
    if (s.kind !== 'pal' && this.fx.length < 2400) this.fx.push({ k: 'txt', x: s.x, y: s.y - 12, t: 0, T: 54, txt: s.tall ? '와르르' : '우르르', s: s.tall ? 1.5 : 1.1, a: (rr() - 0.5) * 0.3 });
    if (this.onScreen(s.x, s.y, 40)) { this.shake = Math.max(this.shake, s.kind === 'pal' ? 1.5 : 4 + big); if (s.tall) this.stop = Math.max(this.stop, 4); this.sfx(s.kind === 'pal' ? 'boom_s' : 'bigboom'); }
    // 그 위에 섰던 병사
    for (let i = 0; i < this.n; i++) if (this.st[i] && this.ps[i] === s.id) { if (rr() < 0.6) this.kill(i, s.side === 1 ? 2 : 0, s.x, s.y, 1); else this.ps[i] = -1; }
    if (s.keep) { this.lose(josa(this.S.keepName, '이', '가') + ' 무너졌다'); }
    else if (s.hq) { this.hqDown = true; this.say(josa(s.name, '이', '가') + ' 무너졌다. 적이 흔들린다.'); }
    else if (s.kind === 'gate') this.say(josa(s.name, '이', '가') + ' 뚫렸다.');
    else if (s.name && s.kind === 'bld') this.say(s.side === 1 ? josa(s.name, '이', '가') + ' 무너졌다.' : josa(s.name, '을', '를') + ' 무너뜨렸다.');
    else if (s.side === 1 && s.kind === 'wall' && !this.ev.breach) { this.ev.breach = 1; this.say('성벽이 무너졌다. 적이 밀려든다.'); }
  };
  G.lose = function (why) { if (this.mode !== 'play') return; this.mode = 'lose'; this.modeT = 0; this.why = why; this.say(why + '. ' + (this.S.lost || (this.S.sea ? this.S.fleet + ' 궤멸.' : this.S.name.split(' ')[0] + ' 함락.'))); this.sfx('bigboom'); };
  G.win = function () { if (this.mode !== 'play') return; this.mode = 'win'; this.modeT = 0; this.say(josa(this.S.sea ? this.S.fleet : this.S.name.split(' ')[0], '을', '를') + ' 지켰다.'); this.sfx('clear'); };

  /* ───────── 한 틱: 병사 ───────── */
  G.rebuild = function () {      // 쓰러진 자리를 메우고 칸마다 줄을 다시 세운다
    const x = this.x, y = this.y, st = this.st, hE = this.hE, hA = this.hA, nx = this.nx, gw = this.L.gw; hE.fill(-1); hA.fill(-1);
    let n = this.n;
    for (let i = 0; i < n; i++) {
      while (!st[i] && i < n) { n--; if (i < n) { x[i] = x[n]; y[i] = y[n]; this.sd[i] = this.sd[n]; this.ty[i] = this.ty[n]; st[i] = st[n]; this.fl[i] = this.fl[n]; this.tg[i] = this.tg[n]; this.ps[i] = this.ps[n]; } }
      if (i >= n) break;
      const c = ((y[i] / CS) | 0) * gw + ((x[i] / CS) | 0);
      if (this.sd[i] === 0) { nx[i] = hE[c]; hE[c] = i; } else { nx[i] = hA[c]; hA[c] = i; }
    }
    this.n = n;
  };
  G.first = function (h, c) { let s = h[c]; while (s >= 0 && !this.st[s]) s = this.nx[s]; return s; };
  G.soldiers = function () {
    const L = this.L, gw = L.gw, gh = L.gh, ter = L.ter, sid = L.sid, structs = L.structs, x = this.x, y = this.y, st = this.st, sd = this.sd, ty = this.ty, fl = this.fl, cE = this.cE, cA = this.cA, r = this.r, par = this.t & 1, ph = (this.t >> 1) & 7;
    const P = this.P, px = P.x, py = P.y, ground = !P.off && !P.air, wd = this.wd, n = this.n, ww = L.ww - 1, wh = L.wh - 1, cavR = this.stage === 0, strait = !!L.strait;
    let pAtk = 0; const SG = K.SIEGE * (this.S.siege || 1) * Math.pow(Math.max(0.12, (this.eField + this.eRes) / this.eTotal), 1.5);      // 적이 줄수록 성을 치는 기세가 꺾인다
    for (let i = par; i < n; i += 2) {
      const s = st[i]; if (!s) continue;
      const side = sd[i], t = ty[i], X = x[i], Y = y[i], c = ((Y / CS) | 0) * gw + ((X / CS) | 0);
      if (s === 2) {                               // 자리를 지키는 병사: 사거리 안의 적을 쏜다
        if (((i >> 1) & 7) !== ph || t !== 1) continue;
        if (side === 1) {
          const tag = this.tg[i]; if (tag >= 2 && !(this.camp && this.camp[tag - 2].fire)) continue;
          if (r() > 0.02 * this.aFire * (tag >= 2 ? 0.5 : 1)) continue;
          const a = r() * 6.2832, q = 8 + r() * 40, tc = this.cell(Math.max(0, Math.min(ww, X + Math.cos(a) * q)), Math.max(0, Math.min(wh, Y + Math.sin(a) * q)));
          if (cE[tc]) { const j = this.first(this.hE, tc); if (j >= 0) { if (r() < 0.22) this.kill(j, 1); if (this.fx.length < 1800 && r() < 0.3) this.fx.push({ k: 'arrow', x: X, y: Y, x2: x[j], y2: y[j], t: 0, T: 7 }); } }
        } else {
          if (r() > 0.006) continue; const sc = wd.src[c]; if (sc < 0) continue; const tc = sc + ((r() * 3) | 0) - 1 + (((r() * 3) | 0) - 1) * gw; if (tc < 0 || tc >= gw * gh) continue;
          if (cA[tc]) { const j = this.first(this.hA, tc); if (j >= 0 && r() < 0.5) this.kill(j, 2); if (j >= 0 && this.fx.length < 1800) this.fx.push({ k: 'arrow', x: X, y: Y, x2: x[j], y2: y[j], t: 0, T: 6 }); }
        }
        continue;
      }
      const F = this.F[fl[i]]; if (!F) continue;
      const T_ = TY[t], rng = T_.rng || (cavR && t === 2 ? 30 : 0);
      if (side === 0) {
        if (ground) { const dx = px - X, dy = py - Y, d2 = dx * dx + dy * dy; if (d2 < 1600 && fl[i] !== 2) { if (d2 < P.rad * P.rad + 30) { pAtk++; continue; } if ((i & 3) === 0 || d2 < 400) { const d = Math.sqrt(d2), sp = T_.sp * 2 * TSPD[ter[c]], nx_ = Math.fround(X + dx / d * sp), ny_ = Math.fround(Y + dy / d * sp), nc = ((ny_ / CS) | 0) * gw + ((nx_ / CS) | 0); if (nc === c) { x[i] = nx_; y[i] = ny_; continue; } if (!sid[nc] && TSPD[ter[nc]] > 0 && cE[nc] < CAP + 2) { cE[c]--; cE[nc]++; x[i] = nx_; y[i] = ny_; continue; } } } }
        const ws = rng && fl[i] === 0 && cE[c] <= 3 && wd.dist[c] * CS <= rng ? wd.src[c] : -1;
        if (ws >= gw && ws < gw * gh - gw && (cA[ws] || cA[ws - 1] || cA[ws + 1] || cA[ws - gw] || cA[ws + gw])) {      // 사거리 안의 성벽에 수비가 서 있으면 멈춰서 쏜다. 비어 있으면 그대로 밀고 든다
          if (r() < 0.0005) { const sc = ws, tc = sc + ((r() * 3) | 0) - 1 + (((r() * 3) | 0) - 1) * gw; if (tc >= 0 && tc < gw * gh && cA[tc]) { const j = this.first(this.hA, tc); if (j >= 0) { if (r() < 0.4) this.kill(j, 2); if (this.fx.length < 1800) this.fx.push({ k: 'arrow', x: X, y: Y, x2: x[j], y2: y[j], t: 0, T: 8 }); } } }
          continue;
        }
      }
      let d = F.dir[c];
      if (d === 255) { if (strait && fl[i] === 3) continue; if (fl[i] === 2 || side === 0 || this.aFlee || (strait && side === 1 && fl[i] === 1)) { this.kill(i, 4); } continue; }
      if (fl[i] === 2 || (side === 1 && this.aFlee)) { if (X < 3 || Y < 3 || X > ww - 3 || Y > wh - 3) { this.kill(i, 4); continue; } }
      const sp = T_.sp * 2 * TSPD[ter[c]] * (fl[i] === 2 ? 1.5 : 1);
      let nx_ = X + DXF[d] * sp + (r() - 0.5) * 0.16, ny_ = Y + DYF[d] * sp + (r() - 0.5) * 0.16;
      if (nx_ < 0.5) nx_ = 0.5; else if (nx_ > ww) nx_ = ww; if (ny_ < 0.5) ny_ = 0.5; else if (ny_ > wh) ny_ = wh; nx_ = Math.fround(nx_); ny_ = Math.fround(ny_);
      let nc = ((ny_ / CS) | 0) * gw + ((nx_ / CS) | 0);
      if (nc !== c) {
        const q = sid[nc];
        if (q) { const S_ = structs[q - 1]; if (S_.side !== side) { S_.acc += SG * T_.mel; continue; } if (!(side === 1 && S_.kind === 'gate')) { if (side === 1 && this.aFlee && r() < 0.006) this.kill(i, 3); continue; } }
        const opp = side === 0 ? cA[nc] : cE[nc];
        if (opp > 0) { const j = this.first(side === 0 ? this.hA : this.hE, nc); if (j >= 0) { const v = r(); if (side === 0) { if (v < 0.07 * T_.mel) this.kill(j, 2); else if (v > 0.985) this.kill(i, 1); } else { if (v < 0.04) this.kill(j, 1); else if (v > 0.9) this.kill(i, 2); } continue; } }
        const own = side === 0 ? cE : cA;
        if (own[nc] >= CAP || TSPD[ter[nc]] <= 0) {
          const d2 = (d + (r() < 0.5 ? 1 : 7)) & 7; nx_ = Math.fround(X + DXF[d2] * sp); ny_ = Math.fround(Y + DYF[d2] * sp); if (nx_ < 0.5 || ny_ < 0.5 || nx_ > ww || ny_ > wh) continue;
          nc = ((ny_ / CS) | 0) * gw + ((nx_ / CS) | 0);
          if (nc !== c && (own[nc] >= CAP || sid[nc] || TSPD[ter[nc]] <= 0 || (side === 0 ? cA[nc] : cE[nc]) > 0)) { if (side === 1 && this.aFlee && r() < 0.003) this.kill(i, 3); continue; }
        }
        if (nc !== c) { own[c]--; own[nc]++; }
      }
      x[i] = nx_; y[i] = ny_;
    }
    if (pAtk && !this.god && !P.stun) P.dmg += Math.min(pAtk, 60) * 0.0024; else if (P.dmg > 0 && !P.stun) P.dmg = Math.max(0, P.dmg - 0.012);
  };

  /* ───────── 큰 개체: 투석기 · 귀갑차 ───────── */
  G.entsLand = function () {
    const L = this.L, F = this.F[0], wd = this.wd;
    for (const e of this.ents) {
      if (e.dead) continue; e.t++;
      if (e.hp <= 0) { this.entDie(e); continue; }
      if (e.wet) continue;
      if (e.k === 'hongi') {      // 홍이포: 물 건너 나루와 전선을 쏜다
        if (--e.cd <= 0 && !this.rout && this.mode === 'play') {
          e.cd = 260 + ((this.r() * 200) | 0); const sh = this.ents.filter(o => !o.dead && o.side === 1 && o.wet && !o.gone); let tx, ty;
          if (sh.length && this.r() < 0.2) { const o = sh[(this.r() * sh.length) | 0]; tx = o.x + (this.r() - 0.5) * 26; ty = o.y + (this.r() - 0.5) * 26; }
          else { const p = L.strait.piers[(this.r() * L.strait.piers.length) | 0]; tx = p[2] - 10 - this.r() * 70; ty = p[3] + (this.r() - 0.5) * 70; }
          e.fire = 14; this.pr.push({ k: 'ball', x0: e.x - 6, y0: e.y - 2, x1: tx, y1: ty, t: 0, T: 44 + Math.hypot(tx - e.x, ty - e.y) * 0.08, o: K.HONGI, h: 34 });
          if (this.fx.length < 2000) this.fx.push({ k: 'dust', x: e.x - 8, y: e.y - 3, z: 0, vx: -0.2, vy: -0.2, t: 0, T: 40, s: 0.8 }); if (this.onScreen(e.x, e.y, 20)) this.sfx('boom_s');
        }
        if (e.fire) e.fire--; continue;
      }
      const c = this.cell(e.x, e.y);
      if (e.k === 'cat') { if (wd.dist[c] * CS <= 74) { if (--e.cd <= 0) { e.cd = 170 + ((this.r() * 60) | 0); const sc = wd.src[c]; if (sc >= 0) { e.fire = 14; this.pr.push({ k: 'stone', x0: e.x, y0: e.y, x1: (sc % L.gw) * CS + 2 + (this.r() - 0.5) * 8, y1: ((sc / L.gw) | 0) * CS + 2 + (this.r() - 0.5) * 8, t: 0, T: 52, o: K.STONE, h: 26 }); } } if (e.fire) e.fire--; continue; } }
      const d = F.dir[c]; if (d === 255) continue;
      const sp = e.k === 'gwi' ? 0.12 : 0.1, nx = e.x + DXF[d] * sp * TSPD[L.ter[c]], ny = e.y + DYF[d] * sp * TSPD[L.ter[c]], nc = this.cell(nx, ny), q = L.sid[nc];
      if (q) { const s = L.structs[q - 1]; if (s.side === 1) { s.acc += e.k === 'gwi' && s.kind !== 'bld' ? 0.3 : 0.03; e.work = 1; if (e.k === 'gwi' && e.t % 50 === 0 && this.fx.length < 2000) this.fx.push({ k: 'dust', x: e.x + DXF[d] * 5, y: e.y + DYF[d] * 5, z: 0, vx: 0, vy: -0.2, t: 0, T: 40, s: 0.7 }); } continue; }
      e.work = 0; e.x = nx; e.y = ny; e.a = Math.atan2(DYF[d], DXF[d]);
    }
  };
  G.entDie = function (e) {
    e.dead = true; const rr = this.r, sea = this.S.sea || !!e.wet;
    for (let i = 0; i < 8 && this.fx.length < 2400; i++) { const a = rr() * 6.28, p = 0.5 + rr() * 1.6; this.fx.push({ k: sea && i > 4 ? 'drop' : 'stick', x: e.x, y: e.y, z: 2, vx: Math.cos(a) * p, vy: Math.sin(a) * p * 0.7, vz: 1.4 + rr() * 2.6, t: 0, T: 120, a: rr() * 6.28, va: (rr() - 0.5) * 0.8, s: 0.8 + rr() }); }
    if (sea) { this.fx.push({ k: 'splash', x: e.x, y: e.y, t: 0, T: 40, s: 0.7 + e.r / 9 }); this.fx.push({ k: 'sink', x: e.x, y: e.y, t: 0, T: 150, art: e.k, a: e.a }); for (let i = 0; i < 4; i++) if (this.bodies < 700) { const a = rr() * 6.28; this.fx.push({ k: 'body', x: e.x, y: e.y, z: 1, vx: Math.cos(a) * (0.5 + rr()), vy: Math.sin(a) * (0.5 + rr()), vz: 1.5 + rr() * 2.5, t: 0, T: 200, a: rr() * 6.28, va: (rr() - 0.5) * 0.9, side: e.side, wet: 1 }); this.bodies++; } }
    else { this.fx.push({ k: 'ring', x: e.x, y: e.y, r: 3, R: 14, t: 0, T: 16 }); if (this.dq.length < 6000) this.dq.push([2, e.x, e.y, 5]); }
    if (this.onScreen(e.x, e.y, 30)) { this.shake = Math.max(this.shake, 2.5); this.sfx(sea ? 'splash' : 'boom'); }
    if (e.wet) {      // 염하의 배: 탄 병사가 함께 가라앉는다
      if (e.side === 0) { this.nBoat--; const n = e.load | 0; this.eField -= n; if (e.by === 'p') this.kills += n; else this.aKills += n; if (n && this.dq.length < 6000) this.dq.push([4, e.x, e.y, 3 + n * 0.07]); if (n && this.onScreen(e.x, e.y, 20) && this.fx.length < 2300) this.bleed(e.x, e.y, 10, 1.4); }
      else if (e.by === 'p') this.ffShip = (this.ffShip || 0) + 1;
    }
    else if (sea) { if (e.side === 0) { this.eField--; if (e.by === 'p') this.kills++; else this.aKills++; } else { this.aAlive--; this.aLost++; if (e.by === 'p') this.ff++; if (e.keep) this.lose(this.S.keepLost || josa(this.S.keepName, '이', '가') + ' 가라앉았다'); } }
    else if (e.side === 0) this.say(josa(NAME[e.k] || '병기', '을', '를') + ' 부쉈다.', true);
  };

  /* ───────── 염하: 물을 건너는 나룻배와 조선 전선 ───────── */
  G.pierCrowd = function (p) { const gw = this.L.gw, c = this.cell(p[0] + 12, p[1]); let v = 0; for (let j = -3; j <= 3; j++) for (let i = -1; i <= 4; i++) v += this.cE[c + j * gw + i]; return v; };
  G.strait = function () {
    const L = this.L, Z = L.strait, r = this.r, E = this.ents, gw = L.gw, play = this.mode === 'play';
    if (play && !this.rout && this.nBoat < Z.boats && this.t % 10 === 0) {      // 통진 나루에 병사가 모이면 배를 띄운다
      const k = (r() * Z.piers.length) | 0, p = Z.piers[k];
      if (this.pierCrowd(p) > 6) { E.push({ k: 'naru', side: 0, wet: true, x: p[0] + 2, y: p[1] + (r() - 0.5) * 44, oy: (r() - 0.5) * 52, a: PI, hp: K.BOAT_HP, hp0: K.BOAT_HP, r: 5, cd: 0, tgt: -1, t: 0, vx: 0, vy: 0, load: 0, bs: 0, pier: k, w8: 0 }); this.nBoat++; }
    }
    for (let q = 0; q < E.length; q++) {
      const e = E[q]; if (e.dead || !e.wet || e.hp <= 0) continue;
      if (e.side === 0) {
        const p = Z.piers[e.pier]; let tx = p[0] - 2, ty = p[1] + e.oy * 0.8;
        if (this.rout) e.bs = 3;
        if (e.bs === 0) {      // 통진 나루에서 병사를 싣는다
          if (Math.abs(e.x - tx) < 3 && Math.abs(e.y - ty) < 4) {
            const c0 = this.cell(p[0] + 10, Math.max(8, Math.min(L.wh - 8, e.y))); let k = 4;
            for (let j = -2; j <= 2 && k > 0 && e.load < Z.load; j++) for (let i = -1; i <= 3 && k > 0 && e.load < Z.load; i++) { const c = c0 + j * gw + i; let s = this.hE[c]; while (s >= 0 && k > 0 && e.load < Z.load) { if (this.st[s] === 1 && this.fl[s] === 3) { this.st[s] = 0; if (this.cE[c]) this.cE[c]--; e.load++; k--; } s = this.nx[s]; } }
            if (e.load >= Z.load || (++e.w8 > 240 && e.load >= 10)) e.bs = 1;
          }
        } else if (e.bs === 1) { tx = p[2] + 3; ty = p[3] + e.oy; if (e.x - tx < 2.5) e.bs = 2; }
        else if (e.bs === 2) {      // 갑곶 나루에 병사를 내린다
          tx = e.x; ty = e.y;
          for (let k = 0; k < 4 && e.load > 0; k++) { const x = p[2] - 2 - r() * 10, y = e.y + (r() - 0.5) * 14, c = this.cell(x, Math.max(4, Math.min(L.wh - 4, y))); if (!this.free(c) || this.cE[c] >= CAP) continue; this.eField--; this.add(x, Math.max(4, Math.min(L.wh - 4, y)), 0, this.pickTy(), 1, 0, 0, -1); e.load--; this.landed++; }
          if (e.load <= 0) e.bs = 3;
        } else if (Math.abs(e.x - tx) < 3 && Math.abs(e.y - ty) < 4) {
          if (this.rout) { e.dead = true; this.nBoat--; this.eField -= e.load; this.fled += e.load; continue; }
          e.bs = 0; e.w8 = 0;
        }
        const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy), sp = d > 1 ? K.BOAT_SP * (e.bs === 3 ? 1.25 : 1) : 0;
        e.vx += (dx / (d || 1) * sp - e.vx) * 0.08; e.vy += (dy / (d || 1) * sp - e.vy) * 0.08; e.x += e.vx; e.y += e.vy;
        if (Math.abs(e.vx) + Math.abs(e.vy) > 0.06) { let da = Math.atan2(e.vy, e.vx) - e.a; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI; e.a += da * 0.12; }
      } else {
        if (e.gone) { e.y += 0.42; e.vy = 0.42; let da = PI / 2 - e.a; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI; e.a += da * 0.04; if (e.y > L.wh - 3) e.dead = true; continue; }
        if (--e.cd <= 0 && play) { e.cd = 260 + ((r() * 320) | 0); let best = null, bd = 96; for (const o of E) { if (o.dead || o.side !== 0 || !o.wet) continue; const dd = Math.hypot(o.x - e.x, o.y - e.y); if (dd < bd) { bd = dd; best = o; } }
          if (best) { e.fire = 10; const miss = r() < 0.75; this.pr.push({ k: 'ball', x0: e.x, y0: e.y, x1: best.x + best.vx * 30 + (miss ? (r() - 0.5) * 28 : 0), y1: best.y + best.vy * 30 + (miss ? (r() - 0.5) * 28 : 0), t: 0, T: 16 + bd * 0.25, o: K.SHIPGUN, h: 8 }); if (this.fx.length < 2000) this.fx.push({ k: 'dust', x: e.x, y: e.y - 2, z: 0, vx: 0, vy: -0.2, t: 0, T: 36, s: 0.6 }); } }
        if (e.fire) e.fire--;
      }
    }
    if (this.t % 30 === 0) { let k = 0; for (let i = 0; i < E.length; i++) if (!E[i].dead) E[k++] = E[i]; E.length = k; }
  };

  /* ───────── 바다: 군선 ───────── */
  const SHIP = { seki: { hp: 90, r: 5, sp: 0.42, brd: 0.11 }, atake: { hp: 320, r: 8, sp: 0.3, brd: 0.3 }, mongchung: { hp: 150, r: 6, sp: 0.44, brd: 0.16 }, nuseon: { hp: 380, r: 8, sp: 0.3, brd: 0.35 } };
  G.addShip = function (x, y, k) { const d = SHIP[k]; this.ents.push({ k: k, side: 0, x: x, y: y, a: PI, hp: d.hp, hp0: d.hp, r: d.r, cd: 0, tgt: -1, t: (this.r() * 100) | 0, vx: 0, vy: 0 }); this.eField++; this.eRes--; };
  G.seaFree = function (x, y) { const L = this.L; return x > 4 && y > 4 && x < L.ww - 4 && y < L.wh - 4 && L.ter[this.cell(x, y)] === T.DEEP; };
  G.deploySea = function () {
    const r = this.r, L = this.L, B = L.blobs, many = !!L.hqAt, tw = B.reduce((s, q) => s + q.w, 0), sk = this.S.ships, at = L.hqAt || [900, 250]; let b = B[0], n = Math.min(this.eRes - 1, Math.round(this.cap * 0.55)), tries = n * 8;
    this.addShip(at[0], at[1], sk[1]); const f = this.ents[this.ents.length - 1]; f.hq = true; f.hp = f.hp0 = 520; f.r = 10; this.hqE = f;
    while (n > 0 && tries-- > 0) { if (many) { let v = r() * tw; b = B[0]; for (const q of B) { v -= q.w; if (v <= 0) { b = q; break; } } } const a = r() * 6.28, q = Math.sqrt(r()), x = b.x + Math.cos(a) * b.rx * q, y = b.y + Math.sin(a) * b.ry * q; if (!this.seaFree(x, y)) continue; this.addShip(x, y, r() < this.S.mix[0] ? sk[0] : sk[1]); n--; }
  };
  G.ships = function () {
    const E = this.ents, r = this.r, n = E.length, P = this.P;
    if (this.eRes > 0 && !this.rout && this.eField < this.cap && this.t % 3 === 0) { const sp = this.L.spawn.filter(s => !s.late || this.t > s.late), tw = sp.reduce((s, b) => s + b.w, 0); let v = r() * tw, z = sp[0]; for (const s of sp) { v -= s.w; if (v <= 0) { z = s; break; } } const x = z.x0 + r() * (z.x1 - z.x0), y = z.y0 + r() * (z.y1 - z.y0); if (this.seaFree(x, y)) this.addShip(x, y, r() < this.S.mix[0] ? this.S.ships[0] : this.S.ships[1]); }
    const al = []; for (let i = 0; i < n; i++) if (!E[i].dead && E[i].side === 1 && !E[i].gone) al.push(i);
    for (let i = 0; i < n; i++) {
      const e = E[i]; if (e.dead) continue; e.t++;
      if (e.hp <= 0) { this.entDie(e); continue; }
      if (e.side === 0) {
        const d = SHIP[e.k]; let tx, ty, tr = 0, tg = null;
        if (this.rout) { tx = this.L.ww + 40; ty = e.y; if (e.x > this.L.ww - 8) { e.dead = true; this.eField--; this.fled++; continue; } }
        else { if (e.tgt < 0 || E[e.tgt].dead || E[e.tgt].gone || e.t % 240 === 0) { let best = -1, bd = 1e9; for (let k = 0; k < 5 && al.length; k++) { const j = al[(r() * al.length) | 0], dd = Math.hypot(E[j].x - e.x, E[j].y - e.y) * (E[j].keep ? 0.7 : 1); if (dd < bd) { bd = dd; best = j; } } e.tgt = best; if (!P.off && P.sea && r() < 0.06) e.tgt = -2; }
          if (e.tgt === -2) { tx = P.x; ty = P.y; tr = 7; } else if (e.tgt >= 0) { tg = E[e.tgt]; tx = tg.x; ty = tg.y; tr = tg.r; } else { tx = e.x; ty = e.y; } }
        const dx = tx - e.x, dy = ty - e.y, dist = Math.hypot(dx, dy) || 1;
        if (!this.rout && dist < e.r + tr + 2) { if (tg) { tg.hp -= d.brd * (this.brdMul || 1); tg.by = 'e'; e.brd = 1; } else if (e.tgt === -2 && !this.god && !P.stun) P.dmg += 0.02; e.vx *= 0.8; e.vy *= 0.8; }
        else { e.brd = 0; const sp = d.sp * (this.rout ? 1.4 : 1); e.vx += (dx / dist * sp - e.vx) * 0.06; e.vy += (dy / dist * sp - e.vy) * 0.06; }
        if ((i + this.t) % 2 === 0) for (let j = 0; j < n; j++) { if (j === i) continue; const o = E[j]; if (o.dead) continue; const ax = e.x - o.x, ay = e.y - o.y; if (ax > 22 || ax < -22 || ay > 22 || ay < -22) continue; const rr = e.r + o.r + 1.5, d2 = ax * ax + ay * ay; if (d2 < rr * rr && d2 > 0.01) { const dd = Math.sqrt(d2), f = (rr - dd) / rr * 0.5; e.vx += ax / dd * f; e.vy += ay / dd * f; } }
        const nx = e.x + e.vx, ny = e.y + e.vy;
        if (this.seaFree(nx, ny) || this.rout) { e.x = nx; e.y = ny; } else if (this.seaFree(nx, e.y)) { e.x = nx; e.vy *= -0.3; } else if (this.seaFree(e.x, ny)) { e.y = ny; e.vx *= -0.3; } else { e.vx *= -0.5; e.vy *= -0.5; }
        if (Math.abs(e.vx) + Math.abs(e.vy) > 0.05) { const ta = Math.atan2(e.vy, e.vx); let da = ta - e.a; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI; e.a += da * 0.1; }
      } else {
        if (e.gone) { e.x -= 0.5; e.a += (PI - e.a) * 0.05; if (e.x < 6) { e.dead = true; this.aAlive--; } continue; }
        e.x += Math.sin(e.t * 0.02 + i) * 0.01;      // 닻을 내린 채 흔들린다
        if (--e.cd <= 0) { e.cd = 520 + ((r() * 600) | 0); let best = null, bd = 64; for (let k = 0; k < 10; k++) { const o = E[(r() * n) | 0]; if (o.dead || o.side !== 0) continue; const dd = Math.hypot(o.x - e.x, o.y - e.y); if (dd < bd) { bd = dd; best = o; } }
          if (best) { e.fire = 10; const miss = r() < 0.8; this.pr.push({ k: 'ball', x0: e.x, y0: e.y, x1: best.x + (miss ? (r() - 0.5) * 30 : 0), y1: best.y + (miss ? (r() - 0.5) * 30 : 0), t: 0, T: 16 + bd * 0.25, o: this.stage === 8 ? K.ARROW : K.SHIPGUN, h: 8 }); if (this.fx.length < 2000) this.fx.push({ k: 'dust', x: e.x, y: e.y - 2, z: 0, vx: 0, vy: -0.2, t: 0, T: 36, s: 0.6 }); } }
        if (e.fire) e.fire--;
      }
    }
    // 배설의 12척
    if (this.stage === 2 && !this.ev.bae && this.aAlive < this.aTotal * 0.6) { this.ev.bae = 1; let k = 0; const c = E.filter(e => !e.dead && e.side === 1 && e.k === 'panok').sort((a, b) => a.x - b.x); for (const e of c) { if (k >= 12) break; e.gone = true; k++; } this.say('경상우수사 배설의 12척이 전장을 벗어난다.'); }
    if (this.t % 30 === 0) { let k = 0; for (let i = 0; i < E.length; i++) if (!E[i].dead || E[i] === this.keepE) E[k++] = E[i]; E.length = k; for (const e of E) e.tgt = e.tgt === -2 ? -2 : -1; }
  };

  /* ───────── 내 전투장비 ───────── */
  G.initPlayer = function () {
    const L = this.L, w = this.W.key, s = L.start[w] || L.start.k2, P = this.P = { w: w, x: s[0], y: s[1], hd: s[2], td: s[2], ax: s[0], ay: s[1], aim: false, cd1: 0, cd2: 0, cd3: 0, am1: 0, am2: 0, am3: 0, rl1: 0, rl2: 0, rl3: 0, dmg: 0, stun: 0, off: false, air: false, sea: false, rs: 1.4, shell: 0, vx: 0, vy: 0, v: 0, rad: 7, mv: 0, fire: 0 };
    if (w === 'k9') { P.aim = true; P.am1 = K.K9_MAG; P.rad = 8; this.aimDefault(); }
    else if (w === 'k2') { P.am3 = K.K2_STAM; P.rad = 7; }
    else if (w === 'chunmoo') { P.aim = true; P.am1 = K.CM_MAG; P.am2 = K.CM_G; P.rad = 8; this.aimDefault(); }
    else if (w === 'bigyeok') { P.aim = true; P.am1 = K.BG_BURST; P.rad = 7; this.aimDefault(); }
    else if (w === 'lah') { P.air = true; P.am2 = K.LAH_RK; P.am3 = K.LAH_ATGM; P.rad = 0; }
    else if (w === 'chunho') { P.am1 = K.CH_MAG; P.rad = 7; P.man = false; P.tq = 0; P.ta = s[2]; P.tz = 0; P.sw = 0; }
    else {      // 함: 대호김종서함과 평택함. 평택함은 흘수가 얕아 얕은 물과 강에도 들어간다
      const ffg = w === 'ffg'; P.tr = 0; P.trS = 0; P.ship = true; P.ffg = ffg; P.hl = ffg ? 15 : 24; P.mt = []; P.gt = null; P.gp = null; P.ht = null;
      if (L.sea || L.strait || (ffg && L.ffgRiver)) { P.sea = true; P.river = !L.sea && !L.strait; P.am3 = ffg ? K.FFG_HR : K.DDG_MSL; P.rad = ffg ? 7 : 9; if (ffg) { P.am2 = K.FFG_HS; this.shipSpot(); } }
      else { P.off = true; P.aim = true; P.am3 = ffg ? K.FFG_HR_LAND : K.DDG_MSL_LAND; this.aimDefault(); }
    }
  };
  G.shipFree = function (x, y) { const L = this.L; if (!(x > 4 && y > 4 && x < L.ww - 4 && y < L.wh - 4)) return false; const t = L.ter[this.cell(x, y)]; return t === T.DEEP || (this.P.ffg && t === T.SHAL); };
  G.hullFree = function (x, y, hd) { const hl = this.P.hl, c = Math.cos(hd), s = Math.sin(hd); return this.shipFree(x, y) && this.shipFree(x + c * hl, y + s * hl) && this.shipFree(x - c * hl * 0.6, y - s * hl * 0.6); };
  /* 평택함이 뜰 자리: 정한 자리에서 가장 가까운 물, 뱃머리는 물길이 가장 길게 트인 쪽 */
  G.shipSpot = function () {
    const P = this.P; let best = null, bd = 1e9;
    for (let rad = 0; rad <= 120 && !best; rad += 4) for (let k = 0; k < (rad ? 24 : 1); k++) { const a = k / 24 * 6.2832, x = P.x + Math.cos(a) * rad, y = P.y + Math.sin(a) * rad; for (let h = 0; h < 16; h++) { const hd = h / 16 * 6.2832; if (!this.hullFree(x, y, hd)) continue; let run = 0; while (run < 200 && this.shipFree(x + Math.cos(hd) * (P.hl + run), y + Math.sin(hd) * (P.hl + run))) run += 4; const sc = -run + Math.abs(Math.atan2(Math.sin(hd - P.hd), Math.cos(hd - P.hd))) * 6; if (sc < bd) { bd = sc; best = [x, y, hd]; } } }
    if (best) { P.x = best[0]; P.y = best[1]; P.hd = P.td = best[2]; } P.ax = P.x; P.ay = P.y;
  };
  /* 함의 자동 표적: 조타 상태에서 함포가 겨눌 적, 유도탄이 떨어질 무리, 해성이 쫓을 큰 표적을 미리 정해 화면에 보인다 */
  G.shipAuto = function () {
    const P = this.P, L = this.L, ffg = P.ffg;
    if (P.gt && (P.gt.dead || P.gt.gone || P.gt.hp <= 0 || Math.hypot(P.gt.x - P.x, P.gt.y - P.y) > 480)) P.gt = null;
    if (P.ht && (P.ht.dead || P.ht.hp <= 0)) P.ht = null;
    if (this.t % 12 === 1 || !P.auto) {
      P.auto = 1;
      if (!P.gt) P.gt = this.bigTarget(P.x, P.y, 440);
      P.gp = null; if (!P.gt && !L.sea) { const dn = this.densest(P.x, P.y, 280, 24); if (dn && dn[2] > 0) P.gp = dn; }
      P.mt = P.am3 > 0 ? this.salvo(ffg ? 1 : Math.min(K.DDG_SALVO, P.am3), (ffg ? K.HR : K.MSL).r) : [];
      if (ffg) P.ht = P.am2 > 0 ? this.hullTarget(P.x, P.y, 720) : null;
    }
  };
  /* 유도탄을 떨어뜨릴 곳: 바다에서는 적선이 빽빽한 무리 여럿(아군 배가 가까운 무리는 뒤로 미룬다), 뭍에서는 적이 가장 빽빽한 칸 */
  G.salvo = function (n, rad) {
    const L = this.L, P = this.P, out = [];
    if (!L.sea) { const dn = this.densest(P.x, P.y, 700, rad + 4); if (dn && dn[2] > 0) out.push([dn[0], dn[1], dn[2], 0]); return out; }
    const foe = [], al = []; for (const e of this.ents) { if (e.dead || e.gone) continue; (e.side === 0 ? foe : al).push(e); }
    const cand = [], kp = this.keepE;
    for (const e of foe) { let c = 0, sx = 0, sy = 0; for (const o of foe) if (Math.abs(o.x - e.x) < rad && Math.abs(o.y - e.y) < rad) { c++; sx += o.x; sy += o.y; } const x = sx / c, y = sy / c; let near = 0; for (const a of al) if (Math.abs(a.x - x) < rad + a.r && Math.abs(a.y - y) < rad + a.r && Math.hypot(a.x - x, a.y - y) < rad + a.r) near++; if (kp && !kp.dead && Math.hypot(kp.x - x, kp.y - y) < rad + kp.r + 6) continue; if (near && c < near * 3) continue; cand.push([x, y, c + (e.hq ? 3 : 0), near]); }
    cand.sort((a, b) => (a[3] ? 1 : 0) - (b[3] ? 1 : 0) || (b[2] - b[3] * 2) - (a[2] - a[3] * 2));
    for (const c of cand) { if (out.length >= n) break; if (c[3] && out.length) break; if (Math.hypot(c[0] - P.x, c[1] - P.y) < rad + 30) continue; let ok = true; for (const o of out) if (Math.hypot(o[0] - c[0], o[1] - c[1]) < rad * 1.6) { ok = false; break; } if (ok) out.push(c); }
    return out;
  };
  /* 해성이 쫓을 표적: 적 기함과 본진이 먼저, 다음은 가장 큰 것 */
  G.hullTarget = function (x, y, range) {
    let best = null, bv = -1e9;
    for (const e of this.ents) { if (e.dead || e.side !== 0 || e.hp <= 0) continue; const d = Math.hypot(e.x - x, e.y - y); if (d > range) continue; const v = (e.hq ? 1e4 : 0) + e.hp0 - d * 0.3; if (v > bv) { bv = v; best = e; } }
    for (const s of this.L.structs) { if (s.dead || s.side !== 0 || s.kind !== 'bld') continue; const d = Math.hypot(s.x - x, s.y - y); if (d > range) continue; const v = (s.hq ? 1e4 : 0) + s.hp0 - d * 0.3; if (v > bv) { bv = v; best = s; } }
    return best;
  };
  G.aimDefault = function () { const P = this.P, b = this.L.blobs[0]; P.ax = b ? b.x : P.x; P.ay = b ? b.y : P.y; };
  G.camSnap = function () { const P = this.P, L = this.L, tx = P.aim ? P.ax : P.x, ty = P.aim ? P.ay : P.y; this.cam.x = Math.max(0, Math.min(L.ww - VW, tx - VW / 2)); this.cam.y = Math.max(0, Math.min(L.wh - VH, ty - VH / 2)); };
  G.canDrive = function (x, y, ford) {
    const L = this.L; if (x < 6 || y < 6 || x > L.ww - 6 || y > L.wh - 6) return false; const c = this.cell(x, y), t = L.ter[c], s = L.sid[c];
    if (s) { const st = L.structs[s - 1]; if (st.kind === 'pal') { st.acc += 60; return true; } return false; }
    if (t === T.ROCK) return false; if (t === T.DEEP) return !!ford && !L.sea && !L.strait; return true;
  };
  G.dir8 = function (inp) { const dx = (inp.r ? 1 : 0) - (inp.l ? 1 : 0), dy = (inp.d ? 1 : 0) - (inp.u ? 1 : 0); if (!dx && !dy) return null; const l = Math.hypot(dx, dy); return [dx / l, dy / l]; };
  G.moveAim = function (inp) { const P = this.P, L = this.L, d = this.dir8(inp); if (!d) { P.rs = 1.4; return; } P.rs = Math.min(4.4, P.rs + 0.09); P.ax = Math.max(4, Math.min(L.ww - 4, P.ax + d[0] * P.rs)); P.ay = Math.max(4, Math.min(L.wh - 4, P.ay + d[1] * P.rs)); };
  G.crush = function (rad) { const L = this.L, P = this.P, gw = L.gw, x0 = Math.max(0, ((P.x - rad) / CS) | 0), x1 = Math.min(gw - 1, ((P.x + rad) / CS) | 0), y0 = Math.max(0, ((P.y - rad) / CS) | 0), y1 = Math.min(L.gh - 1, ((P.y + rad) / CS) | 0), r2 = rad * rad; for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const c = j * gw + i; for (const h of [this.hE, this.hA]) { let s = h[c]; while (s >= 0) { const nx = this.nx[s]; if (this.st[s]) { const dx = this.x[s] - P.x, dy = this.y[s] - P.y; if (dx * dx + dy * dy < r2) this.kill(s, 3, P.x, P.y, -1); } s = nx; } } } };
  G.tracer = function (x, y, x2, y2, w) { if (this.fx.length < 2400) this.fx.push({ k: 'trace', x: x, y: y, x2: x2, y2: y2, t: 0, T: 4, w: w || 0.5 }); };
  /* 천호의 포탑이 겨눌 쪽: 둘레를 마흔여덟 갈래로 나눠 줄마다 적과 아군을 세고, 아군이 선 줄은 버린다. 성벽과 바위 뒤는 세지 않는다 */
  G.chAim = function () {
    const P = this.P, L = this.L, N = 48, R = K.CH_RANGE - 6, sc = this.chS || (this.chS = new Float32Array(N)), rc = this.chR || (this.chR = new Float32Array(N)), cE = this.cE, cA = this.cA; let best = -1, bv = 0;
    for (let k = 0; k < N; k++) {
      const a = k * 6.2832 / N - PI, ca = Math.cos(a), sa = Math.sin(a); let e = 0, al = 0, d = 6;
      for (; d < R; d += 4) { const px = P.x + ca * d, py = P.y + sa * d; if (px < 0 || py < 0 || px >= L.ww || py >= L.wh) break; const c = this.cell(px, py), q = L.sid[c]; if ((q && !L.structs[q - 1].dead) || L.ter[c] === T.ROCK) break; if (cE[c]) e += cE[c] * (1.6 - d / R); al += cA[c]; }
      sc[k] = al ? e - al * 6 : e; rc[k] = d;
    }
    for (const en of this.ents) { if (en.dead || en.side !== 0 || en.hp <= 0) continue; const dx = en.x - P.x, dy = en.y - P.y, dd = Math.hypot(dx, dy) - (en.r || 0); if (dd > R) continue; const k = Math.round((Math.atan2(dy, dx) + PI) * N / 6.2832) % N; if (dd < rc[k] + 4 && sc[k] >= 0) sc[k] += 5 * (1.6 - Math.max(0, dd) / R); }
    for (let k = 0; k < N; k++) { const v = sc[k] + (sc[(k + 1) % N] + sc[(k + N - 1) % N]) * 0.5; if (v > bv) { bv = v; best = k; } }
    if (best >= 0 && P.tq) { let da = (best * 6.2832 / N - PI) - P.ta; da = Math.atan2(Math.sin(da), Math.cos(da)); const k0 = Math.round((P.ta + PI) * N / 6.2832) % N, v0 = sc[k0] + (sc[(k0 + 1) % N] + sc[(k0 + N - 1) % N]) * 0.5; if (Math.abs(da) > 0.2 && v0 >= bv * 0.75) best = k0; }      // 지금 겨눈 줄이 크게 뒤지지 않으면 그대로 둔다
    if (best < 0) { P.tq = 0; P.tz = 0; return; } P.tq = 1; P.ta = best * 6.2832 / N - PI; P.tz = rc[best];
  };
  G.tracer30 = function (x, y, x2, y2) { if (this.fx.length < 2400) this.fx.push({ k: 'tr30', x: x, y: y, x2: x2, y2: y2, t: 0, T: Math.max(4, Math.round(Math.hypot(x2 - x, y2 - y) / 34)) }); };
  G.mg = function (x, y, ang, range, pen, ed, wid, sn) { const a = ang + (this.r() - 0.5) * 0.14, e = this.ray(x, y, a, range * (0.8 + this.r() * 0.2), wid || 1.6, pen, { sd: 0.6, ed: ed || 8, pow: 0.35 }); this.tracer(x, y, e.x, e.y, 0.4); if (this.fx.length < 2400 && this.r() < 0.5) this.fx.push({ k: 'puff', x: e.x, y: e.y, t: 0, T: 10, s: 0.5 }); if (sn) this.rapid(sn); else if (this.t % 4 === 0) this.sfx('shot'); };
  /* 기관총 소리는 여덟 틱에 한 번, 근접방어무기와 천호의 30mm는 네 틱에 한 번 난다. 쏘기 시작한 틱이 몇 번째든 같다 */
  G.rapid = function (sn) { if (!(this.t - this.snT < (sn === 'phx' || sn === 'gun30' ? 4 : 8))) { this.snT = this.t; this.sfx(sn); } };
  G.bigTarget = function (x, y, range) { let best = null, bd = range; for (const e of this.ents) { if (e.dead || e.side !== 0) continue; const d = Math.hypot(e.x - x, e.y - y) - (e.hq ? 60 : 0); if (d < bd) { bd = d; best = e; } } for (const s of this.L.structs) { if (s.dead || s.side !== 0 || s.kind !== 'bld') continue; const d = Math.hypot(s.x - x, s.y - y) - (s.hq ? 40 : 0); if (d < bd) { bd = d; best = s; } } return best; };
  G.blocked = function (x, y, ang, range, rad) { const L = this.L, ca = Math.cos(ang), sa = Math.sin(ang); let d = 0, px = x, py = y; while (d < range) { d += 2; px = x + ca * d; py = y + sa * d; if (px < 0 || py < 0 || px >= L.ww || py >= L.wh) break; const c = this.cell(px, py), q = L.sid[c]; if (q && !L.structs[q - 1].dead) { if (L.structs[q - 1].side !== 0) return true; break; } if (L.ter[c] === T.ROCK) break; } for (const st of L.structs) { if (st.dead || st.side === 0) continue; if (Math.hypot(st.x - px, st.y - py) - (st.len || 8) / 2 < rad + 3) return true; } return false; };      // 직사탄이 터질 자리 가까이에 아군 구조물이 있는가
  G.safeAt = function (x, y, rad) {      // 그 자리에 터뜨려도 아군과 아군 성벽·건물이 다치지 않는가 (자동 조종이 쓴다)
    const L = this.L, gw = L.gw; if (x < 0 || y < 0 || x >= L.ww || y >= L.wh) return true; const c = this.cell(x, y), cx = c % gw, cy = (c / gw) | 0, k = Math.ceil(rad / CS); if (this.wd && this.wd.dist[c] * CS < rad) return false;
    for (const st of L.structs) { if (st.dead || st.side === 0) continue; if (Math.hypot(st.x - x, st.y - y) - (st.len || 8) / 2 < rad) return false; }
    for (let j = Math.max(0, cy - k); j <= Math.min(L.gh - 1, cy + k); j++) for (let i = Math.max(0, cx - k); i <= Math.min(gw - 1, cx + k); i++) if (this.cA[j * gw + i] > 0) return false; return true;
  };
  G.lineClean = function (x, y, ang, range, m) {      // 그 줄에 아군보다 적이 훨씬 많은가 (자동 조종의 기관포)
    const L = this.L, ca = Math.cos(ang), sa = Math.sin(ang); let e = 0, a = 0; for (let d = 6; d < range; d += 4) { const px = x + ca * d, py = y + sa * d; if (px < 0 || py < 0 || px >= L.ww || py >= L.wh) break; const c = this.cell(px, py); e += this.cE[c]; a += this.cA[c]; } return e > a * (m || 3);
  };
  G.apField = function (tx, ty) {      // 자동 조종 전차의 길: 표적에서 거꾸로 퍼져 나가며 칸마다 거리를 적는다
    const L = this.L, gw = L.gw, gh = L.gh, D = this.apD || (this.apD = new Uint16Array(gw * gh)), Q = this.apQ || (this.apQ = new Int32Array(gw * gh)); D.fill(65535);
    const c0 = this.cell(Math.max(0, Math.min(L.ww - 1, tx)), Math.max(0, Math.min(L.wh - 1, ty))); let h = 0, tl = 0; D[c0] = 0; Q[tl++] = c0;
    while (h < tl) { const c = Q[h++], cx = c % gw, cy = (c / gw) | 0, d = D[c] + 1; for (let k = 0; k < 8; k += 2) { const nx = cx + DXI[k], ny = cy + DYI[k]; if (nx < 2 || ny < 2 || nx >= gw - 2 || ny >= gh - 2) continue; const q = ny * gw + nx; if (D[q] !== 65535) continue; const sq = L.sid[q], t = L.ter[q]; if (sq ? L.structs[sq - 1].kind !== 'pal' : (t === T.ROCK || (t === T.DEEP && (L.sea || L.strait)))) continue; D[q] = d; Q[tl++] = q; } }
  };
  G.densest = function (x, y, range, clear, kr) {      // 가까운 곳에서 적이 가장 빽빽한 칸 (clear: 아군 성벽에서 그만큼 떨어진 곳만, kr: 지킬 건물에서 그만큼 떨어진 곳만)
    const L = this.L, gw = L.gw, cE = this.cE, cA = this.cA, wd = this.wd; let best = -1, bv = 0; const kS = kr && this.keepS && !this.keepS.dead ? this.keepS : null, kd = kS ? kr + (kS.len || 8) / 2 : 0; const c0 = Math.max(1, ((x - range) / CS) | 0), c1 = Math.min(gw - 2, ((x + range) / CS) | 0), r0 = Math.max(1, ((y - range) / CS) | 0), r1 = Math.min(L.gh - 2, ((y + range) / CS) | 0);
    for (let j = r0; j <= r1; j += 2) for (let i = c0; i <= c1; i += 2) { const c = j * gw + i; if (kS && Math.hypot(i * CS + 2 - kS.x, j * CS + 2 - kS.y) < kd) continue; if (clear && ((wd && wd.dist[c] * CS < clear) || cA[c] + cA[c + 2] + cA[c - 2] + cA[c + gw * 2] + cA[c - gw * 2] > 0)) continue; const v = cE[c] + cE[c + 1] + cE[c - 1] + cE[c + gw] + cE[c - gw]; if (v > bv) { bv = v; best = c; } }
    return best < 0 ? null : [(best % gw) * CS + 2, ((best / gw) | 0) * CS + 2, bv];
  };
  /* 조준점으로 쏘는 차량(천무·비격): C로 조준과 기동을 바꾸고, 기동 때는 차체를 몬다 */
  G.lineFree = function (x, y, ang, range) { const L = this.L, ca = Math.cos(ang), sa = Math.sin(ang); for (let d = 6; d < range; d += 4) { const px = x + ca * d, py = y + sa * d; if (px < 0 || py < 0 || px >= L.ww || py >= L.wh) break; const c = this.cell(px, py), q = L.sid[c]; if ((q && !L.structs[q - 1].dead) || L.ter[c] === T.ROCK) break; if (this.cA[c]) return false; } return true; };      // 그 줄에 아군이 하나도 없는가 (자동 조종의 탄막)
  G.crowdNear = function (x, y, rad) { const L = this.L, gw = L.gw, cE = this.cE, c0 = Math.max(0, ((x - rad) / CS) | 0), c1 = Math.min(gw - 1, ((x + rad) / CS) | 0), r0 = Math.max(0, ((y - rad) / CS) | 0), r1 = Math.min(L.gh - 1, ((y + rad) / CS) | 0), r2 = rad * rad; let sx = 0, sy = 0, n = 0; for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) { const v = cE[j * gw + i]; if (!v) continue; const dx = i * CS + 2 - x, dy = j * CS + 2 - y; if (dx * dx + dy * dy > r2) continue; sx += dx * v; sy += dy * v; n += v; } return [n ? sx / n : 0, n ? sy / n : 0, n]; };      // 둘레의 적이 몰린 쪽과 그 수 (자동 조종의 천호가 물러날 때 쓴다)
  G.gunCar = function (inp, d, sp0) {
    const P = this.P, L = this.L;
    if (inp.selEdge) { P.aim = !P.aim; this.say(P.aim ? '조준' : '기동', true); this.sfx('tick'); }
    if (P.aim) this.moveAim(inp);
    else if (d) { const sp = sp0 * Math.max(0.4, TSPD[L.ter[this.cell(P.x, P.y)]]), nx = P.x + d[0] * sp, ny = P.y + d[1] * sp; if (this.canDrive(nx + d[0] * 7, ny + d[1] * 7)) { P.x = nx; P.y = ny; P.ax = Math.max(4, Math.min(L.ww - 4, P.ax + d[0] * sp)); P.ay = Math.max(4, Math.min(L.wh - 4, P.ay + d[1] * sp)); P.mv = 1; this.crush(6); } P.hd = Math.atan2(d[1], d[0]); }
    P.td = Math.atan2(P.ay - P.y, P.ax - P.x);
    return Math.hypot(P.ax - P.x, P.ay - P.y);
  };
  G.player = function (inp) {
    const P = this.P, L = this.L, r = this.r;
    if (P.cd1 > 0) P.cd1--; if (P.cd2 > 0) P.cd2--; if (P.cd3 > 0) P.cd3--; if (P.fire > 0) P.fire--;
    if (P.stun > 0) { P.stun--; if (!P.stun) { P.dmg = 0; this.say('다시 움직인다.', true); } return; }
    if (P.dmg >= 100) { P.stun = 200; this.say('피해가 찼다. 잠시 멈춘다.'); this.sfx('boom'); return; }
    const d = this.dir8(inp); P.mv = 0;
    if (P.w === 'k9') {
      if (inp.selEdge) { P.aim = !P.aim; this.say(P.aim ? '조준' : '기동', true); this.sfx('tick'); }
      if (inp.spEdge) { P.shell = 1 - P.shell; this.say(P.shell ? '확산탄' : '고폭탄', true); this.sfx('tick'); }
      if (P.aim) this.moveAim(inp);
      else if (d) { const sp = 0.5 * Math.max(0.4, TSPD[L.ter[this.cell(P.x, P.y)]]), nx = P.x + d[0] * sp, ny = P.y + d[1] * sp; if (this.canDrive(nx + d[0] * 7, ny + d[1] * 7)) { P.x = nx; P.y = ny; P.ax = Math.max(4, Math.min(L.ww - 4, P.ax + d[0] * sp)); P.ay = Math.max(4, Math.min(L.wh - 4, P.ay + d[1] * sp)); P.mv = 1; this.crush(6); } P.hd = Math.atan2(d[1], d[0]); }
      P.td = Math.atan2(P.ay - P.y, P.ax - P.x);
      if (P.rl1 > 0) { if (--P.rl1 === 0) { P.am1 = K.K9_MAG; this.say('포탄을 다시 실었다.', true); } }
      else if (inp.a && P.cd1 <= 0) { const dist = Math.hypot(P.ax - P.x, P.ay - P.y); if (dist < 34) this.say('너무 가깝다. 기관총을 쓴다.', true); else { P.cd1 = K.K9_CD; P.fire = 8; P.am1--; this.pr.push({ k: 'shell', x0: P.x + Math.cos(P.td) * 12, y0: P.y + Math.sin(P.td) * 12, x1: P.ax + (r() - 0.5) * 5, y1: P.ay + (r() - 0.5) * 5, t: 0, T: 20 + dist * 0.07, o: P.shell ? K.DP : K.HE, h: 30 + dist * 0.12 }); this.sfx('bomb'); this.shake = Math.max(this.shake, 1.5); if (P.am1 <= 0) P.rl1 = K.K9_RELOAD; } }
      if (inp.b && P.cd2 <= 0) { P.cd2 = 3; this.mg(P.x, P.y, P.td, K.MG_RANGE, 2); }
    } else if (P.w === 'k2') {
      // ← → 를 누르고 있는 동안 차체가 돈다. 처음에는 천천히, 누르고 있으면 빨라진다. ↑ 전진 · ↓ 후진
      const turn = (inp.r ? 1 : 0) - (inp.l ? 1 : 0), go = (inp.u ? 1 : 0) - (inp.d ? 1 : 0);
      if (turn) { P.tr = turn === P.trS ? Math.min(K.K2_TURN, P.tr + K.K2_TURN_UP) : K.K2_TURN0; P.trS = turn; P.hd += turn * P.tr; if (P.hd > PI) P.hd -= 2 * PI; else if (P.hd < -PI) P.hd += 2 * PI; P.mv = 1; } else { P.tr = 0; P.trS = 0; }
      P.td = P.hd;
      if (go) { const t = L.ter[this.cell(P.x, P.y)], sp = K.K2_SP * (go < 0 ? 0.6 : 1) * (t === T.DEEP ? 0.3 : Math.max(0.5, TSPD[t])), ux = Math.cos(P.hd) * go, uy = Math.sin(P.hd) * go, nx = P.x + ux * sp, ny = P.y + uy * sp; let m = 0; if (this.canDrive(nx + ux * 7, ny + uy * 7, true)) { P.x = nx; P.y = ny; m = 1; } else if (Math.abs(ux) > 0.3 && this.canDrive(nx + ux * 7, P.y, true)) { P.x = nx; m = 1; } else if (Math.abs(uy) > 0.3 && this.canDrive(P.x, ny + uy * 7, true)) { P.y = ny; m = 1; } if (m) { P.mv = 1; this.crush(8); } }
      if (inp.a && P.cd1 <= 0) { P.cd1 = K.K2_CD; P.fire = 8; const mx = P.x + Math.cos(P.td) * 12, my = P.y + Math.sin(P.td) * 12, e = this.ray(mx, my, P.td, K.K2_RANGE, 4.2, 99999, { sd: 0, ed: 320, pow: 1.1, thru: false }); this.tracer(mx, my, e.x, e.y, 1.6); this.blast(e.x, e.y, K.TK); this.sfx('bomb'); this.shake = Math.max(this.shake, 2.2); if (this.fx.length < 2400) for (let i = 12; i < e.d; i += 14) this.fx.push({ k: 'puff', x: mx + Math.cos(P.td) * i, y: my + Math.sin(P.td) * i, t: -((i / 20) | 0), T: 18, s: 0.8 }); }
      if (inp.b && P.cd2 <= 0) { P.cd2 = 2; this.mg(P.x, P.y, P.td, K.MG_RANGE, 5, 8, 2.2, 'mg'); }
      if (inp.selEdge) { if (P.am3 <= 0) this.say('지능탄을 다 썼다.', true); else { const tg = this.bigTarget(P.x, P.y, 420); if (!tg) this.say('표적이 없다.', true); else { P.am3--; this.pr.push({ k: 'atgm', x0: P.x, y0: P.y, x1: tg.x, y1: tg.y, t: 0, T: 46, o: K.ATGM, h: 60 }); this.sfx('bomb'); this.say('지능탄 → ' + (tg.name || NAME[tg.k] || '표적'), true); } } }
    } else if (P.w === 'lah') {
      const lock = inp.a || inp.b;
      if (d) { P.vx += (d[0] * K.LAH_SP - P.vx) * K.LAH_ACC; P.vy += (d[1] * K.LAH_SP - P.vy) * K.LAH_ACC; if (!lock) { let da = Math.atan2(d[1], d[0]) - P.hd; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI; P.hd += Math.max(-K.LAH_YAW_MAX, Math.min(K.LAH_YAW_MAX, da * K.LAH_YAW)); } }      // 속도와 기수가 누른 쪽을 천천히 따라간다 else { P.vx *= 0.9; P.vy *= 0.9; }
      P.x = Math.max(8, Math.min(L.ww - 8, P.x + P.vx)); P.y = Math.max(8, Math.min(L.wh - 8, P.y + P.vy)); P.td = P.hd;
      if (inp.a && P.cd1 <= 0) { P.cd1 = 2; this.mg(P.x + Math.cos(P.hd) * 8, P.y + Math.sin(P.hd) * 8, P.hd, 150, 14, 14, 4, 'gun20'); }
      if (P.rl2 > 0) { if (--P.rl2 === 0) { P.am2 = K.LAH_RK; this.say('로켓을 다시 채웠다.', true); } }
      else if (inp.b && P.cd2 <= 0) { P.cd2 = 3; P.am2--; const a = P.hd + (r() - 0.5) * 0.12, dist = 90 + r() * 80; this.pr.push({ k: 'rocket', x0: P.x, y0: P.y, x1: P.x + Math.cos(a) * dist, y1: P.y + Math.sin(a) * dist, t: 0, T: dist / 6, o: K.RK, h: 0 }); this.sfx('rkt70'); if (P.am2 <= 0) P.rl2 = K.LAH_RK_RELOAD; }
      if (P.rl3 > 0) { if (--P.rl3 === 0) { P.am3 = K.LAH_ATGM; this.say('천검을 다시 달았다.', true); } }
      else if (inp.selEdge) { const tg = this.bigTarget(P.x, P.y, 340), dn = tg ? null : this.densest(P.x + Math.cos(P.hd) * 120, P.y + Math.sin(P.hd) * 120, 80); const tx = tg ? tg.x : dn ? dn[0] : P.x + Math.cos(P.hd) * 150, ty = tg ? tg.y : dn ? dn[1] : P.y + Math.sin(P.hd) * 150; P.am3--; this.pr.push({ k: 'atgm', x0: P.x, y0: P.y, x1: tx, y1: ty, t: 0, T: 40, o: K.ATGM, h: 10 }); this.sfx('bomb'); this.say('천검 → ' + (tg ? (tg.name || NAME[tg.k] || '표적') : '적 무리'), true); if (P.am3 <= 0) P.rl3 = K.LAH_ATGM_RELOAD; }
    } else if (P.w === 'chunho') {      // 30mm 쌍열 기관포. 포탑이 적이 많은 쪽을 스스로 겨눈다. 수동에서는 포탑이 가는 쪽을 따라 돌고 쏘는 동안 멈춘다
      if (inp.selEdge) { P.man = !P.man; P.tq = 0; this.say(P.man ? '겨눔 수동' : '겨눔 자동', true); this.sfx('tick'); }
      if (d) { const t = L.ter[this.cell(P.x, P.y)], sp = K.CH_SP * (t === T.DEEP ? 0.3 : Math.max(0.5, TSPD[t])), nx = P.x + d[0] * sp, ny = P.y + d[1] * sp, ux = Math.sign(d[0]), uy = Math.sign(d[1]); let m = 0; if (this.canDrive(nx + d[0] * 7, ny + d[1] * 7, true)) { P.x = nx; P.y = ny; m = 1; } else if (ux && this.canDrive(nx + ux * 7, P.y, true)) { P.x = nx; m = 1; } else if (uy && this.canDrive(P.x, ny + uy * 7, true)) { P.y = ny; m = 1; } if (m) { P.mv = 1; this.crush(6); } P.hd = Math.atan2(d[1], d[0]); }
      const firing = inp.a || inp.b; let want = P.hd;
      if (!P.man) { if (this.t % 6 === 0) this.chAim(); if (P.tq) want = P.ta; }
      if (!(P.man && firing)) { let da = want - P.td; da = Math.atan2(Math.sin(da), Math.cos(da)); P.td += Math.max(-K.CH_SLEW, Math.min(K.CH_SLEW, da)); if (P.td > PI) P.td -= 2 * PI; else if (P.td < -PI) P.td += 2 * PI; }
      if (P.rl1 > 0) { if (--P.rl1 === 0) { P.am1 = K.CH_MAG; this.say('30mm 탄을 다시 실었다.', true); } }
      else if (firing && P.cd1 <= 0) {      // X는 두 줄기를 한 곳에 모으고, Z는 두 줄기를 좌우로 흔들어 부채꼴로 흩는다
        P.cd1 = 2; P.fire = 6; P.am1 -= 2; P.sw += 0.55; const fan = !inp.a, ox = -Math.sin(P.td) * 3.1, oy = Math.cos(P.td) * 3.1, mx = P.x + Math.cos(P.td) * 13, my = P.y + Math.sin(P.td) * 13;
        for (let k = 0; k < 2; k++) { const sg = k ? 1 : -1, a = P.td + (fan ? Math.sin(P.sw * (k ? 0.77 : 1) + k * 2) * 0.5 : (r() - 0.5) * 0.07), e = this.ray(mx + ox * sg, my + oy * sg, a, (fan ? K.CH_FAN : K.CH_RANGE) * (0.86 + r() * 0.14), 2.4, fan ? 7 : 10, { sd: 0.3, ed: 14, pow: 0.45 }); this.tracer30(mx + ox * sg, my + oy * sg, e.x, e.y); if (this.fx.length < 2400 && r() < 0.5) this.fx.push({ k: 'puff', x: e.x, y: e.y, t: 0, T: 10, s: 0.5 }); }
        this.rapid('gun30'); this.shake = Math.max(this.shake, 0.5);
        if (P.am1 <= 0) { P.rl1 = K.CH_RELOAD; this.say('30mm 탄을 다 쐈다. 다시 싣는다.', true); }
      }
    } else if (P.w === 'chunmoo') {      // 130mm 로켓은 조준점 둘레에 흩어지고, 239mm 유도탄은 조준점에 떨어진다. 두 탄은 따로 다시 싣는다
      const dist = this.gunCar(inp, d, K.CM_SP), lx = P.x - Math.cos(P.hd) * 4, ly = P.y - Math.sin(P.hd) * 4;
      if (P.rl1 > 0 && --P.rl1 === 0) { P.am1 = K.CM_MAG; this.say('130mm 로켓을 다시 실었다.', true); }
      if (P.rl2 > 0 && --P.rl2 === 0) { P.am2 = K.CM_G; this.say('239mm 유도탄을 다시 실었다.', true); }
      if (inp.a && P.cd1 <= 0 && !P.rl1) { if (dist < K.CM_MIN) this.say('너무 가깝다.', true); else { P.cd1 = K.CM_CD; P.fire = 6; P.am1--; const a = r() * 6.2832, q = Math.sqrt(r()) * K.CM_SPREAD; this.pr.push({ k: 'rocket', x0: lx, y0: ly, x1: P.ax + Math.cos(a) * q, y1: P.ay + Math.sin(a) * q, t: 0, T: 26 + dist * 0.06, o: K.R130, h: 22 + dist * 0.1 }); this.sfx('rkt130'); this.shake = Math.max(this.shake, 0.8); if (P.am1 <= 0) { P.rl1 = K.CM_RELOAD; this.say('130mm 로켓 40발을 다 쐈다. 다시 싣는다.', true); } } }
      if (inp.b && P.cd2 <= 0 && !P.rl2) { if (dist < K.CM_MIN) this.say('너무 가깝다.', true); else { P.cd2 = K.CM_GCD; P.fire = 8; P.am2--; this.pr.push({ k: 'atgm', x0: lx, y0: ly, x1: P.ax, y1: P.ay, t: 0, T: 34 + dist * 0.06, o: K.R239, h: 34 + dist * 0.12 }); this.sfx('bomb'); this.shake = Math.max(this.shake, 1.5); if (P.am2 <= 0) { P.rl2 = K.CM_GRELOAD; this.say('239mm 유도탄 12발을 다 쐈다. 다시 싣는다.', true); } } }
    } else if (P.w === 'bigyeok') {      // 120mm 박격포: 높이 올라갔다가 떨어진다. 여덟 발을 쏘면 잠깐 쉰다
      const dist = this.gunCar(inp, d, K.BG_SP);
      if (P.rl1 > 0) { if (--P.rl1 === 0) P.am1 = K.BG_BURST; }
      else if (inp.a && P.cd1 <= 0) { if (dist < K.BG_MIN) this.say('너무 가깝다. 기관총을 쓴다.', true); else { P.cd1 = K.BG_CD; P.fire = 6; P.am1--; this.pr.push({ k: 'shell', x0: P.x - Math.cos(P.hd) * 3, y0: P.y - Math.sin(P.hd) * 3, x1: P.ax + (r() - 0.5) * 7, y1: P.ay + (r() - 0.5) * 7, t: 0, T: 34 + dist * 0.05, o: K.MT, h: 60 + dist * 0.14 }); this.sfx('bomb'); this.shake = Math.max(this.shake, 1); if (P.am1 <= 0) P.rl1 = K.BG_REST; } }
      if (inp.b && P.cd2 <= 0) { P.cd2 = 3; this.mg(P.x, P.y, P.td, K.MG_RANGE, 2); }
    } else if (P.off) {      // 지도 밖 바다의 함: 조준점만 옮긴다
      this.moveAim(inp);
      const fireM = (inp.spEdge || (!L.shipGun && inp.aEdge));
      if (L.shipGun && inp.a && P.cd1 <= 0) { P.cd1 = K.DDG_CD + 8; this.pr.push({ k: 'shell', x0: P.ax + 60, y0: L.wh + 120, x1: P.ax + (r() - 0.5) * 14, y1: P.ay + (r() - 0.5) * 14, t: 0, T: 80, o: K.G5, h: 90 }); this.sfx('bomb'); }
      if (fireM) { if (P.am3 <= 0) this.say('유도탄을 다 썼다.', true); else if (P.cd3 <= 0) { P.cd3 = 40; P.am3--; this.pr.push({ k: 'msl', x0: P.ax + 30, y0: L.wh + 200, x1: P.ax, y1: P.ay, t: 0, T: 110, o: P.ffg ? K.HR : K.MSL, h: 120 }); this.sfx('bomb'); this.say((P.ffg ? '해룡 ' : '') + '함대지유도탄 발사. 남은 수 ' + P.am3, true); } }
    } else {                 // 물 위의 함: 대호김종서함과 평택함
      const ffg = P.ffg, HL = P.hl;
      if (inp.selEdge) { P.aim = !P.aim; if (P.aim) { P.ax = P.lock ? P.ax : P.x + Math.cos(P.hd) * 120; P.ay = P.lock ? P.ay : P.y + Math.sin(P.hd) * 120; } this.say(P.aim ? '조준' : '조타', true); this.sfx('tick'); }
      if (P.aim) this.moveAim(inp);
      else if (d) { let da = Math.atan2(d[1], d[0]) - P.hd; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI; P.hd += Math.max(-K.DDG_TURN, Math.min(K.DDG_TURN, da)); P.v = Math.min(ffg ? K.FFG_SP : K.DDG_SP, P.v + (ffg ? 0.016 : 0.012)); }
      if (P.aim || !d) P.v *= 0.985;
      const nx = P.x + Math.cos(P.hd) * P.v, ny = P.y + Math.sin(P.hd) * P.v;
      if (this.shipFree(nx + Math.cos(P.hd) * HL, ny + Math.sin(P.hd) * HL) && this.shipFree(nx, ny)) { P.x = nx; P.y = ny; P.mv = P.v > 0.1 ? 1 : 0; }
      else if (!P.aim && d && P.v > 0.04) {      // 막히면 기슭을 따라 비껴 나아간다
        let ok = false; for (const q of [0.45, -0.45, 0.9, -0.9, 1.4, -1.4]) { const a = P.hd + q, c2 = Math.cos(a), s2 = Math.sin(a), mx = P.x + c2 * P.v * 0.7, my = P.y + s2 * P.v * 0.7; if (this.shipFree(mx + c2 * HL, my + s2 * HL) && this.shipFree(mx, my)) { P.x = mx; P.y = my; P.hd += q > 0 ? 0.034 : -0.034; ok = true; break; } }
        if (ok) { P.v *= 0.985; P.mv = 1; } else P.v *= 0.5;
      } else P.v *= 0.5;
      // 충파: 선체에 닿은 적선은 가라앉고, 아군 배는 밀려난다
      for (const e of this.ents) { if (e.dead || (P.river && !e.wet)) continue; const dx = e.x - P.x, dy = e.y - P.y, al = dx * Math.cos(P.hd) + dy * Math.sin(P.hd), ac = -dx * Math.sin(P.hd) + dy * Math.cos(P.hd); if (Math.abs(al) < HL + 4 + e.r && Math.abs(ac) < (ffg ? 4 : 5) + e.r) { if (e.side === 0) { if (P.v > 0.15) { e.hp = 0; e.by = 'p'; } } else { e.x += -Math.sin(P.hd) * (ac >= 0 ? 0.6 : -0.6); e.y += Math.cos(P.hd) * (ac >= 0 ? 0.6 : -0.6); } } }
      this.shipAuto();
      if (!P.aim) { if (P.gt) { P.ax = P.gt.x; P.ay = P.gt.y; P.lock = 1; } else if (P.gp) { P.ax = P.gp[0]; P.ay = P.gp[1]; P.lock = 2; } else P.lock = 0; }
      P.td = Math.atan2(P.ay - P.y, P.ax - P.x);
      if (inp.a && P.cd1 <= 0 && (P.aim || P.lock)) { P.cd1 = ffg ? K.FFG_CD : K.DDG_CD; P.fire = 6; const gx = P.x + Math.cos(P.hd) * (HL - 4), gy = P.y + Math.sin(P.hd) * (HL - 4), dist = Math.hypot(P.ax - gx, P.ay - gy); this.pr.push({ k: 'shell', x0: gx, y0: gy, x1: P.ax + (r() - 0.5) * 6, y1: P.ay + (r() - 0.5) * 6, t: 0, T: 12 + dist * 0.045, o: K.G5, h: 14 + dist * 0.06, tg: !P.aim && P.lock === 1 && P.gt && P.gt.r ? P.gt : null }); this.sfx('bomb'); }
      if (ffg) {      // 해성 함대함 미사일: 큰 표적을 쫓아간다
        if (inp.b && P.cd2 <= 0) {
          let tg = P.ht; if (P.aim) { tg = null; let bd = 70; for (const e of this.ents) { if (e.dead || e.side !== 0) continue; const dd = Math.hypot(e.x - P.ax, e.y - P.ay) - e.r; if (dd < bd) { bd = dd; tg = e; } } for (const st of L.structs) { if (st.dead || st.side !== 0 || st.kind !== 'bld') continue; const dd = Math.hypot(st.x - P.ax, st.y - P.ay); if (dd < bd) { bd = dd; tg = st; } } }
          if (P.am2 <= 0) { P.cd2 = 40; this.say('해성을 다 썼다.', true); }
          else if (!tg) { P.cd2 = 40; this.say('해성이 쫓을 큰 표적이 없다.', true); }
          else { P.cd2 = K.FFG_HS_CD; P.am2--; P.fire = 8; const dist = Math.hypot(tg.x - P.x, tg.y - P.y); this.pr.push({ k: 'msl', x0: P.x - Math.cos(P.hd) * 3, y0: P.y - Math.sin(P.hd) * 3, x1: tg.x, y1: tg.y, t: 0, T: 40 + dist * 0.09, o: K.HS, h: 18 + dist * 0.05, tg: tg }); this.sfx('bomb'); this.say('해성 발사. 남은 수 ' + P.am2, true); P.ht = null; P.auto = 0; }
        }
      } else if (inp.b && P.cd2 <= 0) { P.cd2 = 2; let best = null, bd = K.PHX_RANGE; for (const e of this.ents) { if (e.dead || e.side !== 0) continue; const dd = Math.hypot(e.x - P.x, e.y - P.y); if (dd < bd) { bd = dd; best = e; } } const dn = !best && L.strait ? this.densest(P.x, P.y, K.PHX_RANGE, 0) : null; if (dn) this.mg(P.x, P.y, Math.atan2(dn[1] - P.y, dn[0] - P.x), K.PHX_RANGE, 6, 8, 2, 'phx'); else { const a = best ? Math.atan2(best.y - P.y, best.x - P.x) : P.hd + PI * 0.5 * Math.sin(this.t * 0.1); const ex = P.x + Math.cos(a) * (best ? bd : 80), ey = P.y + Math.sin(a) * (best ? bd : 80); if (best) { best.hp -= 7; best.by = 'p'; } this.tracer(P.x - Math.cos(P.hd) * 10, P.y - Math.sin(P.hd) * 10, ex + (r() - 0.5) * 4, ey + (r() - 0.5) * 4, 0.4); if (this.fx.length < 2400 && r() < 0.5) this.fx.push({ k: best ? 'puff' : 'drop', x: ex, y: ey, z: 1, vx: 0, vy: 0, vz: 1, t: 0, T: 10, s: 0.5, a: 0, va: 0 }); this.rapid('phx'); } }
      if (inp.spEdge) {      // 함대지유도탄: 조타 상태에서는 화면에 표시된 무리로, 조준 상태에서는 조준점으로 간다
        const o = ffg ? K.HR : K.MSL, nm = ffg ? '해룡 ' : '';
        if (P.am3 <= 0) this.say('유도탄을 다 썼다.', true);
        else if (P.cd3 <= 0) {
          const tg = P.aim ? [[P.ax, P.ay]] : P.mt.length ? P.mt.slice(0, P.am3) : null;
          if (!tg) this.say('유도탄을 떨어뜨릴 적의 무리가 없다.', true);
          else { P.cd3 = 40; tg.forEach((q, i) => { P.am3--; this.pr.push({ k: 'msl', x0: P.x + Math.cos(P.hd) * 6, y0: P.y + Math.sin(P.hd) * 6, x1: q[0], y1: q[1], t: -i * 7, T: 90, o: o, h: 110 }); }); this.sfx('bomb'); this.say(nm + '함대지유도탄 ' + (tg.length > 1 ? tg.length + '발 ' : '') + '발사. 남은 수 ' + P.am3, true); P.mt = []; P.auto = 0; }
        }
      }
    }
  };
  const NAME = DS.ENTNAME = { cat: '투석기', gwi: '귀갑차', seki: '세키부네', atake: '아타케부네', panok: '판옥선', geobuk: '거북선', flag: '통제사 기함', naru: '나룻배', hongi: '홍이포', nuseon: '누선', mongchung: '몽충', wae: '왜선', waeflag: '왜 수군 기함' };

  /* ───────── 탄 ───────── */
  G.shots = function () {
    const pr = this.pr; let k = 0;
    for (let i = 0; i < pr.length; i++) { const p = pr[i]; p.t++; if (p.tg && !p.tg.dead) { p.x1 = p.tg.x; p.y1 = p.tg.y; } if (p.t >= p.T) { if (p.tg && p.tg.r && this.allyShipNear(p.x1, p.y1, p.o.r)) { if (!p.tg.dead) { p.tg.hp -= p.o.ed; p.tg.by = 'p'; } this.boomFx(p.x1, p.y1, 6, 1, true); } else if (p.k === 'stone' || p.k === 'ball') { this.blast(p.x1, p.y1, p.o); } else this.blast(p.x1, p.y1, p.o); if (p.k === 'rocket' && this.fx.length < 2400) this.fx.push({ k: 'puff', x: p.x1, y: p.y1, t: 0, T: 14, s: 1 }); } else { pr[k++] = p; if (p.t >= 0 && (p.k === 'rocket' || p.k === 'atgm' || p.k === 'msl') && this.t % 2 === 0 && this.fx.length < 2400) { const q = p.t / p.T; this.fx.push({ k: 'puff', x: p.x0 + (p.x1 - p.x0) * q, y: p.y0 + (p.y1 - p.y0) * q - Math.sin(q * PI) * p.h, t: 0, T: 16, s: 0.45 }); } } }
    pr.length = k;
  };
  G.allyShipNear = function (x, y, rad) { for (const e of this.ents) { if (e.dead || e.side !== 1) continue; if (Math.abs(e.x - x) < rad + e.r && Math.abs(e.y - y) < rad + e.r && Math.hypot(e.x - x, e.y - y) < rad + e.r) return true; } return false; };
  G.effects = function () {
    const f = this.fx, L = this.L; let k = 0;
    for (let i = 0; i < f.length; i++) {
      const e = f[i]; e.t++; let keep = e.t < e.T;
      if (e.vz != null && e.t > 0) { e.x += e.vx; e.y += e.vy; e.z += e.vz; e.vz -= 0.16; e.a += e.va; if (e.z <= 0) { keep = false; if (e.k === 'body') { this.bodies--; const cx = Math.max(0, Math.min(L.ww - 1, e.x)), cy = Math.max(0, Math.min(L.wh - 1, e.y)), tt = L.ter[this.cell(cx, cy)]; if (tt === T.DEEP || tt === T.SHAL) { if (f.length < 2400) f.push({ k: 'splash', x: e.x, y: e.y, t: 0, T: 16, s: 0.25 }); } else if (this.dq.length < 6000) this.dq.push([e.side, e.x, e.y]); } else if (e.k === 'deb' && this.dq.length < 6000 && e.s > 1) this.dq.push([3, e.x, e.y, e.s]); else if (e.k === 'blood' && this.dq.length < 6000) this.dq.push([4, e.x, e.y, e.s]); } }
      else if (e.k === 'dust' && e.t > 0) { e.x += e.vx; e.y += e.vy; }
      if (!keep && e.k === 'body' && e.z > 0) this.bodies--;
      if (keep) f[k++] = e;
    }
    f.length = k;
  };

  /* ───────── 전장마다 벌어지는 일 ───────── */
  G.events = function () {
    const t = this.t, L = this.L, ev = this.ev, si = this.stage, r = this.r;
    if (si === 0) {
      if (t === 3600) { this.aFire = 0.5; this.say('성 안의 우물과 샘이 모두 말랐다. 사졸이 지쳐 간다.'); }
      const wallHp = this.wallFrac();
      if (!ev.sortie && (t === 7800 || (t > 2400 && wallHp < 0.72))) {
        ev.sortie = 1; this.say('안찰사 박천기가 결사대를 이끌고 남문을 나선다.');
        this.F1goal = [this.cell(L.sortie.gx, L.sortie.gy)]; this.F[1] = flow(L, this.F1goal, 1); let k = 0;
        for (let i = 0; i < this.n; i++) if (this.st[i] === 2 && this.tg[i] === 1) { this.st[i] = 1; this.fl[i] = 1; this.ty[i] = 0; k++; } ev.sortieN = k;
      }
      if (ev.sortie === 1 && t % 30 === 0) { let alive = 0, out = 0, stuck = 0; for (let i = 0; i < this.n; i++) if (this.st[i] === 1 && this.tg[i] === 1) { alive++; const tt = L.ter[this.cell(this.x[i], this.y[i])]; if (tt === T.DITCH) stuck++; if (this.y[i] > L.wh - 30) out++; } if (!ev.ditch && stuck > 3) { ev.ditch = 1; this.say('결사대가 구덩이에 막혔다.'); } if (out > 0 && out >= alive * 0.5) { ev.sortie = 2; this.say('결사대가 포위를 뚫었다.'); } else if (!alive) { ev.sortie = 3; this.say('결사대가 모두 쓰러졌다.'); } }
    } else if (si === 1) {
      if (t === 4800) { this.say('큰비가 내린다. 동쪽 성벽이 허물어지기 시작한다.'); ev.rain = 1; (L.rainWall || []).forEach(id => { const s = L.structs[id]; if (!s.dead) { s.hp *= 0.45; s.hit = 20; } }); }
      if (ev.rain && t > 4800 && t < 8400 && t % 20 === 0) (L.rainWall || []).forEach(id => { const s = L.structs[id]; if (!s.dead) s.acc += 0.6; });
      if (t === 7200) { this.aFire = 0.55; this.say('충청병사 황진이 탄환에 맞아 쓰러졌다. 성 안이 술렁인다.'); }
    } else if (si === 4) {
      if (t === 240) this.say('통진의 홍이포가 불을 뿜는다. 포환이 염하를 넘어 뭍에 떨어진다.');
      if (t === 900) { this.aFire = 0.1; this.say('화약에 습기가 차 조총이 불을 뿜지 않는다.'); }
      if (!ev.land && this.landed > 0) { ev.land = 1; this.say('청군의 첫 배가 갑곶에 닿았다.'); }
      if (!ev.kim && this.landed >= Math.max(30, Math.round(300 * this.scale / 100))) {
        ev.kim = 1; this.say('검찰사 김경징과 부검찰사 이민구가 나루를 버리고 달아난다.');
        this.F1goal = [this.cell(L.flee.x, L.flee.y), this.cell(L.flee.x - 4, L.flee.y), this.cell(L.flee.x, L.flee.y + 4)]; this.F[1] = flow(L, this.F1goal, 1);
        for (let i = 0; i < this.n; i++) if (this.st[i] === 2 && this.sd[i] === 1 && this.tg[i] === 1) { this.st[i] = 1; this.fl[i] = 1; this.ty[i] = 0; this.ps[i] = -1; }
      }
      if (t === 1800) { ev.jang = t; for (const e of this.ents) if (!e.dead && e.side === 1 && e.wet && e.grp === 1) e.gone = true; this.say('주사대장 장신의 전선들이 싸움을 피해 물러난다.'); }
      if (ev.jang && t === ev.jang + 300) this.say('구원일이 바다에 몸을 던졌다.');
      if (ev.land && !ev.hwang && t % 30 === 0) { let k = 0; for (let i = 0; i < this.n; i++) if (this.st[i] === 2 && this.sd[i] === 1 && this.tg[i] === 0 && this.x[i] > 330) { k++; break; } if (!k) { ev.hwang = 1; this.say('중군 황선신이 진해루 아래에서 싸우다 쓰러졌다.'); } }
    } else if (si === 5) {
      if (t === 240) this.say('보장왕이 연남산과 수령 98인을 보내 항복을 청했다.');
      if (t === 560) this.say('연남건은 성문을 닫고 맞서 싸운다.');
      const wallHp = this.wallFrac();
      if (!ev.sortie && (t === 2700 || (t > 1500 && wallHp < 0.8))) {
        ev.sortie = 1; this.say('연남건이 군사를 성 밖으로 내보낸다.');
        this.F1goal = [this.cell(L.sortie.gx, L.sortie.gy)]; this.F[1] = flow(L, this.F1goal, 1); let k = 0;
        for (let i = 0; i < this.n; i++) if (this.st[i] === 2 && this.tg[i] === 1) { this.st[i] = 1; this.fl[i] = 1; this.ty[i] = 0; k++; } ev.sortieN = k;
      }
      if (ev.sortie === 1 && t % 30 === 0) { let alive = 0, out = 0; for (let i = 0; i < this.n; i++) if (this.st[i] === 1 && this.tg[i] === 1) { alive++; if (Math.hypot(this.x[i] - L.sortie.gx, this.y[i] - L.sortie.gy) < 44) out++; } if (!alive) { ev.sortie = 3; this.say('성 밖으로 나간 군사가 모두 쓰러졌다.'); } else if (out >= Math.max(1, alive * 0.5)) { ev.sortie = 2; this.say('성 밖으로 나간 군사가 당군의 진영 앞까지 밀고 나갔다.'); } }
      if (this.rout) return;
      if (t === 8400) this.say('군사를 맡은 승려 신성이 몰래 당군과 내통한다.');
      if (t === 10800) {
        const s = L.structs[L.openGate];
        if (!s.dead) { for (const c of s.cells) { L.sid[c] = 0; L.ter[c] = T.IN; } s.cells = []; s.open = true; this.dirty = true; for (let i = 0; i < this.n; i++) if (this.st[i] && this.ps[i] === s.id) this.ps[i] = -1; }
        ev.open = 1; this.say('신성이 성문을 열었다. 적이 성 안으로 밀려든다.');
      }
      if (t === 11700) { this.aFire = 0.5; this.say('당군이 성에 올라 북을 치고 불을 지른다.'); }
    } else if (si === 3) {
      if (t === 2400 && !ev.ss) {      // 성을 에워싼 기병 가운데 쌍령 쪽 무리가 갈라져 나간다 (수는 게임 값)
        ev.ss = 1; const want = Math.round(3000 * this.scale / 100), cand = []; this.F3goal = [this.cell(L.ssang.gx, L.ssang.gy)]; this.F[3] = flow(L, this.F3goal, 0);
        for (let i = 0; i < this.n; i++) if (this.st[i] === 1 && this.sd[i] === 0 && this.ty[i] === 2 && this.fl[i] === 0) cand.push([Math.hypot(this.x[i] - L.ssang.x, this.y[i] - L.ssang.y), i]);
        cand.sort((a, b) => a[0] - b[0]); const k = Math.min(want, cand.length); for (let q = 0; q < k; q++) { const i = cand[q][1]; this.fl[i] = 3; this.tg[i] = 9; } ev.ssN = k;
        this.camp = [{ fire: false, ammo: 1800, rout: false }, { fire: false, ammo: 1500, rout: false }];
        this.say('청군 기병이 쌍령으로 달려간다.');
      }
      if (ev.ss && t % 20 === 0 && ev.ss < 4) {
        let alive = 0, near = [0, 0]; for (let i = 0; i < this.n; i++) if (this.st[i] && this.tg[i] === 9) { alive++; for (let k = 0; k < 2; k++) if (Math.abs(this.x[i] - L.camps[k].x) < 110 && Math.abs(this.y[i] - L.camps[k].y) < 120) near[k]++; }
        if (!alive && ev.ss < 3) { ev.ss = 4; this.say('쌍령으로 가던 청군 기병이 모두 쓰러졌다. 근왕군이 진을 지켰다.'); this.camp[0].fire = this.camp[1].fire = false; }
        else for (let k = 0; k < 2; k++) { const cp = this.camp[k]; if (cp.rout) continue; if (near[k] > 5 && !cp.fire && cp.ammo > 0) { cp.fire = true; if (!k) this.say('쌍령의 포수들이 조총을 쏜다.'); } if (cp.fire) { cp.ammo -= 20; if (cp.ammo <= 0) { cp.fire = false; if (k === 0) { this.say('허완의 진에 화약이 떨어졌다. 진이 무너진다.'); this.routCamp(0); ev.ss = 2; ev.ssT = t; } else { this.say('민영의 진에서 화약 더미가 터졌다.'); this.blast(L.camps[1].x, L.camps[1].y, K.POWDER); this.routCamp(1); ev.ss = 3; } } } }
      }
    } else if (si === 6) {      // 왕검성
      if (t === 1800) this.say('좌장군 순체가 누선장군 양복의 군사까지 거느리고 성을 급히 친다.');
      if (t === 4800) { this.aFire = 0.8; this.say('조선상 노인, 상 한음, 장군 왕겹이 성을 나가 한나라군에 항복한다.'); }
      if (t === 7800) { this.aFire = 0.6; this.say('니계상 참이 사람을 시켜 우거왕을 죽이고 항복한다.'); }
      if (t === 8400) { this.aFire = 0.8; this.say('대신 성기가 성문을 닫고 다시 맞서 싸운다.'); }
      if (this.rout) return;
      if (t === 11400) {
        const s = L.structs[L.openGate];
        if (!s.dead) { for (const c of s.cells) { L.sid[c] = 0; L.ter[c] = T.IN; } s.cells = []; s.open = true; this.dirty = true; for (let i = 0; i < this.n; i++) if (this.st[i] && this.ps[i] === s.id) this.ps[i] = -1; }
        ev.open = 1; this.aFire = 0.5; this.say('우거왕의 아들 장과 노인의 아들 최가 성기를 죽였다. 성문이 열린다.');
      }
    } else if (si === 7) {      // 황산벌
      if (t === 1) this.cap = 12000;
      if (t === 90) this.say('계백이 말한다. “월왕 구천은 5천으로 오의 70만을 깨뜨렸다.”');
      if (t === 3000) this.say('신라군이 네 번 싸워 네 번 물러났다.');
      if (t === 4200) this.say('흠춘의 아들 반굴이 적진에 뛰어들어 쓰러진다.');
      if (t === 5400) this.say('품일의 아들 관창이 두 번 적진에 뛰어들었다가 목이 베여 돌아온다.');
      if (this.rout) return;
      if (t === 6000) { this.cap = 24000; this.aFire = 0.6; this.say('신라군이 분에 차 한꺼번에 밀려든다.'); }
    } else if (si === 8) {      // 백강
      if (t === 300) this.say('왜 수군이 대오를 갖추지 못한 채 강어귀로 밀려든다.');
      if (this.rout) return;
      if (t === 2400) { this.brdMul = 1.5; this.say('당 수군이 좌우에서 왜선을 끼고 조인다. 뱃머리를 돌릴 수 없다.'); }
      if (t === 4800) { this.brdMul = 2.4; this.say('당 수군이 불화살을 쏜다. 불이 왜선에서 왜선으로 번진다.'); }
      if (!ev.pung && this.aAlive < this.aTotal * 0.5) { ev.pung = 1; let k = 0; const c = this.ents.filter(e => !e.dead && e.side === 1 && e.k === 'wae').sort((a, b) => a.x - b.x); for (const e of c) { if (k >= 3) break; e.gone = true; k++; } this.say('부여풍이 몇 사람과 배를 타고 고구려로 달아난다.'); }
    } else if (si === 9) {      // 청천강
      if (t === 1) this.camp = [{ fire: true, ammo: 1e9, rout: false }];
      if (t === 300) this.say('밤이다. 산줄기에서 피리와 꽹과리 소리가 울린다.');
      if (t === 2400) this.say('중공군이 덕천의 국군 2군단을 세 쪽에서 에워싼다.');
      if (this.rout) return;
      if (t === 4800) { this.say('덕천의 국군 2군단이 무너진다. 유엔군의 오른쪽이 뚫렸다.'); this.routCamp(0); }
      if (t === 5400) { this.aFire = 0.7; this.say('중공군이 군우리 남쪽 고갯길을 막았다.'); }
    }
  };
  G.wallFrac = function () { let a = 0, b = 0; for (const s of this.L.structs) if (s.side === 1 && (s.kind === 'wall' || s.kind === 'gate')) { a += Math.max(0, s.hp); b += s.hp0; } return b ? a / b : 1; };
  G.routCamp = function (k) {
    const L = this.L; this.camp[k].rout = true;
    if (!this.aFlee) { this.aFlee = true; this.F1goal = this.stage === 9 ? this.edgeCells((x, y) => y > L.wh - 8 && x > 560) : this.edgeCells((x, y) => x > 840 && (y > L.wh - 8 || x > L.ww - 8 || y < 6)); this.F[1] = flow(L, this.F1goal, 1); }
    for (let i = 0; i < this.n; i++) if (this.st[i] === 2 && this.tg[i] === k + 2) { this.st[i] = 1; this.fl[i] = 1; this.ty[i] = 0; }
    (L.campPal[k] || []).forEach(id => { const s = L.structs[id]; if (!s.dead) s.hp = Math.min(s.hp, 40); });
  };

  /* ───────── 한 틱 ───────── */
  G.update = function (inp) {
    this.modeT++;
    if (this.mode === 'brief') { if (this.modeT > 20 && (inp.aEdge || inp.ok || inp.tap)) { this.mode = 'play'; this.modeT = 0; this.sfx('ok'); } return; }
    if (this.stop > 0) { this.stop--; this.effects(); return; }
    if (this.mode !== 'play') { this.effects(); this.shake *= 0.86; if (this.mode === 'win' || this.modeT < 240) this.sim(null); return; }
    this.t++;
    this.player(inp);
    this.sim(inp);
    // 승패
    const left = this.eField + this.eRes;
    if (!this.rout && left <= this.eTotal * (this.hqDown ? (this.S.routHq || K.ROUT_HQ) : K.ROUT)) {
      this.rout = true; this.routT = this.t; this.fled += this.eRes; this.eRes = 0; this.say(josa(this.S.foe, '이', '가') + ' 무너져 달아난다.');
      if (!this.S.sea) { this.F[2] = flow(this.L, this.edgeCells(), 0); for (let i = 0; i < this.n; i++) if (this.st[i] && this.sd[i] === 0) { this.fl[i] = 2; if (this.st[i] === 2) { this.st[i] = 1; this.ps[i] = -1; } } }
    }
    if (this.rout && (this.eField <= 0 || this.t - this.routT > 1500)) this.win();
    else if (left <= 0) this.win();
  };
  G.sim = function (inp) {
    const P = this.P, L = this.L;
    if (this.S.sea) { this.ships(); }
    else { if (this.mode === 'play') this.spawnTick(); this.rebuild(); if (L.strait) this.strait(); this.soldiers(); this.entsLand(); if (this.dirty && this.t - this.lastFlow > 45) this.reflow(); }
    this.shots(); this.structTick(); if (this.mode === 'play') this.events(); this.effects();
    if (this.msg && --this.msg.t <= 0) this.msg = null;
    this.shake *= 0.86; if (this.shake < 0.05) this.shake = 0;
    const tx = (P.aim ? P.ax : P.x + Math.cos(P.hd) * (P.off ? 0 : 36)) - VW / 2, ty = (P.aim ? P.ay : P.y + Math.sin(P.hd) * (P.off ? 0 : 24)) - VH / 2;
    this.cam.x += (Math.max(0, Math.min(L.ww - VW, tx)) - this.cam.x) * 0.12; this.cam.y += (Math.max(0, Math.min(L.wh - VH, ty)) - this.cam.y) * 0.12;
  };

  G.keepFrac = function () { return this.keepS ? Math.max(0, this.keepS.hp / this.keepS.hp0) : this.keepE ? Math.max(0, this.keepE.hp / this.keepE.hp0) : 1; };
  G.stats = function () { const run = this.mode === 'win' ? this.eField + this.eRes : 0   /* 이긴 뒤 판에 남은 적은 달아나는 중이다 */, fled = this.fled + run, done = this.kills + this.aKills + fled; return { total: this.eTotal, left: this.eField + this.eRes - run, kills: this.kills, aKills: this.aKills, fled: fled, share: this.eTotal ? this.kills / this.eTotal : 0, ally: this.aAlive, ally0: this.aTotal, ff: this.ff, keep: this.keepFrac(), sec: Math.round(this.t / 60), done: done }; };
  G.text = function () { const P = this.P, s = this.stats(); return { stage: this.stage + 1, name: this.S.name, weapon: this.W.name, mode: this.mode, t: this.t, why: this.why, player: { x: Math.round(P.x), y: Math.round(P.y), aim: P.aim, ax: Math.round(P.ax), ay: Math.round(P.ay), off: P.off, dmg: Math.round(P.dmg), stun: P.stun, am1: P.am1, am2: P.am2, am3: P.am3 }, stats: s, onField: this.eField, reserve: this.eRes, soldiers: this.n, ents: this.ents.length, fx: this.fx.length, rout: this.rout, boats: this.nBoat, landed: this.landed, msg: this.msg ? this.msg.txt : '', wall: Math.round(this.wallFrac() * 100), ev: this.ev }; };
  /* 저장은 싸움을 고른 조건만 남긴다 (전장 · 전투장비 · 시드 · 규모). 불러오면 그 싸움을 처음부터 다시 한다 */
  G.save = function () { return { stage: this.stage, weapon: this.wi, seed: this.seed, scale: this.scale }; };
  Game.load = function (s, o) { if (!s || !DS.STAGES[s.stage] || !DS.WEAPONS[s.weapon]) throw new Error('저장한 싸움의 조건을 읽을 수 없다.'); return new Game(Object.assign({}, o, { stage: s.stage, weapon: s.weapon, seed: s.seed | 0 || 1, scale: Math.max(10, Math.min(100, s.scale | 0 || 100)) })); };

  /* 자동 조종: 출전 준비 화면의 시범과 시험에 쓴다 */
  DS.autoPilot = function (g) {
    const P = g.P, o = { l: false, r: false, u: false, d: false, a: false, b: false, aEdge: g.mode === 'brief', bEdge: false, selEdge: false, spEdge: false, ok: false, tap: null };
    if (g.mode !== 'play') return o; const A = g.apS || (g.apS = { x: P.x, y: P.y, dodge: 0, dd: 0 });
    if (P.ship && P.river) { o.a = true; o.b = g.t % 60 === 30; o.spEdge = g.t % 300 === 150; return o; }      // 강에 들어간 평택함: 선 채로 화면에 표시된 표적을 쏜다
    if (g.L.strait && P.ship) {      // 염하의 함: 조준 상태로 서서, 물을 건너는 배를 먼저 쏘고 배가 없으면 본진과 나루의 무리를 쏜다
      if (!P.aim) { o.selEdge = g.t % 20 === 1; return o; }
      if (!A.b || A.b.dead || A.b.hp <= 0 || A.b.bs !== 1 || g.t % 40 === 0) {
        let best = null, bx = 1e9; for (const e of g.ents) { if (e.dead || e.side !== 0 || !e.wet || e.hp <= 0 || e.bs !== 1) continue; if (e.x < bx) { bx = e.x; best = e; } } A.b = best;
        if (!best && (g.t % 40 === 0 || !A.tg)) { const hq = g.L.hq >= 0 ? g.L.structs[g.L.hq] : null; A.tg = hq && !hq.dead ? [hq.x, hq.y, 99] : g.densest(g.keepS.x, g.keepS.y, 1300, 22); }
      }
      let tx, ty; if (A.b) { tx = A.b.x + A.b.vx * 24; ty = A.b.y + A.b.vy * 24; } else if (A.tg) { tx = A.tg[0]; ty = A.tg[1]; } else return o;
      const dx = tx - P.ax, dy = ty - P.ay, dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 3) { o.l = dx < 0; o.r = dx > 0; } if (Math.abs(dy) > 3) { o.u = dy < 0; o.d = dy > 0; }
      o.a = dist < 11; o.b = true; if (!A.b && A.tg && A.tg[2] >= 14 && A.tg[2] < 99 && dist < 11 && g.t % 160 === 0) o.spEdge = true;
      return o;
    }
    A.fo = false; A.blk = false;
    if (!g.ap || g.t % 40 === 0) {
      let tg = null;
      if (g.S.sea) { let bd = 1e9; const k = g.keepE || P; for (const e of g.ents) { if (e.dead || e.side !== 0) continue; const d = Math.hypot(e.x - k.x, e.y - k.y) + (P.aim ? 0 : Math.hypot(e.x - P.x, e.y - P.y) * 0.5); if (d < bd) { bd = d; tg = [e.x, e.y, 1]; } } }
      else { const clear = P.aim ? (P.w === 'chunmoo' ? 57 : P.w === 'bigyeok' ? 19 : P.off ? 44 : P.shell ? 42 : 26) : P.w === 'k2' ? 26 : 16, kx = g.keepS ? g.keepS.x : P.x, ky = g.keepS ? g.keepS.y : P.y; const nw = P.w === 'chunmoo' || P.w === 'bigyeok'; tg = P.aim ? g.densest(kx, ky, 1300, clear, nw ? clear : 0) : (g.densest(P.x, P.y, 200, clear) || g.densest(kx, ky, 1300, clear)); if (P.w === 'chunmoo' && P.aim) { A.gd = !!P.rl1 || !tg || tg[2] < 8; if (A.gd) tg = g.densest(kx, ky, 1300, 38, 40) || tg || g.densest(kx, ky, 1300, 16, 40); } /* 로켓을 흩을 넓은 자리가 없으면 유도탄으로 성벽 가까운 적을 친다 */ if (g.ev.ss === 1 && g.t % 80 === 0) { let sx = 0, sy = 0, sn = 0; for (let i = 0; i < g.n; i += 7) if (g.st[i] && g.tg[i] === 9) { sx += g.x[i]; sy += g.y[i]; sn++; } if (sn > 20 && sx / sn < 860) tg = [sx / sn + 30, sy / sn]; }
        if (P.w === 'bigyeok') { A.mgm = false; A.back = false; if (!P.aim) { A.back = !!g.densest(kx, ky, 1300, 19, 19); tg = g.densest(P.x, P.y, 110, 0) || g.densest(kx, ky, 1300, 0); } else if (!tg) { tg = g.densest(P.x, P.y, 110, 0) || g.densest(kx, ky, 1300, 0); A.mgm = !!tg; A.dodge = 0; } } }      // 박격포를 떨어뜨릴 자리가 없으면 다가가 기관총으로 성벽에 붙은 적을 쏜다
      g.apClose = false; if ((!tg || (P.w === 'lah' && tg[2] < 14)) && !P.aim && !g.S.sea) { const t2 = g.densest(g.keepS ? g.keepS.x : P.x, g.keepS ? g.keepS.y : P.y, 1300, 0); if (t2 && (!tg || t2[2] > tg[2] * 2)) { tg = t2; g.apClose = true; } }      // 성벽에 붙은 적만 남으면 폭발하는 탄을 아끼고 다가간다
      if (P.w === 'chunho') { if (g.kills !== A.lk) A.nk = 0; else if ((A.nk = (A.nk || 0) + 1) >= 20) { const t3 = g.densest(g.keepS ? g.keepS.x : P.x, g.keepS ? g.keepS.y : P.y, 1300, 16) || g.densest(g.keepS ? g.keepS.x : P.x, g.keepS ? g.keepS.y : P.y, 1300, 0); if (t3) { tg = t3; A.stick = 99; } } }      // 천호가 오래 쏠 곳을 찾지 못하면 가까운 적을 두고 가장 큰 무리로 간다
      if (g.kills !== A.lk) { A.lk = g.kills; A.idle = 0; } else if ((A.idle = (A.idle || 0) + 40) >= 400 && !P.aim && !P.off) { A.idle = 0; A.stick = 99; A.dodge = 90; A.dd = (g.r() * 8) | 0; }      // 한참 성과가 없으면 자리를 옮기고 표적을 다시 고른다
      if (g.S.routHq && P.aim && !g.hqDown && g.L.hq >= 0 && g.eField + g.eRes < g.eTotal * 0.62) { const hq = g.L.structs[g.L.hq]; if (hq && !hq.dead) { tg = [hq.x, hq.y, 99]; if (P.w === 'chunmoo') A.gd = true; } }      // 지휘소를 잃으면 물러나는 적: 수가 줄면 지휘소를 겨눈다
      let held = false;      // 지금 표적이 새로 고른 곳에 크게 뒤지지 않으면 그대로 겨눈다 (두 표적 사이를 오가지 않게)
      if (!P.aim && !g.S.sea && g.ap && g.ap[2] && tg && (A.stick || 0) < 15) { const c = g.cell(g.ap[0], g.ap[1]), gw = g.L.gw, v = g.cE[c] + g.cE[c + 1] + g.cE[c - 1] + g.cE[c + gw] + g.cE[c - gw]; if (v >= tg[2] * 0.8 && g.apClose === !!A.cl) { held = true; A.stick = (A.stick || 0) + 1; g.ap[2] = v; } }
      if (!held) { A.stick = 0; A.cl = g.apClose; g.ap = tg || [P.x, P.y]; }
      if (!P.aim && !P.off) { if (Math.hypot(P.x - A.x, P.y - A.y) < 3 && (P.w === 'k2' ? A.fw > 24 : (Math.hypot(g.ap[0] - P.x, g.ap[1] - P.y) > 60 || A.req > 20))) { A.dodge = 70; A.dd = (g.r() * 8) | 0; } A.x = P.x; A.y = P.y; A.req = 0; A.fw = 0; if (P.w === 'k2' || P.w === 'chunho') g.apField(g.ap[0], g.ap[1]); }
    }
    const tx = g.ap[0], ty = g.ap[1], sx = P.aim ? P.ax : P.x, sy = P.aim ? P.ay : P.y, dx = tx - sx, dy = ty - sy, dist = Math.hypot(dx, dy), near = P.aim ? 6 : P.ship ? 150 : P.w === 'lah' ? 80 : P.w === 'k2' ? 12 : P.w === 'chunho' ? 140 : 60;
    if (A.dodge > 0) { A.dodge--; o.r = DXI[A.dd] > 0; o.l = DXI[A.dd] < 0; o.d = DYI[A.dd] > 0; o.u = DYI[A.dd] < 0; }
    else {
      A.nav = false;
      if ((P.w === 'k2' || P.w === 'chunho') && g.apD && !P.aim) {      // 전차와 천호는 성벽을 돌아가는 길을 따라간다
        const gw = g.L.gw, c = g.cell(P.x, P.y), d0 = g.apD[c];
        if (d0 !== 65535 && (dist > near || d0 * CS > dist * 1.6 + 24)) { let bk = -1, bd = d0, bs = -2; for (let k = 0; k < 8; k++) { const q = c + DXI[k] + DYI[k] * gw, dq = g.apD[q]; if (dq === undefined || dq > bd) continue; const sc = (DXF[k] * dx + DYF[k] * dy) / (dist + 1); if (dq < bd || sc > bs) { bd = dq; bs = sc; bk = k; } } if (bk >= 0 && bd < d0) { A.nav = true; o.r = DXI[bk] > 0; o.l = DXI[bk] < 0; o.d = DYI[bk] > 0; o.u = DYI[bk] < 0; } }
      }
      if (!A.nav) { A.ram = P.w === 'k2' && dist < 40 && dist > 4 && A.idle >= 80; const nr = A.ram ? 6 : near * 0.5; if (Math.abs(dx) > nr) { o.l = dx < 0; o.r = dx > 0; } if (Math.abs(dy) > nr) { o.u = dy < 0; o.d = dy > 0; } }      // 쏴도 줄지 않는 코앞의 적은 궤도로 밟는다
      if (o.l || o.r || o.u || o.d) A.req = (A.req || 0) + 1;
    }
    if (P.aim) { o.a = dist < 14 && !!g.ap[2]; if (P.w === 'chunmoo') { o.b = o.a && (A.gd || g.ap[2] >= 12); o.a = o.a && !A.gd; } o.aEdge = o.a && g.t % 50 === 0; o.spEdge = P.off ? (o.a && g.t % 120 === 0) : (P.w === 'k9' && P.shell === 0 && g.t > 30 && g.t < 34); }
    else {
      const fa = Math.atan2(dy, dx) - P.td, face = Math.abs(Math.atan2(Math.sin(fa), Math.cos(fa))) < (P.w === 'k2' ? Math.max(0.05, Math.min(0.5, 7 / (dist + 1))) : 0.5);      // 전차는 포탑을 잠근 채 쏘므로 가까울수록 넉넉히, 멀수록 꼭 맞춰 겨눈다
      o.a = P.ship ? true : dist < 240 && face && !!g.ap[2] && !A.ram; o.b = P.ship ? true : dist < 150 && face && !!g.ap[2] && !A.ram;
      if (P.w === 'k2' && o.a && g.blocked(P.x + Math.cos(P.td) * 12, P.y + Math.sin(P.td) * 12, P.td, K.K2_RANGE, K.TK.r)) { o.a = false; o.b = dist < 150; if (A.dodge <= 0 && !A.nav) { A.blk = true; const q = Math.atan2(dy, dx) + ((g.t / 400) & 1 ? 1.1 : -1.1), cx = Math.cos(q), cy = Math.sin(q); o.l = cx < -0.38; o.r = cx > 0.38; o.u = cy < -0.38; o.d = cy > 0.38; } }      // 성벽 쪽으로는 쏘지 않고 비켜 돌며 기관총과 궤도로 싸운다
      if (P.ship) { if (g.t % 400 === 200) o.spEdge = true; }
      else if (g.t % 240 === 120) {      // 헬기의 천검은 아군이 다치지 않을 자리에만 쏜다
        if (P.w === 'k2') o.selEdge = !!g.bigTarget(P.x, P.y, 300);
        else { const bt = g.bigTarget(P.x, P.y, 340), dn = bt ? null : g.densest(P.x + Math.cos(P.hd) * 120, P.y + Math.sin(P.hd) * 120, 80), qx = bt ? bt.x : dn ? dn[0] : P.x + Math.cos(P.hd) * 150, qy = bt ? bt.y : dn ? dn[1] : P.y + Math.sin(P.hd) * 150; o.selEdge = (!!bt || (dist < 200 && !g.apClose)) && g.safeAt(qx, qy, K.ATGM.r + 4); }
      }
      if (P.w === 'lah' && A.dodge <= 0) {      // 헬기는 표적에서 조금 떨어져 머리를 돌린 채 쏜다
        o.l = o.r = o.u = o.d = false; o.a = o.b = false;
        const go = (vx, vy) => { if (Math.abs(vx) > 4) { o.l = vx < 0; o.r = vx > 0; } if (Math.abs(vy) > 4) { o.u = vy < 0; o.d = vy > 0; } };
        if (A.ls === 2) { let rx = P.x - tx, ry = P.y - ty; const qx = P.x + rx / (dist + 1) * 70, qy = P.y + ry / (dist + 1) * 70; if (dist < 6 || qx < 20 || qy < 20 || qx > g.L.ww - 20 || qy > g.L.wh - 20) { rx = g.L.ww / 2 - P.x; ry = g.L.wh / 2 - P.y; } go(rx, ry); if (dist > 110 || ++A.lsT > 200) A.ls = 0; }      // 표적 바로 위에서는 물러났다가 돌아선다
        else if (!face || dist > 150) { if (dist < 45) { A.ls = 2; A.lsT = 0; } else go(dx, dy); }      // 다가가며 머리를 돌린다
        else {
          o.a = !!g.ap[2] && g.lineClean(P.x, P.y, P.hd, 150); let ok = !!g.ap[2] && dist > 80 && !g.apClose; if (ok) for (let q = 90; q <= 170; q += 20) if (!g.safeAt(P.x + Math.cos(P.hd) * q, P.y + Math.sin(P.hd) * q, K.RK.r + 4)) { ok = false; break; } o.b = ok;      // 로켓은 떨어질 자리에 아군이 없을 때만
          if (dist < 95) go(-dx, -dy); else if (dist > 130) go(dx, dy);
        }
      } else if (P.w === 'chunho') {      // 천호는 포탑이 겨눈 줄에 아군이 없을 때 쏜다. 무리가 코앞이면 탄막을 흩고, 너무 가깝거나 탄을 싣는 동안에는 물러난다
        const off = Math.atan2(Math.sin(P.ta - P.td), Math.cos(P.ta - P.td)), ok = !!P.tq && Math.abs(off) < 0.25 && (g.lineClean(P.x, P.y, P.td, Math.max(40, P.tz), 12) || g.lineFree(P.x, P.y, P.td, Math.max(40, P.tz))), fan = ok && dist < 130 && g.ap[2] >= 8 && g.lineFree(P.x, P.y, P.td - 0.45, K.CH_FAN) && g.lineFree(P.x, P.y, P.td + 0.45, K.CH_FAN) && g.lineFree(P.x, P.y, P.td - 0.2, K.CH_FAN) && g.lineFree(P.x, P.y, P.td + 0.2, K.CH_FAN);
        o.a = ok && !fan; o.b = fan; o.selEdge = false;
        if (g.t % 4 === 0 || !A.cn) A.cn = g.crowdNear(P.x, P.y, 44);
        if (A.dodge <= 0 && (A.cn[2] >= 3 || (P.rl1 > 0 && dist < 120))) {      // 적이 붙으면 그 반대쪽으로 빠진다. 아군이 서 있거나 막힌 쪽은 피해 가장 가까운 열린 쪽을 고른다
          const fx = A.cn[2] >= 3 ? -A.cn[0] : -dx, fy = A.cn[2] >= 3 ? -A.cn[1] : -dy, fa = Math.atan2(fy, fx); let bk = -1, bs = -9;
          for (let k = 0; k < 8; k++) { const a = Math.atan2(DYI[k], DXI[k]), sc = Math.cos(a - fa); if (sc <= bs || sc < -0.2) continue; const ux = Math.cos(a), uy = Math.sin(a); if (!g.canDrive(P.x + ux * 12, P.y + uy * 12, true) || !g.canDrive(P.x + ux * 26, P.y + uy * 26, true) || !g.lineFree(P.x, P.y, a, 36)) continue; bs = sc; bk = k; }
          o.l = o.r = o.u = o.d = false; if (bk >= 0) { o.r = DXI[bk] > 0; o.l = DXI[bk] < 0; o.d = DYI[bk] > 0; o.u = DYI[bk] < 0; }
        }
      } else if (P.w !== 'ddg' && dist < near && !o.l && !o.r && !o.u && !o.d && !face) { A.fo = true; o.r = dx > 0; o.l = dx < 0; o.d = dy > 0; o.u = dy < 0; }
    }
    if (P.w === 'bigyeok') { const pd = Math.hypot(g.ap[0] - P.x, g.ap[1] - P.y); if (!P.aim) { o.a = o.b = false; o.selEdge = (A.back || pd < 80 || (pd < 112 && A.dodge > 0) || !g.ap[2]) && g.t % 20 === 1; if (o.selEdge) A.dodge = 0; } else if (A.mgm) { o.a = o.aEdge = false; o.b = pd < 116 && Math.hypot(g.ap[0] - P.ax, g.ap[1] - P.ay) < 14; o.selEdge = pd >= 116 && g.t % 20 === 1; } }
    if (P.w === 'chunho' && (o.l || o.r || o.u || o.d)) { const wa = Math.atan2((o.d ? 1 : 0) - (o.u ? 1 : 0), (o.r ? 1 : 0) - (o.l ? 1 : 0)); if (g.lineFree(P.x, P.y, wa, 22)) { if ((A.jam || 0) < 240) A.jam = 0; else if (++A.jam > 300) A.jam = 0; } else if ((A.jam = (A.jam || 0) + 1) < 240) o.l = o.r = o.u = o.d = false; else if (A.jam > 300) A.jam = 0; }      // 천호는 아군이 선 자리로 몰지 않는다. 오래 막히면 잠깐 비집고 나간다
    if (P.w === 'k2') {      // 전차는 가려는 쪽으로 차체를 돌린 뒤 나아간다
      const wx = (o.r ? 1 : 0) - (o.l ? 1 : 0), wy = (o.d ? 1 : 0) - (o.u ? 1 : 0); o.l = o.r = o.u = o.d = false;
      if (wx || wy) { const exact = A.fo || (!A.nav && A.dodge <= 0 && !A.blk); let da = (exact ? Math.atan2(dy, dx) : Math.atan2(wy, wx)) - P.hd; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI; if (da > 0.02) o.r = true; else if (da < -0.02) o.l = true; if (!A.fo && Math.abs(da) < 0.7) { o.u = true; A.fw = (A.fw || 0) + 1; } }
    }
    return o;
  };
  DS.Game = Game;
})();
