// ◇ inventory_scanner/scan.js : 캡처 이미지 분석 엔진
// v0.2: 2단계 — 아이템 리스트 패널·칸 그리드 검출, 칸 정규화, 수량 판독(글자 틀 빔 탐색), 배경 등급, 캡처 합치기.
//   사용: r = BAScan.analyzeImage(ImageData) → BAScan.mergeShots([r, ...]) → 묶음별 items(행·열·등급·수량·썸네일).
// v0.3: 3단계 — 아이콘 → 선물 판정(icons.js 기준 묶음, 선물 아니면 null). items에 key(BondPlanner 키)·id(SchaleDB)·name.
//   기준 관찰(샘플 4:3 1850×1388, 16:9 1282×752):
//   - 패널 안쪽 바탕색은 비율과 무관하게 (195,209,211).
//   - 칸은 평행사변형(아래로 갈수록 왼쪽으로 기움, 기울기 ≈ 0.165), 5열.
//   - 스크롤은 행 단위로 맞춰지지 않음 → 위·아래 잘린 행은 partial로 표시.
// v0.4: 첫 실사용 캡처 반영 — 행 간격·칸 높이를 모든 행 쌍(Theil–Sen)·경계 중앙값으로 맞춤(3~4px 어긋나 수량 오독 36칸 → 0),
//   합치기에서 안 잘린 칸의 "선물 아님" 판정도 표로 셈(잘린 칸 오인식이 이기던 문제).
//   위가 많이 잘려 칸이 빠진 행도 칸 수 비교에서 예외(보조 스크립트 28장이 2묶음으로 나뉘던 문제).
//   선물 랜덤 상자(rbox) 구분: 선택 상자로 판정된 칸의 꼬리표("?" / "✓")를 틀로 비교.
// v0.5: 칸을 잘라낸 위치가 1~3px 어긋나 그림 점수만 모자란 칸(주로 5열, 예: 체리로즈 립글로즈 0.734)은 위치를 조금씩 옮겨 다시 비교.
//   이미 그 선물로 판정된 칸을 "확실"로 올리기만 하고, 새로 선물로 판정하지는 않음.
// v0.6: 위가 잘린 행이 패널 경계에서 1px 떨어져 "온전한 행"으로 잡히면 칸 높이·행 간격이 통째로 틀리던 문제(실사용 16:9, 간격 153.7 → 115.3,
//   화면 하나가 앞뒤와 안 이어짐). 칸 높이를 목록 폭에서 짐작해(폭 / 5.68) 비슷한 행만 기준으로 씀.
// v0.10: 「아이템」 제목이 왼쪽으로 옮겨진 화면(12-24 사용자 화면, 폭 800 기준 약 9px)을 아이템 화면이 아니라고 하던 문제 — 제목을 찾는 가로 범위를 62~116 → 44~120으로.
// v0.9: 위가 거의 다 잘려 등급 띠가 한 줄만 남은 행에서, 패널 경계와 섞인 색을 회색으로 읽어 앞뒤 캡처가 안 이어지던 문제 — 띠가 세 줄 이상 보일 때만 등급을 정함(cellTier).
//   아래가 잘린 칸의 그림을 다른 선물로 잘못 읽어도 연결을 끊지 않음(rowKeyMatch, 맞을 때만 근거로 셈).
// v0.8: 아이템 화면인지 왼쪽 위 「아이템」 제목으로 확인(titleSeen) — 공유한 창이 맞는지 스캔 전에 검사.
// v0.7: 스크롤 막대 판독(readBar) — 맨 위·맨 아래인지. 자동 스캔이 끝을 바로 알아보는 데 씀(예전: 7초 동안 새 캡처가 없으면 끝).
'use strict';
(function (root) {

const PANEL_BG = [195, 209, 211];
const BG_TOL   = 18;     // |dR|+|dG|+|dB| 이하면 패널 바탕
const COLS     = 5;
const SKEW     = 0.165;  // 칸 기울기 (세로 1px당 가로 이동)
const H_PITCH_Y = 1.047; // 행 간격 / 칸 높이 (온전한 행이 1개뿐일 때 대체값)
const W_CELL_H  = 5.68;  // 칸이 놓이는 폭 / 칸 높이 (v0.6. 캡처 101장, 4:3·16:9 네 가지 크기에서 5.62~5.75)
const H_PITCH_X = 1.122; // 열 간격 / 칸 높이 (경계 피크가 부족할 때 대체값)

function bgMask(img) {
  const { width: w, height: h, data: d } = img;
  const m = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < m.length; i++, p += 4) {
    if (Math.abs(d[p] - PANEL_BG[0]) + Math.abs(d[p+1] - PANEL_BG[1]) + Math.abs(d[p+2] - PANEL_BG[2]) <= BG_TOL) m[i] = 1;
  }
  return m;
}

// 열마다 가장 긴 세로 바탕 구간. 패널 왼쪽 여백 열은 패널 안쪽 높이 전체가 바탕이다.
// gap: 이 길이 이하의 끊김은 이어진 것으로 봄 (게임 커서가 여백을 가리는 경우, 샘플 06)
function longestRuns(m, w, h, gap) {
  const len = new Int32Array(w), top = new Int32Array(w);
  for (let x = 0; x < w; x++) {
    let best = 0, bestTop = 0, start = -1, lastOn = -1;
    for (let y = 0; y < h; y++) {
      if (!m[y * w + x]) continue;
      if (start < 0 || y - lastOn - 1 > (gap || 0)) start = y;
      lastOn = y;
      if (y - start + 1 > best) { best = y - start + 1; bestTop = start; }
    }
    len[x] = best; top[x] = bestTop;
  }
  return { len, top };
}

function median(a) { const s = [...a].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : 0; }

// 연속 구간 묶기: pred(i)가 참인 [s,e] 목록
function runsOf(n, pred) {
  const out = []; let s = -1;
  for (let i = 0; i <= n; i++) {
    const on = i < n && pred(i);
    if (on && s < 0) s = i;
    if (!on && s >= 0) { out.push([s, i - 1]); s = -1; }
  }
  return out;
}

function detectGrid(img) {
  const { width: w, height: h } = img;
  const m = bgMask(img);
  // 1) 패널 안쪽 세로 범위: 긴 세로 바탕 구간을 가진 열들(왼쪽 여백 / 칸 오른쪽 여백 / 스크롤바 오른쪽)
  //    끊김 없는 가장 긴 열들로 패널 위아래(t,b)를 정하고, 그 범위에서 바탕 비율 85% 이상인 열을 여백으로 본다.
  //    (커서가 여백 일부를 가려도 비율로는 통과 — 샘플 06. 칸 사이 틈은 기울어 있어 세로줄 비율이 낮음)
  const R = longestRuns(m, w, h, 0);
  let maxRun = 0; for (let x = 0; x < w; x++) if (R.len[x] > maxRun) maxRun = R.len[x];
  if (maxRun < h * 0.25) return { ok: false, why: '패널 여백을 찾지 못함' };
  const strong = [];
  for (let x = 0; x < w; x++) if (R.len[x] >= maxRun * 0.97) strong.push(x);
  const t = median(strong.map(x => R.top[x]));
  const b = t + median(strong.map(x => R.len[x])) - 1;
  const colFrac = new Float32Array(w);
  for (let x = 0; x < w; x++) { let c = 0; for (let y = t; y <= b; y++) c += m[y * w + x]; colFrac[x] = c / (b - t + 1); }
  const margins = runsOf(w, x => colFrac[x] >= 0.85);
  if (margins.length < 2) return { ok: false, why: '패널 좌우 여백을 찾지 못함' };
  const left = margins[0], right = margins[1];
  const L = left[1] + 1, Rr = right[0] - 1;          // 칸이 놓이는 가로 범위
  if (Rr - L < w * 0.2) return { ok: false, why: '패널 폭이 너무 좁음' };

  // 2) 행: 첫 열 부근(행은 왼쪽부터 채워지므로 마지막 행도 첫 칸은 있음)에서
  //    가로줄마다 바탕 비율 → 낮은 구간 = 칸 행
  const x1 = L + Math.round((Rr - L) * 0.2);
  const rowFrac = new Float32Array(b - t + 1);
  for (let y = t; y <= b; y++) {
    let c = 0; for (let x = L; x <= x1; x++) c += m[y * w + x];
    rowFrac[y - t] = c / (x1 - L + 1);
  }
  const bands = runsOf(rowFrac.length, i => rowFrac[i] < 0.45).map(([s, e]) => ({ y0: s + t, y1: e + t }));
  // 칸 사이 틈은 비어 있지만 마지막 행 오른쪽이 비면 비율이 올라감 → 너무 얇은 띠는 버림
  // v0.6: 짐작한 높이와 10% 안쪽인 띠만 온전한 행으로 봄(예전: 패널 경계에 안 닿은 띠 전부의 중앙값)
  const estH = (Rr - L) / W_CELL_H;
  const fullH = median(bands.map(r => r.y1 - r.y0 + 1).filter(n => Math.abs(n - estH) <= estH * 0.1));
  const rows = bands
    .filter(r => r.y1 - r.y0 + 1 >= Math.max(6, (fullH || 0) * 0.15))
    .map(r => ({ ...r, partial: !fullH || (r.y1 - r.y0 + 1) < fullH * 0.93 }));

  if (!fullH) return { ok: false, why: '온전한 행이 없음' };

  // 2-1) 행 위치를 등간격으로 맞춤. 아이콘이 칸 밖으로 삐져나오거나 선택 테두리 때문에 띠 경계가 몇 px 흔들림.
  //      행 간격 ≈ 칸 높이 × 1.047 (4:3·16:9 실측)
  const full = rows.filter(r => !r.partial);
  // v0.4: 이웃 행 차이의 중앙값(정수 px)은 1px 오차가 아래로 누적되고, 띠 높이 중앙값은 선택 테두리·아이콘에 흔들림.
  //       실제 화면 공유 캡처(02·03)에서 칸이 3~4px 어긋나 수량 글자가 판독 줄 밖으로 나가 오독 36칸.
  //       → 행 번호를 붙여 모든 쌍의 기울기 중앙값(Theil–Sen, 위·아래 경계 모두)으로 간격,
  //         위 경계·아래 경계를 각각 중앙값으로 맞춰 위치와 칸 높이를 정함.
  let pY = H_PITCH_Y * fullH, offY, cellH = fullH;
  if (full.length >= 2) {
    const k0 = full.map(r => Math.round((r.y0 - full[0].y0) / pY));
    const sl = [];
    for (let i = 0; i < full.length; i++) for (let j = i + 1; j < full.length; j++) if (k0[j] > k0[i])
      sl.push((full[j].y0 - full[i].y0) / (k0[j] - k0[i]), (full[j].y1 - full[i].y1) / (k0[j] - k0[i]));
    if (sl.length) { const p = median(sl); if (Math.abs(p - pY) <= pY * 0.05) pY = p; }
  }
  {
    const k = full.map(r => Math.round((r.y0 - full[0].y0) / pY));
    const top = median(full.map((r, i) => r.y0 - k[i] * pY)), bot = median(full.map((r, i) => r.y1 - k[i] * pY));
    if (full.length >= 2) cellH = Math.round(bot - top + 1);
    offY = ((top % pY) + pY) % pY;
  }

  // 3) 열: 기울기를 보정한 세로 투영(u = x + skew·(y − 행 중심))에서 바탕이 많은 곳 = 칸 경계
  const skew = SKEW;
  const prof = new Float32Array(w);
  let profRows = 0;
  for (const r of full) {
    const yc = (r.y0 + r.y1) / 2;
    for (let y = r.y0; y <= r.y1; y++) {
      const off = skew * (y - yc);
      for (let x = Math.max(0, L - 20); x <= Math.min(w - 1, Rr + 20); x++) {
        if (!m[y * w + x]) continue;
        const u = Math.round(x + off);
        if (u >= 0 && u < w) prof[u]++;
      }
      profRows++;
    }
  }
  // 경계 후보 = 높이의 40% 이상이 바탕인 극대점
  const peaks = [];
  for (let u = 1; u < w - 1; u++) {
    const v = prof[u] / profRows;
    if (v >= 0.4 && prof[u] >= prof[u-1] && prof[u] > prof[u+1]) peaks.push(u);
  }
  let pX = H_PITCH_X * cellH;
  if (peaks.length >= 3) {
    const dif = [];
    for (let i = 1; i < peaks.length; i++) { const k = Math.round((peaks[i] - peaks[i-1]) / pX); if (k >= 1) dif.push((peaks[i] - peaks[i-1]) / k); }
    if (dif.length) pX = median(dif);
  }
  // 왼쪽 경계 = 첫 피크를 기준으로, 피크들이 가장 잘 맞는 오프셋
  const offX = median(peaks.map(u => u - Math.round((u - peaks[0]) / pX) * pX));
  const gapX = Math.max(2, Math.round(pX * 0.035));

  // 4) 칸 만들기: 패널 안의 모든 행 자리 × 5열
  const cells = [];
  const kFirst = Math.floor((t - offY - cellH) / pY) + 1, kLast = Math.floor((b - offY) / pY);
  for (let k = kFirst; k <= kLast; k++) {
    const y0 = Math.round(offY + k * pY), y1 = y0 + cellH - 1;
    const cy0 = Math.max(y0, t), cy1 = Math.min(y1, b);
    if (cy1 - cy0 < cellH * 0.15) continue;
    const partial = (y0 < t - 2) || (y1 > b + 2);
    const yc = (y0 + y1) / 2;
    for (let c = 0; c < COLS; c++) {
      const u0 = offX + c * pX + gapX, u1 = offX + (c + 1) * pX - gapX;
      const xAt = (u, y) => u - skew * (y - yc);
      const poly = [[xAt(u0, cy0), cy0], [xAt(u1, cy0), cy0], [xAt(u1, cy1), cy1], [xAt(u0, cy1), cy1]];
      // 빈 칸(마지막 행의 남는 자리) 판정: 칸 가운데 영역이 거의 바탕색이면 빈 칸
      const fill = 1 - maskFrac(m, w, xAt((u0 + u1) / 2, yc) - pX * 0.25, Math.max(cy0, yc - cellH * 0.25),
                                    xAt((u0 + u1) / 2, yc) + pX * 0.25, Math.min(cy1, yc + cellH * 0.25));
      if (fill < 0.5) continue;
      cells.push({ row: k, col: c, y0, y1, yc, u0, u1, partial, poly,
                   box: { x0: Math.floor(xAt(u0, y1)), y0, x1: Math.ceil(xAt(u1, y0)), y1 } });
    }
  }
  return { ok: true, w, h, panel: { L, R: Rr, t, b }, bar: readBar(img, Rr, t, b), rows, fullH, cellH, pX, pY, offX, offY, skew, peaks, cells, prof, mask: m };
}

// v0.8: 왼쪽 위 「아이템」 제목(사용자 제안). 제목은 화면 폭에 비례한 자리에 있어(폭 800 기준 x 65, y 6 + 제목 표시줄), 폭 800으로 줄인 회색 띠에서
//   틀(48×18, 0~z = 0~255, 캡처 3장 평균)과 상관을 구함. 캡처 68장(4:3·16:9, 필터 창에 가려 어두운 것 포함) 0.88~0.96,
//   학생 목록 0.31, 게임이 아닌 화면 246장 최고 0.34, 비슷한 글꼴로 그린 다른 메뉴 이름(장비·이벤트 등) 최고 0.45.
//   한국어 판에서만 맞음. img는 위쪽 폭 × 0.08만 있어도 됨.
const TITLE_MIN = 0.70, TITLE_W = 48, TITLE_H = 18, TITLE_X = 44, TITLE_SW = 76, TITLE_SH = 64;
const TITLE_T = Float32Array.from("yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyxwxyyyyyyyyyyyyywwyxxxxxxxyxuvxuuxyyyyyyvsruxyywidnyyyywsruxyyysfftleeeeenypcitedsyyyywkbaacjtyve9myyxlcaabhsxyrbbsh9chhhqyoahtcbsyyyxk9ahke9ivve9myyl9agkd9ftzrbbsh9lxxxvme9htcbsyyytdalxyobarve9myvc9ixyrc9nyrbbsh9ceegrca9htcbsyyypbcuyyvd9lve9mxq9asyyyh9hyrbbsh9beegvrlahtcbsyyynbdwyyxd9jve9bbb9buyyyk9fyrbbsh9kwxwvvoahtcbsyyyocctyywc9lve9add9aryyyh9hyrbbsj9beddbjoahtcbsyyyse9lwyp9arwe9kvtd9jwysb9nyrbbttifefgjqoahtcbsyyyxjaahhb9hxwe9myyma9ghb9evzrbbtyyyyxyyytnqvoowyyyyvkc99biwywe9myywkc99afvyyrbbtyyxniiiiiiiiinxyyyyyxtppsyyywe9myyyxuqpswyyyrbbtyywe999999999cuyyyyyyyyyyyyywe9myyyyyyyyyyyzrbbtzywe9jrrrrrk9cuyyyyyyyyyyyyzwe9myyyyyyyyyyyyrbbtzzwe9nzzzzyn9dvzyyyyyyyyyzzzwfboyyyyyyyyyyyzrcduzzwe9goooooh9evzyyyyyyyyyyyyytsxyzzzzzzzzzzzwstyzzxh999999999fwzyyyyyyyyyzzyzzzzzzzzzzzzzzzzzzzzzzywqnnnnnnnntyz", c => parseInt(c, 36));
function titleSeen(img) {
  const { width: w, height: h, data: d } = img, k = w / 800, s = new Float32Array(TITLE_SW * TITLE_SH).fill(255), n = TITLE_W * TITLE_H;
  for (let y = 0; y < TITLE_SH; y++) for (let x = 0; x < TITLE_SW; x++) {
    const xa = Math.floor((TITLE_X + x) * k), xb = Math.max(xa + 1, Math.floor((TITLE_X + x + 1) * k));
    const ya = Math.floor(y * k), yb = Math.max(ya + 1, Math.floor((y + 1) * k));
    let v = 0, c = 0;
    for (let yy = ya; yy < yb && yy < h; yy++) for (let xx = xa; xx < xb && xx < w; xx++) { const p = (yy * w + xx) * 4; v += 0.299 * d[p] + 0.587 * d[p+1] + 0.114 * d[p+2]; c++; }
    if (c) s[y * TITLE_SW + x] = v / c;
  }
  let sb = 0, sbb = 0, best = -1;
  for (const b of TITLE_T) { sb += b; sbb += b * b; }
  const vb = sbb - sb * sb / n;
  for (let y = 0; y + TITLE_H <= TITLE_SH; y++) for (let x = 0; x + TITLE_W <= TITLE_SW; x++) {
    let sa = 0, saa = 0, sab = 0;
    for (let j = 0; j < TITLE_H; j++) for (let i = 0; i < TITLE_W; i++) { const a = s[(y + j) * TITLE_SW + x + i]; sa += a; saa += a * a; sab += a * TITLE_T[j * TITLE_W + i]; }
    const va = saa - sa * sa / n;
    if (va > n * 4) best = Math.max(best, (sab - sa * sb / n) / Math.sqrt(va * vb));
  }
  return { ok: best >= TITLE_MIN, score: best };
}

// v0.7: 목록 오른쪽 스크롤 막대. 막대 (132,151,163), 레일 (177,192,203) — 화면 크기와 무관하게 같은 색.
// → { top, bottom(맨 위·맨 아래에 닿았는지), y0, y1, t0, t1 } 또는 null(막대가 없거나 못 읽음)
const BAR_RGB = [132, 151, 163], RAIL_RGB = [177, 192, 203];
function readBar(img, R, t, b) {
  const { width: w, data: d } = img, H = b - t + 1;
  const near = (p, c) => Math.abs(d[p] - c[0]) + Math.abs(d[p+1] - c[1]) + Math.abs(d[p+2] - c[2]) <= 15;
  let best = null;
  for (let x = R; x < Math.min(w, R + Math.round(w * 0.035)); x++) {
    let n = 0, y0 = -1, y1 = -1, t0 = -1, t1 = -1, bn = 0;
    for (let y = t; y <= b; y++) {
      const p = (y * w + x) * 4, bar = near(p, BAR_RGB);
      if (!bar && !near(p, RAIL_RGB)) continue;
      n++; if (t0 < 0) t0 = y; t1 = y;
      if (bar) { bn++; if (y0 < 0) y0 = y; y1 = y; }
    }
    if (n >= H * 0.85 && bn >= H * 0.03 && bn >= (y1 - y0 + 1) * 0.9 && (!best || n > best.n)) best = { n, y0, y1, t0, t1 };
  }
  if (!best) return null;
  const tol = Math.max(2, H * 0.004);
  return { top: best.y0 - best.t0 <= tol, bottom: best.t1 - best.y1 <= tol, y0: best.y0, y1: best.y1, t0: best.t0, t1: best.t1 };
}

// 칸(평행사변형)을 기울기를 풀어 NORM_W×NORM_H 직사각형 RGBA로 뽑음(양선형 보간).
// 잘린 행이면 패널 밖은 알파 0.
const NORM_W = 112, NORM_H = 104;
function normCell(img, g, cell) {
  const { width: w, height: h, data: d } = img;
  const out = new Uint8ClampedArray(NORM_W * NORM_H * 4);
  const H = cell.y1 - cell.y0 + 1, U = cell.u1 - cell.u0;
  for (let oy = 0; oy < NORM_H; oy++) {
    const y = cell.y0 + (oy + 0.5) * H / NORM_H - 0.5;
    const inside = y >= g.panel.t && y <= g.panel.b;
    for (let ox = 0; ox < NORM_W; ox++) {
      const o = (oy * NORM_W + ox) * 4;
      if (!inside) continue;
      const x = cell.u0 + (ox + 0.5) * U / NORM_W - 0.5 - g.skew * (y - cell.yc);
      const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      if (x0 < 0 || y0 < 0 || x0 + 1 >= w || y0 + 1 >= h) continue;
      for (let ch = 0; ch < 3; ch++) {
        const p = (y0 * w + x0) * 4 + ch;
        out[o + ch] = (d[p] * (1 - fx) + d[p + 4] * fx) * (1 - fy) + (d[p + w * 4] * (1 - fx) + d[p + w * 4 + 4] * fx) * fy;
      }
      out[o + 3] = 255;
    }
  }
  return { w: NORM_W, h: NORM_H, data: out };
}

// ── 수량 숫자 ──
// 정규화 칸에서 수량 "x123"은 오른쪽 아래, 남색 글자(흰 외곽선). 숫자 높이 ≈ 14px.
// 방식: 오른쪽 끝부터 글자 틀(0~9, x)을 맞춰 가며 왼쪽으로 진행하는 빔 탐색, 'x'가 나오면 끝.
//   글자 사이를 먼저 잘라내는 방식은 기울임·아이콘 겹침 때문에 73%가 한계였음.
//   틀은 샘플 265칸에서 정답 위치로 뽑아 평균(4:3↔16:9 교차 검증 264/265, 틀린 1칸은 커서가 가림).
const TXT_Y0 = 74, TXT_Y1 = 99;   // 잉크 지도 범위(정규화 좌표)
const INK_H = TXT_Y1 - TXT_Y0 + 1;
const GL_Y0 = 78, GL_H = 18;      // 글자 틀 세로 범위

// 글자 잉크 진하기(0~1) = 어두운 정도
function inkMap(nc) {
  const W = nc.w, ink = new Float32Array(W * INK_H);
  for (let y = TXT_Y0; y <= TXT_Y1; y++) for (let x = 0; x < W; x++) {
    const p = (y * W + x) * 4;
    if (!nc.data[p+3]) continue;
    const lum = 0.299 * nc.data[p] + 0.587 * nc.data[p+1] + 0.114 * nc.data[p+2];
    let v = (150 - lum) / 80; if (v < 0) v = 0; if (v > 1) v = 1;
    ink[(y - TXT_Y0) * W + x] = v;
  }
  return ink;
}

// 글자 틀: [틀 폭, 다음(왼쪽) 글자까지 간격, 픽셀 18줄×폭 (0~z = 0~1)]
const GLYPHS_RAW = {"0":[14,13,"23100000100000210009ntvuo9002000fxthfpyw704003vv5001nzn0500eyj0000ayt0300oy900006xv1000sy500008xs1001uw40000byq1003wv20000eyo0005yu10000izk0008ys00000myd0207xu10000rx60103wy30003vu20000tzh101myh00000exzsntyn10000009immi910000000000000000000000000000000"],"1":[9,11,"10000000100000000000899950002rwyyr000048tzr000000kzn001000jyk001100lzj002100nyg002100qyc002101sy8001002vx5001002wx3000004xw2000008xv400akktzyrkhjwwxxxxwr011111110"],"2":[14,13,"541000000000006400038ehgb3007500atuttxyt807100692029tzm03000000000fyq12000000000dyo01000000000lyf01000000008vq30100000005ss60010000005rt80001010005rt90000100015qs90000000004ru90000000004ryi0000000001pyyskjjjj70003txxwwxxxv900000000001110000000000000000"],"3":[12,13,"0000000000000016chkic30000gttsswzvb000551015pzs1000000007xv2100000008xr100000001kxe0000268dmsf10100brtwyr300200146csxl1010000005uye000000000myh000000000pyb000000008vv400ejc89ivwd001lwxxwwo9000001343100000000000000000"],"4":[14,13,"4344553000000054345100000220a532100001krl0f41100000jzzn0c1000000dyzzl0a0000007vxyzi07000003srdtzf0200001nt41pye010000hu901pxc02000bug002tw805006up1002vw60501rzm644cxye3306wywtttxzzvf104deeeegqzxi3000000000czq00100000000eyl000000000006c40000000000000000"],"5":[13,13,"500000000000050008888888505004xywvvvvk02006yu8555530000cym0000000000iyh0000000000kzi0000000000kzwjgb2000000dstuvvse0000001226myw90100000002rzk0000000000lyj0000000000qyc0000000008ww4000dkc89ivxe0000iwxxwwpa10000014542000000000000000000"],"6":[14,13,"4442100000000044200000121000830002eptuurg0b1003oxqhdeje08100fxm30000005102rv800000002006xr20000000100cyu54ab5000000hzytsvxwo40200lzsf65atzn0300myf00009yu3500nxc00004vu4500mxd00004us5400kyi0000awn2200ezu5004owd00003uzxqpuwj2000002emoni810000000000000000"],"7":[12,13,"00000000000000111111111102orrrrrssq802giiiijryx8000000008xr100000000lx9013321006vo001332000mw8001331007wl000342000nv6000320009xk000010001qu400000000bxi000000002st300000000exf000000003ss2000000004d50000000000000000000"],"8":[14,13,"033000000000013400000121100042001dquwwum504001nyrebgtzs35009yr10006uxd400gyi00001qx8500fyn00005vt15004ryi217rt8040005rytqwq40030001nyvwzp3002004nre28owo20002su70001mzk020ayn000008xs010hyk000008xr000eyv81003pxd0002oyysqsxxh0000019hlmkd300000000000000000"],"9":[14,13,"000000000000000000039ehe71001000atvsswyp302007vta229uyf0300jyf0000gyo0300qw600008xs1301uw500006xu1300ux90000cys0200nyr9339qzo01005owuqpryzi0100028aa89uyb00000000001ru40100000000awl00000000009tu6000002aaeowtb000000bwxxvj500000001665200000000000000000000"],"x":[12,0,"79baaaaaa98899baaa998888abbbbb98878778888898665400000250000000210000001002qp20002mj000iyk000is60101rx80csa004006xuktg0003001qzzw20010004rsvya000002op36wu20001lt600eyo000gva0000syc03id000006li0000000000000000000000000"]};
const GLYPHS = {};
for (const c in GLYPHS_RAW) {
  const [tw, adv, s] = GLYPHS_RAW[c];
  GLYPHS[c] = { tw, adv, t: Float32Array.from(s, ch => parseInt(ch, 36) / 35) };
}

// 잉크 지도에서 글자 틀 크기만큼 잘라냄. x1 = 틀 오른쪽 기준점, dy = 세로 이동
function glyphCut(ink, W, x1, tw, dy) {
  const a = new Float32Array(tw * GL_H);
  for (let y = 0; y < GL_H; y++) {
    const yy = GL_Y0 + y + dy - TXT_Y0;
    if (yy < 0 || yy >= INK_H) continue;
    for (let i = 0; i < tw; i++) { const x = x1 + 2 - tw + i; if (x >= 0 && x < W) a[y * tw + i] = ink[yy * W + x]; }
  }
  return a;
}
function corr(a, b) {
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0; const n = a.length;
  for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; saa += a[i] * a[i]; sbb += b[i] * b[i]; sab += a[i] * b[i]; }
  const cov = sab - sa * sb / n, va = saa - sa * sa / n, vb = sbb - sb * sb / n;
  return (va > 1e-6 && vb > 1e-6) ? cov / Math.sqrt(va * vb) : -1;
}
function glyphBest(ink, W, c, lo, hi) {
  const G = GLYPHS[c]; let best = { s: -2, x1: lo };
  for (let x1 = lo; x1 <= hi; x1++) for (let dy = -2; dy <= 2; dy++) {
    const s = corr(glyphCut(ink, W, x1, G.tw, dy), G.t);
    if (s > best.s) best = { s, x1 };
  }
  return best;
}

// 수량 읽기 → { count, text, conf(글자 평균 일치도), min(가장 낮은 글자 일치도) } / 못 읽으면 count:null
const DIGITS = '0123456789';
function readCount(nc, beamW = 6) {
  const W = nc.w, ink = inkMap(nc);
  let R = -1;
  for (let x = W - 1; x >= 0 && R < 0; x--) {
    let s = 0; for (let y = 80; y <= 93; y++) s += ink[(y - TXT_Y0) * W + x] > 0.5 ? 1 : 0;
    if (s >= 2) R = x;
  }
  if (R < 0) return { count: null, text: '', conf: 0, min: 0 };
  let beam = [{ text: '', sum: 0, n: 0, min: 1, lo: R - 2, hi: R + 2 }];
  const done = [];
  for (let step = 0; step < 8 && beam.length; step++) {
    const next = [];
    for (const h of beam) for (const c in GLYPHS) {
      if (step === 0 && c === 'x') continue;
      const b = glyphBest(ink, W, c, h.lo, h.hi), adv = GLYPHS[c].adv;
      const nh = { text: c + h.text, sum: h.sum + b.s, n: h.n + 1, min: Math.min(h.min, b.s), lo: b.x1 - adv - 2, hi: b.x1 - adv + 2 };
      if (c === 'x') done.push(nh); else if (step < 6) next.push(nh);
    }
    next.sort((a, b) => b.sum / b.n - a.sum / a.n);
    beam = next.slice(0, beamW);
  }
  done.sort((a, b) => b.sum / b.n - a.sum / a.n);
  const d = done[0];
  if (!d) return { count: null, text: '', conf: 0, min: 0 };
  return { count: parseInt(d.text.slice(1), 10), text: d.text, conf: d.sum / d.n, min: d.min };
}

// ── 칸 배경 등급 ── (칸 위쪽 띠의 중앙값 색, 샘플 실측)
const TIERS = [
  { id: 'N',   name: '회색', rgb: [218, 231, 236] },
  { id: 'R',   name: '파랑', rgb: [181, 217, 252] },
  { id: 'SR',  name: '금색', rgb: [246, 213, 122] },
  { id: 'SSR', name: '보라', rgb: [215, 162, 252] },
];
function cellTier(nc) {
  const rs = [], gs = [], bs = [];
  for (let y = 6; y <= 14; y++) for (let x = 10; x <= 60; x += 2) {
    const p = (y * nc.w + x) * 4; if (!nc.data[p+3]) continue;
    rs.push(nc.data[p]); gs.push(nc.data[p+1]); bs.push(nc.data[p+2]);
  }
  if (rs.length < 26 * 3) return { tier: null, dist: Infinity };   // 위가 잘려 띠가 안 보이거나 한두 줄뿐(v0.9: 경계와 섞인 색이라 못 믿음). 한 줄 = 26점
  const med = a => { a.sort((p, q) => p - q); return a[a.length >> 1]; };
  const c = [med(rs), med(gs), med(bs)];
  let best = null, bd = Infinity;
  for (const t of TIERS) { const d = Math.abs(c[0] - t.rgb[0]) + Math.abs(c[1] - t.rgb[1]) + Math.abs(c[2] - t.rgb[2]); if (d < bd) { bd = d; best = t.id; } }
  return { tier: bd <= 45 ? best : null, dist: bd, rgb: c };
}

// ── 아이콘 → 아이템 ──
// 정규화 칸(112×104)을 4×4 평균으로 28×26 RGB로 줄여, 기준 아이콘(icons.js의 BA_ICONS)과
// 마스크(아이콘 모양, 수량 글자 자리 제외) 안에서 색 상관계수로 비교.
//   기준은 인게임 캡처 평균(한국판 현지화 아이콘이 SchaleDB와 다른 경우가 있어서 — 예: 고전 시집),
//   인게임 그림이 없는 선물만 SchaleDB 아이콘. 4:3↔16:9 교차 검증 122/122.
//   선물이 아닌 아이템은 1·2위 차이가 작음(≤0.07) → 차이 0.12 미만이면 "선물 아님".
const ICON_W = 28, ICON_H = 26;
function iconVec(nc, dx = 0, dy = 0) {   // v0.5: dx, dy = 칸 안에서 읽는 위치를 옮길 픽셀 수(칸 밖은 비워 비교에서 뺌)
  const v = new Uint8ClampedArray(ICON_W * ICON_H * 4);
  const fx = nc.w / ICON_W, fy = nc.h / ICON_H;
  for (let y = 0; y < ICON_H; y++) for (let x = 0; x < ICON_W; x++) {
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let yy = Math.floor(y * fy); yy < Math.floor((y + 1) * fy); yy++)
      for (let xx = Math.floor(x * fx); xx < Math.floor((x + 1) * fx); xx++) {
        const X = xx + dx, Y = yy + dy; n++;
        if (X < 0 || Y < 0 || X >= nc.w || Y >= nc.h) continue;
        const p = (Y * nc.w + X) * 4; r += nc.data[p]; g += nc.data[p+1]; b += nc.data[p+2]; a += nc.data[p+3];
      }
    const o = (y * ICON_W + x) * 4; v[o] = r / n; v[o+1] = g / n; v[o+2] = b / n; v[o+3] = a / n;
  }
  return v;
}
function iconScore(cv, ref) {
  let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
  for (let i = 0; i < ICON_W * ICON_H; i++) {
    if (!ref.m[i] || cv[i * 4 + 3] < 128) continue;
    for (let ch = 0; ch < 3; ch++) {
      const a = cv[i * 4 + ch], b = ref.v[i * 3 + ch];
      n++; sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b;
    }
  }
  if (n < 30) return -1;
  const cov = sab - sa * sb / n, va = saa - sa * sa / n, vb = sbb - sb * sb / n;
  return (va > 1e-6 && vb > 1e-6) ? cov / Math.sqrt(va * vb) : -1;
}
let ICON_DB = null;
function iconDb() {
  if (ICON_DB) return ICON_DB;
  const src = root.BA_ICONS;
  if (!src) return null;
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  ICON_DB = src.items.map(it => {
    const bits = b64(it.m), m = new Uint8Array(ICON_W * ICON_H);
    for (let i = 0; i < m.length; i++) m[i] = (bits[i >> 3] >> (i & 7)) & 1;
    return { ...it, v: b64(it.v), m };
  });
  return ICON_DB;
}
// v0.4: 선물 랜덤 상자(꼬리표 "?")는 선택 상자(꼬리표 "✓")와 그림이 거의 같아 28×26 비교로는 점수 차 0.02~0.03뿐 →
//   선택 상자로 판정된 칸만 정규화 칸(112×104)의 꼬리표 영역을 두 틀과 비교(±3px 이동 허용).
//   틀 = 같은 화면(16:9 1280폭, 12-23)의 두 상자 칸 밝기(0~z = 0~255). 선택 상자 7칸(4:3·16:9)은 "✓" 틀이 0.12 이상 높았음.
//   icons.js(buildIcons 생성물)에는 넣지 않고 여기서 덧붙임. JSON gifts에는 키 rbox로 들어감.
const TAG = { x0: 52, y0: 46, w: 34, h: 30, shift: 3, margin: 0.05,
  box:  "qpjvxytlffkxzyxwvrkrvxxxwwwwwsppokqqovyyxqfiuyzzzyyxwvroqvxwwwwtppnfqmswyyyxuvyzzzzzzzzyxwurqsvwwuqnidrotyyyzzzzzzzzzzzzzzzzyxwurqsunijepptzzzzzzzzzzzzzzzzzzzzzzywsnkkjlgopwzzzzzzzzzzzzzzzzzzzzzzzyviiklmiopyzzzzzzzzzzzzzzzzzzzzzzzyvjklmmkosyzzzzzzzzzzzzzzzzzzzzzzzzqnmlmmmmwyzzzzzzzzzzzzzzzzzzzzzzzymnpmnmmowzzyyxyzzzzzzzzzzyyyyzzzzwmkrnnmmsxzywtsuxzzzzzzzzyxvuvyzzztmnsnnmmsyzxtsssvyzzzzzzzxtqqquyzzrgptonmmszzytssstwzzzzzywtrqrrtwzxpdstpnnmwzzyvssssuyzzzyvtssrqqswywlirtqnnnyzzyxtrrssxyyxtpppppoquxywclstqnnnzzzzyvrqqptwwsomnonnptwyysglstrnnnyzzzywpoompsqnmlmnnptxyzymhmstsnnozzzzyxqnmllmmkllmnqtxyzzwkfnsssooozzzzzytomlkkkkklmquxyzzzujfpssspoozzzzyyvqmmlllkkmpuyzzzzyrhhrsssqoozzzzzyxsmmmmllmqwyzzzzywpblrsssqoozzzzzyyvommmmnrwyzzzzzzwmcnstssroozzzzzzyysnmmotxyzzzzzzzwifmsttssoozzzzzzzyxsopuyyzzzzzzzytegostsssoozzzzzzzzzyxxyyzzzzzzzzzoehpttsttpoxyzzzzzzzzzzzzzzzzzzzzylejqtstttqokouxyyyzzzzzzzzzzzzzzzvlfkrtttttroijllpuxyyzzzzzzzzzzzzyrfdmrsttttromlkijloquyyzzzzzzzzzzxqbcnrsttttsomnmmljijlorvyzzzzzzzzwobgostttttso",
  rbox: "qpjvxyvnfghwzyxxvrlrvxxxxwwwwsqppnqrnvyyxrfgtyzzzyyxxvsoqvxwwwwtqpohqoqvyyyxuuxzzzzzzzzyxwvrqrvwwurojermrxyyyzzzzzzzzzzzzzzzyxwvrqsuoijeqpszzzzzzzzyyzzzzzzzzzzzzywtokkjkgpqvzzzzzywvvuuvxyzzzzzzzzzywlijlmiopyzzzzywtsrrrsuvxyzzzzzzzzxklllmkppyzzzywsrrrrrrrrtvyzzzzzzzsnlmmmmnuyzzzxuqrrrrrrrrqrvyzzzzzzonomnmmowzzzzytssssssrrrrrtwzzzzzxmjrnnmmqwzzzzzwtttuxyxtrrrrtyzzzzvnlsonmmrxzzzzzyxvvxzzzxsqrrryzzzzsiotonmmszzzzzzzzzyzzzywusrrrxzzzyrbrtpnnmuzzzzzzzzzyyyywusssrtxzzzxpfqtqnnnxzzzzzzzzzxwusqppppptxzzzxekrtrnnnyzzzzzzzzxroonmmnonpuyyzzufkrtrnnnyzzzzzzzyunkklmlmnpswyyzzphkstsnnnyzzzzzzyxrlkkklnpqtwyzzzymgmsssoooyzzzyzzywrlkkkortwyzzzzzvkdossspoozzzzzzzyxuqonntxyyzzzzzysifqsssqoozzzzzzzyxvuustwyzzzzzzyxrejqsssqoozzzzzzyxuporvxyzzzzzzzzxqbkrttsroozzzzzzyxpmmmpwyzzzzzzzzxkdlrttssoozzzzzzyxommlovyzzzzzzzyvefmstssspozzzzzzyysnllnwyzzzzzzzysghoststtqoxyzzzzzyxurruxyzzzzzzzznehqststtqokntxyyyzyyxxxyzzzzzzzzwmeirtttttrojjklotxyyyzzzzzzzzzzzztidkrsttttsomlkijloptxyzzzzzzzzzzysecnrsttttsomnmmlkjjlnruxyzzzzzzzxqcfnrstttttp" };
const TAG_T = {};
for (const k of ['box', 'rbox']) TAG_T[k] = Float32Array.from(TAG[k], ch => parseInt(ch, 36) / 35 * 255);
const RBOX_META = { key: 'rbox', id: null, name: '선물 상자', tier: 'SR' };   // 인게임 이름(사용자 확인 12-23)
// 꼬리표 비교 → { kind: 'box' | 'rbox', box, rbox(각 틀과의 최고 상관) }
function tagKind(nc) {
  const n = TAG.w * TAG.h, cut = new Float32Array(n), best = { box: -2, rbox: -2 };
  for (let dy = -TAG.shift; dy <= TAG.shift; dy++) for (let dx = -TAG.shift; dx <= TAG.shift; dx++) {
    for (let y = 0; y < TAG.h; y++) for (let x = 0; x < TAG.w; x++) {
      const p = ((TAG.y0 + dy + y) * nc.w + TAG.x0 + dx + x) * 4;
      cut[y * TAG.w + x] = 0.299 * nc.data[p] + 0.587 * nc.data[p+1] + 0.114 * nc.data[p+2];
    }
    for (const k of ['box', 'rbox']) { const s = corr(cut, TAG_T[k]); if (s > best[k]) best[k] = s; }
  }
  return { kind: best.rbox > best.box + TAG.margin ? 'rbox' : 'box', box: best.box, rbox: best.rbox };
}
function iconMeta(key) { if (key === 'rbox') return RBOX_META; const db = iconDb(); return db ? db.find(it => it.key === key) || null : null; }
const ICON_MIN = 0.70, ICON_GAP = 0.12, ICON_SURE = 0.85, ICON_SURE_GAP = 0.15;
const NUDGE = [];   // 옮겨 볼 위치 ±3px, 가까운 것부터
for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x || y) NUDGE.push([x, y]);
NUDGE.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]);
// → { item(기준 항목 또는 null=선물 아님/알 수 없음), score, gap, sure }
function matchIcon(nc, tier) {
  const db = iconDb();
  if (!db) return { item: null, score: 0, gap: 0, sure: false };
  const cv = iconVec(nc);
  const sc = db.map(it => [it, iconScore(cv, it)]).sort((a, b) => b[1] - a[1]);
  const [top, s1] = sc[0], s2 = sc[1] ? sc[1][1] : -1, gap = s1 - s2;
  if (s1 < ICON_MIN || gap < ICON_GAP || (tier && top.tier && tier !== top.tier)) return { item: null, score: s1, gap, sure: false, guess: top };
  let sure = s1 >= ICON_SURE && gap >= ICON_SURE_GAP;
  for (let i = 0; !sure && i < NUDGE.length; i++) {   // v0.5
    const v = iconVec(nc, NUDGE[i][0], NUDGE[i][1]), a = iconScore(v, top);
    if (a >= ICON_SURE) sure = db.every(it => it === top || a - iconScore(v, it) >= ICON_SURE_GAP);
  }
  if (top.key === 'box') {   // v0.4: 선택 상자 / 랜덤 상자는 꼬리표로 가름. 두 틀 점수 차가 작으면 "확실" 아님
    const t = tagKind(nc);
    return { item: t.kind === 'rbox' ? RBOX_META : top, score: s1, gap, sure: sure && Math.abs(t.rbox - t.box) >= 0.08, tag: t };
  }
  return { item: top, score: s1, gap, sure };
}

// ── 캡처 한 장 분석 ──
const CONF_OK = 0.5;   // 가장 낮은 글자 일치도가 이보다 낮으면 "불확실"(커서 가림 등)
function analyzeImage(img) {
  const g = detectGrid(img);
  if (!g.ok) return { ok: false, why: g.why };
  const rowsMap = new Map();
  for (const cell of g.cells) {
    const nc = normCell(img, g, cell);
    const bottomCut = cell.y1 > g.panel.b + 2, topCut = cell.y0 < g.panel.t - 2;
    const rc = bottomCut ? { count: null, text: '', conf: 0, min: 0 } : readCount(nc);
    const tr = cellTier(nc);
    const mi = matchIcon(nc, tr.tier);
    if (!rowsMap.has(cell.row)) rowsMap.set(cell.row, { row: cell.row, topCut, bottomCut, cells: [] });
    rowsMap.get(cell.row).cells.push({ col: cell.col, nc, count: rc.count, conf: rc.conf, min: rc.min,
      sure: rc.count != null && rc.min >= CONF_OK, tier: tr.tier, topCut, bottomCut,
      item: mi.item ? mi.item.key : null, itemScore: mi.score, itemSure: mi.sure });
  }
  const rows = [...rowsMap.values()].sort((a, b) => a.row - b.row);
  return { ok: true, grid: { pX: g.pX, pY: g.pY, cellH: g.cellH, panel: g.panel }, bar: g.bar, rows };
}

// ── 여러 캡처 합치기 ──
// 각 캡처의 행들을 "같은 리스트의 몇 번째 행인가"로 맞춘다. 두 캡처의 겹치는 행에서
// (등급, 수량)이 일치해야 하고, 확실한 칸 3개 이상이 맞아야 연결. 순서·중복과 무관.
function rowKeyMatch(ra, rb) {
  // 반환: 맞은 칸 수(확실한 칸끼리), 충돌이면 -1
  // v0.4: 위가 많이 잘린 행은 빈 칸 판정에 걸려 칸이 빠짐(실사용 28장 중 15번: 1칸만 남음) → 위 잘림도 예외
  if (ra.cells.length !== rb.cells.length && !(ra.bottomCut || rb.bottomCut || ra.topCut || rb.topCut)) return -1;
  let hit = 0;
  for (const a of ra.cells) {
    const b = rb.cells.find(c => c.col === a.col);
    if (!b) continue;
    if (a.tier && b.tier && a.tier !== b.tier) return -1;
    if (a.sure && b.sure) { if (a.count !== b.count) return -1; hit++; }
    // 아이템 판정도 근거로 씀(v0.3): 둘 다 안 잘린 칸에서 다른 선물이면 충돌, 같으면 한 칸 더
    if (a.item && b.item && !a.topCut && !b.topCut) {
      if (a.item === b.item) hit++;
      else if (!a.bottomCut && !b.bottomCut) return -1;   // v0.9: 아래가 잘린 칸은 그림 판정이 틀릴 수 있어(실측 sr12→sr4) 충돌로 보지 않음
    }
  }
  return hit;
}
function bestShift(A, B) {
  // B의 행 j ↔ A의 행 j+s. 겹치는 모든 행이 충돌 없고 맞은 칸 합이 가장 큰 s
  let best = null;
  for (let s = -(B.rows.length - 1); s <= A.rows.length - 1; s++) {
    let hit = 0, bad = false, over = 0;
    for (let j = 0; j < B.rows.length; j++) {
      const i = j + s; if (i < 0 || i >= A.rows.length) continue;
      over++;
      const h = rowKeyMatch(A.rows[i], B.rows[j]);
      if (h < 0) { bad = true; break; }
      hit += h;
    }
    if (bad || !over || hit < 3) continue;
    if (!best || hit > best.hit) best = { s, hit };
  }
  return best;
}
function mergeShots(results) {
  // 반환하는 shots 번호는 results의 번호 그대로(분석 실패한 캡처는 건너뜀)
  const shots = results;
  const usable = i => shots[i] && shots[i].ok && shots[i].rows.length;
  // 연결 그래프로 묶고, 묶음마다 기준 캡처에서 상대 행 번호를 매김
  const pos = new Array(shots.length).fill(null), group = new Array(shots.length).fill(-1);
  let gid = 0;
  for (let i = 0; i < shots.length; i++) {
    if (group[i] >= 0 || !usable(i)) continue;
    group[i] = gid; pos[i] = 0;
    const queue = [i];
    while (queue.length) {
      const a = queue.shift();
      for (let b = 0; b < shots.length; b++) {
        if (group[b] >= 0 || !usable(b)) continue;
        const sh = bestShift(shots[a], shots[b]);
        if (sh) { group[b] = gid; pos[b] = pos[a] + sh.s; queue.push(b); }
      }
    }
    gid++;
  }
  const groups = [];
  for (let g = 0; g < gid; g++) {
    const slots = new Map();   // 리스트 행 번호 → 열별 후보
    const members = [];
    shots.forEach((sh, i) => {
      if (group[i] !== g || !usable(i)) return;
      members.push(i);
      sh.rows.forEach((r, j) => {
        const R = pos[i] + j;
        if (!slots.has(R)) slots.set(R, new Map());
        const m = slots.get(R);
        for (const c of r.cells) {
          if (!m.has(c.col)) m.set(c.col, []);
          m.get(c.col).push({ ...c, shot: i });
        }
      });
    });
    const rowIdx = [...slots.keys()].sort((a, b) => a - b);
    const r0 = rowIdx[0];
    const items = [], gaps = [];
    for (let R = r0; R <= rowIdx[rowIdx.length - 1]; R++) {
      if (!slots.has(R)) { gaps.push(R - r0); continue; }
      const m = slots.get(R);
      for (const col of [...m.keys()].sort((a, b) => a - b)) {
        const cands = m.get(col);
        // 수량: 확실한 판독 중 다수결, 없으면 일치도 최고. 썸네일: 위가 안 잘린 칸 우선
        const sure = cands.filter(c => c.sure);
        let pick = null;
        if (sure.length) {
          const votes = new Map(); for (const c of sure) votes.set(c.count, (votes.get(c.count) || 0) + 1);
          const top = [...votes.entries()].sort((a, b) => b[1] - a[1])[0][0];
          pick = sure.filter(c => c.count === top).sort((a, b) => b.min - a.min)[0];
        } else pick = cands.filter(c => c.count != null).sort((a, b) => b.min - a.min)[0] || null;
        const thumb = cands.filter(c => !c.topCut && !c.bottomCut).sort((a, b) => b.min - a.min)[0] || cands[0];
        const tier = cands.map(c => c.tier).find(t => t) || null;
        // 아이템: 안 잘린 칸의 판정 우선, 그중 일치도 최고. 잘린 칸만 있으면 그 판정(없으면 null)
        // v0.4: 예전엔 "선물 아님(null)" 판정을 무시해, 안 잘린 3장이 null이어도 아래 잘린 1장의 오인식(0.71)이 이김
        //       → 안 잘린 칸이 있으면 그것만 보고, null 표가 더 많으면 null
        const whole = cands.filter(c => !c.topCut && !c.bottomCut), pool = whole.length ? whole : cands;
        const withItem = pool.filter(c => c.item);
        const idc = withItem.length * 2 >= pool.length
          ? withItem.sort((a, b) => (a.topCut - b.topCut) || (b.itemScore - a.itemScore))[0] : null;
        const meta = idc ? iconMeta(idc.item) : null;
        items.push({ row: R - r0, col, tier, count: pick ? pick.count : null, sure: !!(pick && pick.sure),
                     conf: pick ? pick.min : 0, seen: cands.length, nc: thumb.nc,
                     key: meta ? meta.key : null, id: meta ? meta.id : null, name: meta ? meta.name : null,
                     itemSure: !!(idc && idc.itemSure && !idc.topCut) });
      }
    }
    groups.push({ shots: members, rows: rowIdx.length ? rowIdx[rowIdx.length - 1] - r0 + 1 : 0, items, gaps });
  }
  return groups;
}

function maskFrac(m, w, x0, y0, x1, y1) {
  x0 = Math.round(x0); x1 = Math.round(x1); y0 = Math.round(y0); y1 = Math.round(y1);
  let c = 0, n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { n++; c += m[y * w + x]; }
  return n ? c / n : 1;
}

root.BAScan = { titleSeen, detectGrid, normCell, readCount, cellTier, analyzeImage, mergeShots, inkMap, iconVec, iconScore, matchIcon, tagKind,
                TIERS, NORM_W, NORM_H, ICON_W, ICON_H };
})(typeof window !== 'undefined' ? window : globalThis);
