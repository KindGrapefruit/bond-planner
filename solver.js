// 여러 학생이 선물 재고 하나를 나눠 쓸 때, 목표 스탯 합(가중치 반영)이 최대가 되도록 배분한다.
// 게임 규칙(랭크별 필요 XP, 성급별 상한, 선택 상자 합성)은 원 사이트 app.js와 같다. (합성은 12/19부터 화면에서 inv.key = 0으로만 넘겨 쓰지 않음. 코드는 남겨 둠)
(function build(root) {
  const BREAKPOINTS = [2, 6, 11, 16, 21, 31, 41];
  const XP_COST = [0, 0, 15, 30, 30, 35, 35, 35, 40, 40, 40, 60, 90, 105, 120, 140, 160, 180, 205, 230, 255, 285, 315, 345, 375, 410, 445, 480, 520, 560, 600, 645, 690, 735, 780, 830, 880, 930, 985, 1040, 1095, 1155, 1215, 1275, 1335, 1400, 1465, 1530, 1600, 1670, 1740];
  const STAR_CAP = { 2: 10, 3: 20, 4: 30, 5: 50 };

  // 7개 구간 값 → 랭크별(2~50) 상승량
  function expandGains(compact) {
    const g = Array(51).fill(0);
    if (!compact) return g;
    let i = 0;
    for (let r = 2; r <= 50; r++) {
      if (i < BREAKPOINTS.length - 1 && r === BREAKPOINTS[i + 1]) i++;
      g[r] = compact[i] || 0;
    }
    return g;
  }

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 학생 한 명의 "추가 XP → 스탯" 곡선
  function makeCurve(st) {
    const rank = Math.max(1, Math.min(50, st.rank | 0));
    const cap = Math.min(50, st.cap);
    const need = [], cum = [], gainAt = [];
    let n = -(st.xp || 0), c = 0;
    for (let r = rank + 1; r <= cap; r++) {
      n += XP_COST[r]; c += st.gain[r] || 0;
      need.push(Math.max(0, n)); cum.push(c); gainAt.push(st.gain[r] || 0);
    }
    // nextG[k]: k번째 문턱 이후 처음으로 스탯이 오르는 문턱 인덱스
    const nextG = Array(need.length + 1).fill(-1);
    for (let k = need.length - 1, j = -1; k >= 0; k--) { if (gainAt[k] > 0) j = k; nextG[k] = j; }
    const full = need.length ? need[need.length - 1] : 0;
    function reached(A) { // 도달한 문턱 수
      let lo = 0, hi = need.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (need[m] <= A) lo = m + 1; else hi = m; }
      return lo;
    }
    return {
      rank, cap, need, cum, full,
      f(A) { const k = reached(A); return k ? cum[k - 1] : 0; },
      // 탐색 안내용: 다음 스탯 문턱까지의 진행도(실제 스탯 아님)
      partial(A) {
        const k = reached(A); if (k >= need.length) return 0;
        const j = nextG[k]; if (j < 0) return 0;
        const base = k ? need[k - 1] : 0, span = need[j] - base;
        return span > 0 ? ((A - base) / span) * (cum[j] - (k ? cum[k - 1] : 0)) : 0;
      },
      finalRank(A) { return rank + reached(A); },
      // 랭크업이 완성된 만큼의 XP (다음 랭크에 못 미친 나머지는 제외)
      used(A) { const k = reached(A); return k ? need[k - 1] : 0; },
      // 다음 랭크까지의 진행: [진행 XP, 필요 XP] (상한이면 [0,1])
      prog(A) { const k = reached(A); if (k >= need.length) return [0, 1]; const base = k ? need[k - 1] : 0; return [A - base, need[k] - base]; },
      leftover(A) { const k = reached(A); return k >= need.length ? Math.max(0, A - full) : A - (k ? need[k - 1] : 0); }
    };
  }

  /*
   input.students: [{ rank, xp, cap, gain[51], w, sr[35], ssr[13] }]
   input.inv: { sr[35], ssr[13], bq120, bq240, box, key }
   opts: { keep: true(스탯에 기여 없는 선물은 남김), ms: 시간 예산, seed }
  */
  function solve(input, opts) {
    opts = Object.assign({ keep: true, ms: 1500, seed: 12345, pw: 0.5, T0: 60, it: 600000 }, opts || {});
    const S = input.students.length, inv = input.inv;
    const UNUSED = S, CRAFT = S + 1, O = S + 2;
    const curves = input.students.map(makeCurve);
    const W = input.students.map(s => (s.w == null ? 1 : +s.w));

    // 선물 종류 목록
    const types = [];
    // ok[s]: 학생 s에게 줄 수 있는지. 일반 선호(SR 20·SSR 120, 기본값)인 선물은 주지 않는다 (호·선호·최애만 투자). 꽃다발은 선호와 무관해 항상 허용
    // 12/22 최고 효율(input.best, 사용자 요청): 목록에서 그 선물을 가장 높게 받는 학생에게만 허용(예: 240 학생이 있으면 180 학생은 불가).
    //   최고값 학생이 상한이라 못 받아도 다음 학생에게 주지 않고 남김(나중에 그 선물을 더 좋아하는 학생이 추가될 수 있으므로 킵). 꽃다발은 모두 같은 값이라 영향 없음
    const bestOk = (xp, base) => {
      const ok = xp.map(v => (base ? v > base : true));
      if (!input.best) return ok;
      const top = Math.max(...xp.filter((v, s) => ok[s]));
      return ok.map((o, s) => o && xp[s] === top);
    };
    const add = (kind, idx, count, xpOf, craft, base) => {
      if (count <= 0) return;
      const xp = input.students.map(xpOf);
      types.push({ kind, idx, count, xp, craft, ok: bestOk(xp, base) });
    };
    // 12/20: input.srBase = 일반 선물 배정 기준(이 값 "초과"만 배정). 20 = 활짝(+40)부터(기본), 40 = 찡긋(+60)부터. 선택 상자에도 같은 기준. 고급 선물은 원래 찡긋(+180)부터라 그대로
    const srBase = input.srBase === 40 ? 40 : 20;
    // 기동석이 없으면(12/19부터 항상) 일반 선물을 합성 재료 칸으로 옮기지 않는다
    (inv.sr || []).forEach((c, i) => add('sr', i, c | 0, s => s.sr[i] || 20, (inv.key | 0) > 0, srBase));
    (inv.ssr || []).forEach((c, i) => add('ssr', i, c | 0, s => s.ssr[i] || 120, false, 120));
    add('bq120', 0, inv.bq120 | 0, () => 120, false, 0);
    add('bq240', 0, inv.bq240 | 0, () => 240, false, 0);
    const boxXp = s => Math.max(20, ...s.sr.map(v => v || 20));
    const invBox = inv.box | 0, keys = inv.key | 0;
    const craftable = keys > 0 && types.some(t => t.craft);
    let BOX = -1;
    // 상자 칸에는 합성으로 만들 수 있는 최대치(기동석 수)까지 미리 넣어 두고, 실제 배정은 boxCap()으로 제한한다
    if (invBox > 0 || craftable) { BOX = types.length; const bx = input.students.map(boxXp); types.push({ kind: 'box', idx: 0, count: invBox + (craftable ? keys : 0), xp: bx, craft: false, ok: bestOk(bx, srBase) }); }
    const G = types.length;

    // cnt[g*O + o]
    const cnt = new Int32Array(G * O);
    const A = new Float64Array(S); // 학생별 추가 XP
    let M = 0, boxesAssigned = 0;
    const boxCap = () => invBox + Math.min(keys, M >> 1);
    let PW = opts.pw;
    // 목표: 선물 효율 우선. 1순위는 상한(스탯이 오르는 랭크 50·성급 상한)까지 실제로 들어간 XP 합,
    // 스탯 상승은 같은 XP일 때만 따지도록 아주 작은 비중(EPS)으로 더한다. (선물 XP 차이는 최소 20, 스탯 합 × EPS는 20보다 훨씬 작음)
    const EPS = 1e-3;
    // 우선순위 학생(pri): 이 학생들에게 들어간 XP를 최우선으로 채운다(랭크 50·성급 상한까지). 우선 학생끼리는 다시 XP 효율로 경쟁.
    // 가중치 PRI는 전체 XP 합이 바뀌는 폭보다 커야 한다 (선물 XP 차이 최소 20 × 1e4 > 보유 선물 XP 총합)
    const PRI = 1e4;
    const PW_S = input.students.map(s => (s.pri ? 1 + PRI : 1));
    const PRI_SET = {}; input.students.forEach((s, i) => { if (s.pri) PRI_SET[i] = 1; });
    // XP는 랭크업이 완성된 만큼만 센다(다음 랭크에 못 미친 나머지 XP는 효율로 치지 않음 → 그 선물은 남기거나 다른 학생에게)
    const xpIn = (s, a) => PW_S[s] * curves[s].used(a);
    const scoreOf = (s, a) => {
      const c = curves[s];
      // 탐색 안내용: 다음 랭크까지의 진행분을 볼록하게(진행² / 필요 × 0.6) 쳐서, 나눠 주기보다 한 학생에게 몰아 랭크업을 완성하는 쪽으로 이끈다 (실제 평가 trueOf에는 없음)
      const [pp, sp] = c.prog(a);
      // 우선 가중치(PRI)는 여기 곱하지 않는다: 곱하면 랭크를 끝내 못 올리는 우선 학생에게 선물이 몰려 다른 학생의 랭크업까지 막힘
      const prog = (s in PRI_SET ? 1.2 : 1) * 0.6 * pp * pp / sp;
      return xpIn(s, a) + prog + EPS * W[s] * (c.f(a) + PW * c.partial(a)) - 1e-7 * Math.max(0, a - c.full);
    };
    const trueOf = (s, a) => xpIn(s, a) + EPS * W[s] * curves[s].f(a);

    function reset() {
      cnt.fill(0); A.fill(0); M = 0; boxesAssigned = 0;
      for (let g = 0; g < G; g++) cnt[g * O + UNUSED] = types[g].count;
    }
    function put(g, o, k) { // 미사용 → o 로 k개 (초기화용)
      cnt[g * O + UNUSED] -= k; cnt[g * O + o] += k;
      if (o < S) { A[o] += k * types[g].xp[o]; if (g === BOX) boxesAssigned += k; }
      else if (o === CRAFT) M += k;
    }

    // 초기해: 학생이 아직 필요로 하는 XP 안에서, 다른 학생보다 상대적으로 더 쳐주는 선물부터 준다
    function greedyInit(r) {
      reset();
      const order = [];
      for (let g = 0; g < G; g++) if (g !== BOX) order.push(g);
      for (let guard = 0; guard < 100000; guard++) {
        let best = -1, bg = -1, bs = -1;
        for (const g of order) {
          if (cnt[g * O + UNUSED] <= 0) continue;
          const t = types[g];
          let maxO = 0; for (let s = 0; s < S; s++) maxO = Math.max(maxO, t.xp[s]);
          for (let s = 0; s < S; s++) {
            if (!t.ok[s]) continue;
            const needLeft = curves[s].full - A[s]; if (needLeft <= 0 || W[s] <= 0) continue;
            const v = (Math.min(t.xp[s], needLeft) * W[s] * (r ? 0.7 + 0.6 * r() : 1) + (t.xp[s] - maxO) * 0.5) * (s in PRI_SET ? 1.5 : 1); // 초기해는 우선 학생을 약간만 앞세움(실제 우선 처리는 trueOf)
            if (v > best) { best = v; bg = g; bs = s; }
          }
        }
        if (bg < 0) break;
        put(bg, bs, 1);
      }
    }

    function snapshot() { return { cnt: cnt.slice(), A: A.slice(), M, boxesAssigned }; }
    function restore(sn) { cnt.set(sn.cnt); A.set(sn.A); M = sn.M; boxesAssigned = sn.boxesAssigned; }
    function total(fn) { let v = 0; for (let s = 0; s < S; s++) v += fn(s, A[s]); return v; }

    const r = rng(opts.seed);
    const t0 = Date.now();
    let best = null, bestTrue = -1, bestScore = -Infinity;
    // 시간 예산 안에서 재시작을 반복한다 (최소 6회)
    for (let rs = 0; rs < 400; rs++) {
      if (rs === 0) greedyInit(null); else if (rs % 2) greedyInit(r); else reset();
      let score = total(scoreOf);
      const iters = opts.it + 100000 * S;
      let T = opts.T0;
      const Tend = 0.01, decay = Math.pow(Tend / T, 1 / iters);
      for (let it = 0; it < iters; it++, T *= decay) {
        const g = (r() * G) | 0, t = types[g], base = g * O;
        if (r() < 0.75) {
          // 이동: o1 → o2 로 k개
          const o1 = (r() * O) | 0, have = cnt[base + o1]; if (have <= 0) continue;
          let o2 = (r() * (O - 1)) | 0; if (o2 >= o1) o2++;
          if (o2 === CRAFT && !t.craft) continue;
          if (o2 < S && !t.ok[o2]) continue;
          const k = Math.min(have, r() < 0.7 ? 1 : 1 + ((r() * 4) | 0));
          // 합성 재료/상자 제약
          let nM = M, nB = boxesAssigned;
          if (o1 === CRAFT) nM -= k; if (o2 === CRAFT) nM += k;
          if (g === BOX) { if (o1 < S) nB -= k; if (o2 < S) nB += k; }
          if (nB > invBox + Math.min(keys, nM >> 1)) continue;
          let d = 0, a1 = 0, a2 = 0;
          if (o1 < S) { a1 = A[o1] - k * t.xp[o1]; d += scoreOf(o1, a1) - scoreOf(o1, A[o1]); }
          if (o2 < S) { a2 = A[o2] + k * t.xp[o2]; d += scoreOf(o2, a2) - scoreOf(o2, A[o2]); }
          if (d >= 0 || r() < Math.exp(d / T)) {
            cnt[base + o1] -= k; cnt[base + o2] += k;
            if (o1 < S) A[o1] = a1; if (o2 < S) A[o2] = a2;
            M = nM; boxesAssigned = nB; score += d;
          } else continue;
        } else {
          // 교환: s1의 g k1개 ↔ s2의 g2 k2개 (예: 40짜리 1개 ↔ 20짜리 2개)
          if (S < 2) continue;
          const s1 = (r() * S) | 0; let s2 = (r() * (S - 1)) | 0; if (s2 >= s1) s2++;
          const g2 = (r() * G) | 0; if (g2 === g) continue;
          const k1 = r() < 0.6 ? 1 : 1 + ((r() * 3) | 0), k2 = r() < 0.6 ? 1 : 1 + ((r() * 3) | 0);
          if (cnt[base + s1] < k1 || cnt[g2 * O + s2] < k2) continue;
          const t2 = types[g2];
          if (!t.ok[s2] || !t2.ok[s1]) continue;
          const a1 = A[s1] - k1 * t.xp[s1] + k2 * t2.xp[s1], a2 = A[s2] - k2 * t2.xp[s2] + k1 * t.xp[s2];
          const d = scoreOf(s1, a1) - scoreOf(s1, A[s1]) + scoreOf(s2, a2) - scoreOf(s2, A[s2]);
          if (d >= 0 || r() < Math.exp(d / T)) {
            cnt[base + s1] -= k1; cnt[base + s2] += k1; cnt[g2 * O + s2] -= k2; cnt[g2 * O + s1] += k2;
            A[s1] = a1; A[s2] = a2; score += d;
          } else continue;
        }
        const tv = total(trueOf);
        if (tv > bestTrue + 1e-9 || (Math.abs(tv - bestTrue) <= 1e-9 && score > bestScore)) {
          bestTrue = tv; bestScore = score; best = snapshot();
        }
      }
      const tv = total(trueOf);
      if (!best || tv > bestTrue + 1e-9) { bestTrue = tv; bestScore = score; best = snapshot(); }
      if (Date.now() - t0 > opts.ms && rs >= 3) break;
    }
    restore(best);

    // 마무리: 한 개 이동·1:1 교환 중 개선되는 것이 없을 때까지 전부 시도
    {
      const key = () => [total(trueOf), total(scoreOf)];
      const better = (a, b) => a[0] > b[0] + 1e-9 || (Math.abs(a[0] - b[0]) <= 1e-9 && a[1] > b[1] + 1e-9);
      let cur = key(), improved = true, guard = 0;
      const apply = (g, o1, o2, sign) => { // sign=1 이동, -1 되돌리기
        const t = types[g];
        const [from, to] = sign > 0 ? [o1, o2] : [o2, o1];
        cnt[g * O + from]--; cnt[g * O + to]++;
        if (from < S) A[from] -= t.xp[from]; if (to < S) A[to] += t.xp[to];
        if (from === CRAFT) M--; if (to === CRAFT) M++;
        if (g === BOX) { if (from < S) boxesAssigned--; if (to < S) boxesAssigned++; }
      };
      while (improved && guard++ < 200) {
        improved = false;
        for (let g = 0; g < G; g++) for (let o1 = 0; o1 < O; o1++) {
          if (cnt[g * O + o1] <= 0) continue;
          for (let o2 = 0; o2 < O; o2++) {
            if (o2 === o1 || (o2 === CRAFT && !types[g].craft) || (o2 < S && !types[g].ok[o2]) || cnt[g * O + o1] <= 0) continue;
            apply(g, o1, o2, 1);
            const k = key();
            if (boxesAssigned <= boxCap() && better(k, cur)) { cur = k; improved = true; }
            else apply(g, o1, o2, -1);
          }
        }
        for (let s1 = 0; s1 < S; s1++) for (let s2 = 0; s2 < S; s2++) {
          if (s1 === s2) continue;
          for (let g1 = 0; g1 < G; g1++) {
            if (cnt[g1 * O + s1] <= 0) continue;
            for (let g2 = 0; g2 < G; g2++) {
              if (g2 === g1 || cnt[g2 * O + s2] <= 0 || cnt[g1 * O + s1] <= 0 || !types[g1].ok[s2] || !types[g2].ok[s1]) continue;
              apply(g1, s1, s2, 1); apply(g2, s2, s1, 1);
              const k = key();
              if (better(k, cur)) { cur = k; improved = true; }
              else { apply(g2, s2, s1, -1); apply(g1, s1, s2, -1); }
            }
          }
        }
      }
    }

    // 스탯에 기여하지 않는 선물은 되돌린다 (값비싼 것부터 시도)
    // 랭크를 올리지 못하는 선물은 되돌린다 (항상 켬: 사용자 요청. 예전 opts.keep은 "스탯이 안 오르는 선물"을 기준으로 했음)
    {
      for (let s = 0; s < S; s++) {
        const order = [];
        for (let g = 0; g < G; g++) if (cnt[g * O + s] > 0) order.push(g);
        order.sort((x, y) => types[y].xp[s] - types[x].xp[s]);
        const f0 = curves[s].finalRank(A[s]);
        let changed = true;
        while (changed) {
          changed = false;
          for (const g of order) {
            while (cnt[g * O + s] > 0 && curves[s].finalRank(A[s] - types[g].xp[s]) >= f0) {
              cnt[g * O + s]--; cnt[g * O + UNUSED]++; A[s] -= types[g].xp[s];
              if (g === BOX) boxesAssigned--;
              changed = true;
            }
          }
        }
      }
    }
    // 합성 재료는 필요한 상자 수만큼만 (다른 학생 선호가 낮은 재료를 남김)
    const crafted = Math.max(0, boxesAssigned - invBox);
    let needMat = crafted * 2;
    const mats = [];
    for (let g = 0; g < G; g++) if (cnt[g * O + CRAFT] > 0) mats.push(g);
    mats.sort((x, y) => Math.max(...types[y].xp) - Math.max(...types[x].xp)); // 선호가 높은 재료부터 반환
    for (const g of mats) {
      while (M > needMat && cnt[g * O + CRAFT] > 0) { cnt[g * O + CRAFT]--; cnt[g * O + UNUSED]++; M--; }
    }

    // 결과 정리
    const res = {
      total: 0,
      students: input.students.map((st, s) => {
        const c = curves[s], gifts = [];
        for (let g = 0; g < G; g++) { const k = cnt[g * O + s]; if (k > 0) gifts.push({ kind: types[g].kind, idx: types[g].idx, n: k, xp: types[g].xp[s] }); }
        gifts.sort((a, b) => b.xp * b.n - a.xp * a.n);
        const gain = c.f(A[s]);
        // 12/27: 받은 선물이 없는 이유(결과 카드 문구). cap = 이미 상한, none = 기준에 맞는 보유 선물이 없음, short = 있지만 다 줘도 랭크업에 모자람, low = 다른 학생에게 먼저 감
        const avail = types.reduce((a, t) => a + (t.ok[s] ? t.count * t.xp[s] : 0), 0);
        const why = gifts.length ? '' : !c.need.length ? 'cap' : !avail ? 'none' : avail < c.need[0] ? 'short' : 'low';
        return { why, from: c.rank, to: c.finalRank(A[s]), cap: c.cap, gain, wgain: gain * W[s], xpAdded: A[s], leftover: c.leftover(A[s]), gifts };
      }),
      crafted, keysUsed: crafted,
      materials: [], unused: []
    };
    res.total = res.students.reduce((a, s) => a + s.gain, 0);
    res.wtotal = res.students.reduce((a, s) => a + s.wgain, 0);
    res.xpUsed = res.students.reduce((a, s, i) => a + curves[i].used(s.xpAdded), 0);
    res.key = total(trueOf); // 여러 번 풀었을 때 고르는 기준 (XP 우선, 같으면 스탯)
    for (let g = 0; g < G; g++) {
      const t = types[g];
      if (cnt[g * O + CRAFT] > 0) res.materials.push({ kind: t.kind, idx: t.idx, n: cnt[g * O + CRAFT] });
      if (cnt[g * O + UNUSED] > 0 && g !== BOX) res.unused.push({ kind: t.kind, idx: t.idx, n: cnt[g * O + UNUSED] });
    }
    const boxLeft = invBox - Math.min(invBox, boxesAssigned);
    if (boxLeft > 0) res.unused.push({ kind: 'box', idx: 0, n: boxLeft });
    return res;
  }

  root.BondSolver = { solve, expandGains, makeCurve, XP_COST, STAR_CAP, BREAKPOINTS };
  root.BondSolver.src = '(' + build + ')(globalThis);'; // 12/26: worker.js를 못 여는 환경(파일로 바로 열기)에서 워커를 만들 때 씀
})(typeof window !== 'undefined' ? window : globalThis);
