// ◇ inventory_scanner/student_scan.js : 학생 목록 캡처 분석 (이름 + 인연 랭크 / 노란 별 수)
// v0.2: 스크롤 막대(bar)·탭(tab) 판독, 값은 가려졌지만 이름은 보이는 윗줄의 이름(links) 추가. 여러 장 합치기·끝 감지는 student_merge.js
// v0.1: 캡처 한 장 분석까지.
//   사용: await BAStudent.loadFont();
//         r = BAStudent.analyze(ImageData, BOND_DATA.chars.map(c => c.n));
//   결과: { ok, why, sort, students, rows, band, owned, unowned, onlyUnowned, panel, scale }
//     sort      'rank' | 'star' | 'name' | null(그 밖의 정렬이거나 못 읽음) — 오른쪽 위 정렬 버튼 글자
//     students  보유 학생만, 화면 순서대로 { row, col, name, sure, score, second, secondScore, sep, value, shown, x, y }
//       value   { kind:'rank'|'star', n } 또는 null. 정렬이 이름이면 항상 null(카드에는 직전 정렬 항목이 남아 있음)
//       shown   카드에 실제로 보이는 값 { kind:'rank'|'star'|'other', n, sure }. 정렬과 관계없이 그대로
//       name    못 읽으면 null. sure = false면 믿지 말고 다른 캡처에서 다시 읽을 것
//     rows      찾은 줄 { y, state, cells } — state: 'ok' 읽음 / 'cut' 잘려서 안 읽음 / 'below' 띠 아래라 안 읽음
//               cells: 칸마다 'owned' | 'unowned' | 'empty'(카드 없음)
//     band      「미보유」 띠 { y0, y1 } 또는 null
//     bar       스크롤 막대 { pos 0~1 손잡이 위 끝, top 맨 위, bottom 맨 아래 }. 막대가 아예 없으면 top·bottom 모두 true(목록이 한 화면에 다 들어감)
//     tab       'all' | null(STRIKER·SPECIAL 탭이면 일부 학생만 나오므로 쓰지 말 것)
//     links     위가 잘려 값은 못 읽지만 이름은 온전한 보유 학생(state 'cut'). 앞뒤 화면을 잇는 데만 씀. 형식은 students와 같고 value는 null
//     sig       목록을 작게 줄인 흑백 그림 { n, v }(세로 4, 가로 카드마다 8칸). 겹치는 이름이 없는 두 화면을 그림으로 이을 때 씀
//     layout    찾은 배치. 이어서 찍는 다음 장에 analyze(img, names, layout)으로 넘기면, 카드가 1장뿐인 화면도 읽음
//     onlyUnowned  띠는 안 보이는데 온전한 카드가 전부 회색 = 띠를 지나친 화면
// 원리: 좌표는 모두 1850×1388 캡처에서 잰 값(기준 px)이고, 열 간격으로 배율(scale)을 구해 곱함.
//   줄 위치는 고정 좌표가 아니라 카드 아래 테두리(보유 흰색, 미보유 회색 125)를 화면에서 찾아 정함.
//   글자는 OCR이 아니라 후보를 전부 경기천년제목 Medium으로 그려 비교(이름·랭크 숫자·정렬 글자 모두 같은 방법).
'use strict';
(function (root) {

const FONT = 'BAStudentM';
const FONT_URL = 'https://cdn.jsdelivr.net/gh/fonts-archive/GyeonggiTitle@03e104d5419c95bd3702ce9db29d6f6a1a97d3c4/GyeonggiTitle-Medium.woff2'; // 플래너 index.html과 같은 파일
let fontReady = null;
function loadFont(url) {
  if (!fontReady) {
    fontReady = new FontFace(FONT, 'url(' + (url || FONT_URL) + ')').load().then(f => { document.fonts.add(f); return true; });
    fontReady.catch(() => { fontReady = null; });      // 실패하면 다음에 다시 시도
  }
  return fontReady;
}

// ── 화면 배치 (기준 px) ──
const PITCH = 283.6;               // 열 간격
const CARD_W = 268;                // 카드 폭
const BG = [243, 252, 253];        // 목록 바탕. 흰 테두리(255)와 차이 합이 17이라 허용값은 그보다 작아야 함
const BG_TOL = 10;
const BAND = [46, 76, 113];        // 「미보유」 띠
const FADE = 26;                   // 목록 위쪽에서 카드가 흐려지는 높이
const FADE_B = 60;                 // 목록 아래쪽에서 흐려지기 시작하는 곳(창 아래 끝에서). 4:3·16:9 같음
                                   //   이름 밑 노란 밑줄이 보이는지로 판단하던 방법은 압축된 캡처에서 색이 옅어져 온전한 줄도 버려서 쓰지 않음

const median = a => { const s = [...a].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : 0; };
function runsOf(n, pred) {
  const out = []; let s = -1;
  for (let i = 0; i <= n; i++) {
    const on = i < n && pred(i);
    if (on && s < 0) s = i;
    if (!on && s >= 0) { out.push([s, i - 1]); s = -1; }
  }
  return out;
}

// 카드가 몇 장 안 보이는 화면(보유 마지막 줄에 1명 + 「미보유」 띠)은 열을 못 찾음 → 창 크기와 목록 자리가 같으면 앞 화면의 열을 씀
function findLayout(img, prev) {
  const r = layoutOf(img);
  if (r.ok || !prev || r.t == null || prev.w !== img.width || prev.h !== img.height || Math.abs(r.t - prev.t) > 2 || Math.abs(r.b - prev.b) > 2) return r;
  return { ok: true, m: r.m, t: prev.t, b: prev.b, L: prev.L, R: prev.R, s: prev.s, centers: prev.centers, reused: true };
}
function layoutOf(img) {
  const { width: w, height: h, data: d } = img;
  const m = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < m.length; i++, p += 4)
    if (Math.abs(d[p] - BG[0]) + Math.abs(d[p+1] - BG[1]) + Math.abs(d[p+2] - BG[2]) <= BG_TOL) m[i] = 1;
  // 1) 목록 세로 범위: 바탕이 가장 길게 이어지는 열들(카드 좌우 여백)
  const len = new Int32Array(w), top = new Int32Array(w); let maxLen = 0;
  for (let x = 0; x < w; x++) {
    let s = -1;
    for (let y = 0; y <= h; y++) {
      if (y < h && m[y * w + x]) { if (s < 0) s = y; continue; }
      if (s >= 0 && y - s > len[x]) { len[x] = y - s; top[x] = s; }
      s = -1;
    }
    if (len[x] > maxLen) maxLen = len[x];
  }
  if (maxLen < h * 0.4) return { ok: false, why: '학생 목록을 찾지 못함' };
  const strong = []; for (let x = 0; x < w; x++) if (len[x] >= maxLen * 0.97) strong.push(x);
  const t = median(strong.map(x => top[x])), b = median(strong.map(x => top[x] + len[x])) - 1;   // 중앙값: 바깥 흰 띠(더 긺)와 둥근 모서리(더 짧음)를 피함
  const L = strong[0], R = strong[strong.length - 1];
  // 2) 열: 바탕 비율이 낮은 세로 구간 = 카드
  const frac = new Float32Array(w).fill(1);
  for (let x = L; x <= R; x++) { let c = 0; for (let y = t; y <= b; y++) c += m[y * w + x]; frac[x] = c / (b - t + 1); }
  const sorted = Array.from(frac.slice(L, R + 1)).sort((p, q) => p - q); const lo = sorted[Math.floor(sorted.length * 0.1)];
  if (lo > 0.9) return { ok: false, why: '학생 카드가 보이지 않음', m, t, b };
  // 1~2px 끊김은 이음: 폭 960·700에서 흰 테두리와 그림이 섞인 세로줄이 바탕색이 되어 카드가 둘로 나뉨(진짜 틈은 16 × 배율)
  const card = Array.from(frac, v => v < (lo + 0.97) / 2);
  for (let x = 1; x + 2 < w; x++) if (!card[x] && card[x-1] && (card[x+1] || card[x+2])) card[x] = true;
  let cols = runsOf(w, x => card[x]).filter(r => r[1] - r[0] > (R - L) * 0.05);
  const cw = median(cols.map(r => r[1] - r[0] + 1));
  cols = cols.filter(r => Math.abs(r[1] - r[0] + 1 - cw) <= cw * 0.06).map(r => (r[0] + r[1]) / 2);
  if (cols.length < 2) return { ok: false, why: '카드 열을 찾지 못함', m, t, b };
  const step = median(cols.slice(1).map((c, i) => c - cols[i]));
  if (Math.abs(step / cw - PITCH / CARD_W) > 0.04) return { ok: false, why: '카드 배치가 학생 목록과 다름', m, t, b };
  // 모든 열에 맞는 간격·시작점(최소제곱). 비어 있거나 놓친 열은 간격으로 채움
  const idx = cols.map(c => Math.round((c - cols[0]) / step)), n = cols.length;
  const mi = idx.reduce((a, v) => a + v, 0) / n, mc = cols.reduce((a, v) => a + v, 0) / n;
  let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (idx[i] - mi) * (cols[i] - mc); sxx += (idx[i] - mi) ** 2; }
  const pitch = sxy / sxx, s = pitch / PITCH; let c0 = mc - mi * pitch;
  while (c0 - pitch - cw / 2 >= L - 2) c0 -= pitch;
  const centers = []; for (let c = c0; c + cw / 2 <= R + 2; c += pitch) centers.push(c);
  return { ok: true, m, t, b, L, R, s, centers };
}

// 가로줄마다 카드 가운데 부분의 대표색(중앙값)
function rowColor(img, y, x0, x1) {
  const { width: w, data: d } = img, r = [], g = [], b = [];
  for (let x = Math.max(0, Math.round(x0)); x <= x1 && x < w; x++) { const p = (y * w + x) * 4; r.push(d[p]); g.push(d[p+1]); b.push(d[p+2]); }
  return [median(r), median(g), median(b)];
}
const isWhite = c => Math.min(c[0], c[1], c[2]) >= 246 && c[2] - c[0] <= 6;    // 바탕(243,252,253)은 파랑이 빨강보다 10 큼
const isGray = c => Math.abs(c[0] - 125) <= 12 && Math.max(...c) - Math.min(...c) <= 9;

function findBand(img, lay) {
  const { width: w, data: d } = img, { t, b, s, centers } = lay;
  const x0 = Math.round(centers[0] - 90 * s), x1 = Math.round(centers[centers.length - 1] + 90 * s);
  // 카드의 값 칸도 색이 비슷할 수 있음 → 카드 사이 틈까지 띠 색이어야 띠(가운데 틈 하나는 글자가 있어 빼 줌)
  const gaps = centers.slice(1).map((c, i) => Math.round((c + centers[i]) / 2));
  const hit = runsOf(b - t + 1, i => {
    let q = 0; for (const x of gaps) { const p = ((i + t) * w + x) * 4; if (Math.abs(d[p] - BAND[0]) + Math.abs(d[p+1] - BAND[1]) + Math.abs(d[p+2] - BAND[2]) <= 30) q++; }
    if (q < gaps.length - 1) return false;
    let c = 0; for (let x = x0; x <= x1; x++) { const p = ((i + t) * w + x) * 4; if (Math.abs(d[p] - BAND[0]) + Math.abs(d[p+1] - BAND[1]) + Math.abs(d[p+2] - BAND[2]) <= 30) c++; }
    return c >= (x1 - x0 + 1) * 0.7;       // 글자(미보유)가 있는 줄도 폭의 95% 이상이 띠 색
  }).filter(r => r[1] - r[0] + 1 >= 10 * s);
  return hit.length ? { y0: hit[0][0] + t, y1: hit[hit.length - 1][1] + t } : null;
}

// 카드 아래 테두리 줄 찾기 → { y(테두리 마지막 줄), cells }
function findRows(img, lay) {
  const { width: w } = img, { m, t, b, s, centers } = lay, found = [];
  // 테두리 바로 위에는 값이 놓이는 어두운 띠가 있어야 카드(압축된 캡처에서 이름 글자 줄이 테두리로 잡히는 것을 막음)
  const dark = (y, c) => { const v = Math.round(y - 12 * s); if (v < t) return false; const q = rowColor(img, v, c - 95 * s, c + 75 * s); return q[0] + q[1] + q[2] < 480; };
  centers.forEach((c, col) => {
    const x0 = Math.round(c - 95 * s), x1 = Math.round(c + 75 * s);
    const solid = []; for (let y = t; y <= b; y++) { let n = 0; for (let x = x0; x <= x1; x++) n += m[y * w + x]; solid.push(n <= (x1 - x0 + 1) * 0.9); }   // 바탕만 있는 줄이 아님(그림과 흰 테두리가 섞인 줄은 바탕과 색이 비슷해 절반까지 바탕으로 잡힘)
    // 폭 1280에서는 그 섞인 줄 하나가 통째로 바탕색이 되기도 함 → 한 줄짜리 끊김은 이음
    for (let i = 1; i + 1 < solid.length; i++) if (!solid[i] && solid[i-1] && solid[i+1]) solid[i] = true;
    let seen = 0, white = 0, gray = 0;
    for (let i = 0; i < solid.length; i++) {
      if (!solid[i]) { seen = 0; white = gray = 0; continue; }
      seen++;
      const k = rowColor(img, i + t, x0, x1);
      white = isWhite(k) ? white + 1 : 0; gray = isGray(k) ? gray + 1 : 0;
      const need = Math.max(1, Math.floor(2 * s));
      if (seen < 30 * s || (white < need && gray < need)) continue;
      // 테두리 바로 아래가 바탕이어야 카드 끝(그림 속 흰 줄 제외)
      const after = Math.round(9 * s) + 1;                    // 그림자까지 지나 바탕이 나와야 함(이름은 18 아래부터)
      let clear = false;
      for (let j = i + 1; j <= i + after && j < solid.length; j++) if (!solid[j]) { clear = true; break; }
      const nx = i + 1 < solid.length ? rowColor(img, i + 1 + t, x0, x1) : [0, 0, 0];
      if (clear && !(white ? isWhite(nx) : isGray(nx)) && dark(i + t, c)) found.push({ col, y: i + t, kind: white ? 'owned' : 'unowned' });
    }
  });
  found.sort((p, q) => p.y - q.y);
  const rows = [];
  for (const f of found) {
    let r = rows.find(r => Math.abs(r.ys[0] - f.y) <= Math.max(2, 5 * s));
    if (!r) rows.push(r = { ys: [], cells: centers.map(() => 'empty') });
    r.ys.push(f.y); r.cells[f.col] = f.kind;
  }
  // 같은 줄에서 테두리를 놓친 칸: 값이 놓이는 어두운 띠가 있으면 카드가 있는 것(보유·미보유는 한 줄에 섞이지 않으므로 줄의 다수를 따름)
  for (const r of rows) {
    r.y = median(r.ys);
    const kind = r.cells.filter(k => k === 'owned').length * 2 >= r.ys.length ? 'owned' : 'unowned';
    r.cells = r.cells.map((k, i) => k === 'empty' && dark(r.y, centers[i]) ? kind : k);
  }
  return rows.map(r => ({ y: r.y, cells: r.cells }));
}

// ── 글자 비교 ──
// 후보 글자를 4배 크기로 그린 뒤 작업 배율(WS)로 줄임. 캡처가 작업 배율보다 작으면 그만큼 흐려지게 줄여 캡처와 맞춤.
const WS = 0.6, SS = 4;
const INK = {
  dark:  (r, g, b) => (240 - Math.max(r, g)) / 160,       // 이름·정렬(짙은 회색 글자). 노란 밑줄은 R·G가 밝아 사라짐
  white: (r, g, b) => (Math.min(r, g, b) - 150) / 100,    // 랭크 숫자(흰 글자)
};
const STYLE = {   // 기준 px. w·h = 비교하는 칸, size = 글자 크기, align, dx·dy = 글자 자리(가운데/왼쪽, 글자선)
  name: { w: 276, h: 44, size: 30.1, align: 'center', dx: 140.4, dy: 31.2, ink: INK.dark },
  rank: { w: 84,  h: 44, size: 31.6, align: 'left',   dx: 11.5,  dy: 34.6, ink: INK.white },
  sort: { w: 230, h: 48, size: 33.7, align: 'center', dx: 117.5, dy: 33.4, ink: INK.dark },
};
let tplCache = new Map();
function template(style, text, s) {
  const blur = Math.max(1 / WS, Math.round(10 / s) / 10);          // 캡처 한 픽셀의 크기(기준 px)
  const key = style + '|' + blur + '|' + text; let t = tplCache.get(key); if (t) return t;
  const S = STYLE[style], W = Math.round(S.w * WS), H = Math.round(S.h * WS), k = WS * SS;
  const cv = template.cv || (template.cv = document.createElement('canvas'));
  cv.width = W * SS; cv.height = H * SS;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.font = (S.size * k) + 'px ' + FONT; g.textAlign = S.align; g.textBaseline = 'alphabetic'; g.fillStyle = '#000';
  if (S.ls) g.letterSpacing = S.ls * k + 'px';                       // 상세 화면의 랭크 숫자(student_detail.js)만 씀
  g.fillText(text, (S.dx + (SHIFT[text] || 0)) * k, S.dy * k);
  const a = g.getImageData(0, 0, W * SS, H * SS).data, v = new Float32Array(W * H);
  // 상자 평균: 작업 픽셀 중심에서 blur 폭만큼
  const I = new Float32Array((W * SS + 1) * (H * SS + 1)), iw = W * SS + 1;
  for (let y = 0; y < H * SS; y++) { let r = 0; for (let x = 0; x < W * SS; x++) { r += a[(y * W * SS + x) * 4 + 3] / 255; I[(y + 1) * iw + x + 1] = I[y * iw + x + 1] + r; } }
  const hb = Math.max(SS / 2, Math.round(blur * k / 2));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const cx = (x + 0.5) * SS, cy = (y + 0.5) * SS;
    const xa = Math.max(0, cx - hb), xb = Math.min(W * SS, cx + hb), ya = Math.max(0, cy - hb), yb = Math.min(H * SS, cy + hb);
    v[y * W + x] = (I[yb * iw + xb] - I[ya * iw + xb] - I[yb * iw + xa] + I[ya * iw + xa]) / (4 * hb * hb);
  }
  let sum = 0, sq = 0; for (const q of v) { sum += q; sq += q * q; }
  t = { text, v, W, H, sum, var: sq - sum * sum / v.length };
  if (tplCache.size > 4000) tplCache = new Map();
  tplCache.set(key, t); return t;
}

// 캡처에서 비교 칸을 잉크 농도(0~1)로 뽑음. (x, y) = 칸 왼쪽 위(캡처 px)
function patch(img, style, x, y, s) {
  const S = STYLE[style], W = Math.round(S.w * WS), H = Math.round(S.h * WS), { width: w, height: h, data: d } = img;
  const v = new Float32Array(W * H), q = s / WS, n = Math.max(1, Math.ceil(q * 1.5));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let r = 0, g = 0, b = 0;
    for (let jj = 0; jj < n; jj++) for (let ii = 0; ii < n; ii++) {
      const X = Math.min(w - 1.001, Math.max(0, x + (i + (ii + 0.5) / n) * q - 0.5)), Y = Math.min(h - 1.001, Math.max(0, y + (j + (jj + 0.5) / n) * q - 0.5));
      const x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, p = (y0 * w + x0) * 4, p2 = p + w * 4;
      const a00 = (1 - fx) * (1 - fy), a10 = fx * (1 - fy), a01 = (1 - fx) * fy, a11 = fx * fy;
      r += d[p] * a00 + d[p+4] * a10 + d[p2] * a01 + d[p2+4] * a11;
      g += d[p+1] * a00 + d[p+5] * a10 + d[p2+1] * a01 + d[p2+5] * a11;
      b += d[p+2] * a00 + d[p+6] * a10 + d[p2+2] * a01 + d[p2+6] * a11;
    }
    const k = S.ink(r / n / n, g / n / n, b / n / n);
    v[j * W + i] = k < 0.12 ? 0 : k > 1 ? 1 : k;       // 0.12 미만: 목록 바탕의 옅은 점선
  }
  let sum = 0, sq = 0; for (const k of v) { sum += k; sq += k * k; }
  return { v, W, H, sum, var: sq - sum * sum / v.length };
}
function corr(p, t) {
  if (p.var < 1e-3 || t.var < 1e-3) return 0;
  let s = 0; const a = p.v, b = t.v; for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return (s - p.sum * t.sum / a.length) / Math.sqrt(p.var * t.var);
}
// 1등 b와 2등 c가 서로 다른 부분만 보고 어느 쪽인지: 1 = 완전히 b, 0 = 반반, -1 = 완전히 c
function separate(p, b, c) {
  let pb = 0, bb = 0; for (let i = 0; i < p.v.length; i++) { pb += p.v[i] * b.v[i]; bb += b.v[i] * b.v[i]; }
  const g = pb / bb || 1; let n = 0, q = 0;
  for (let i = 0; i < p.v.length; i++) { const e = p.v[i] / g, x = b.v[i] - c.v[i]; q += (e - c.v[i]) ** 2 - (e - b.v[i]) ** 2; n += x * x; }
  return n ? q / n : 0;
}
// 1등 글자를 세로로 나눠 가장 안 맞는 부분의 상관값(목록에 없는 이름은 한 글자만 달라도 여기서 떨어짐)
function weakest(p, t) {
  const { W, H } = p, ww = Math.round(26 * WS), used = [];
  for (let x = 0; x < W; x++) { let q = 0; for (let y = 0; y < H; y++) q += t.v[y * W + x] + p.v[y * W + x]; used.push(q > 0.5); }
  const a = used.indexOf(true), z = used.lastIndexOf(true); let worst = 1;
  for (let x = a; x <= Math.max(a, z - ww + 1); x += 3) {
    let n = 0, sp = 0, st = 0, pp = 0, tt = 0, pt = 0;
    for (let y = 0; y < H; y++) for (let i = x; i < x + ww && i < W; i++) { const e = p.v[y * W + i], f = t.v[y * W + i]; n++; sp += e; st += f; pp += e * e; tt += f * f; pt += e * f; }
    const c = (pt - sp * st / n) / Math.sqrt(Math.max(1e-6, (pp - sp * sp / n) * (tt - st * st / n)));
    if (c < worst) worst = c;
  }
  return worst;
}
// 후보 전부와 비교. (x, y) = 비교 칸 왼쪽 위, span = 자리 오차로 훑을 범위(기준 px)
function match(img, style, texts, x, y, s, span) {
  const grid = (cx, cy, r, st) => { const o = []; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = cx + i * st, Y = cy + j * st; o.push({ X, Y, p: patch(img, style, x + X * s, y + Y * s, s) }); } return o; };
  const T = texts.map(k => template(style, k, s));
  const best = (ps, ts) => ts.map(t => { let b = null; for (const q of ps) { const c = corr(q.p, t); if (!b || c > b.score) b = { t, score: c, q }; } return b; }).sort((p, q) => q.score - p.score);
  let r = best(grid(0, 0, 1, span), T);
  // 1등 자리 둘레에서 상위 후보만 다시(자리를 촘촘히)
  for (const st of [span / 2, span / 4]) r = best(grid(r[0].q.X, r[0].q.Y, 1, st), r.slice(0, 8).map(e => e.t));
  const a = r[0], c = r[1];
  return { text: a.t.text, score: a.score, second: c ? c.t.text : null, secondScore: c ? c.score : 0,
           sep: c ? separate(a.q.p, a.t, c.t) : 1, weak: weakest(a.q.p, a.t), dx: a.q.X, dy: a.q.Y };
}

// 이름을 믿는 기준. 샘플 3장(폭 800~2560)의 맞는 이름은 score 0.925·weak 0.858 이상이고,
// 정답을 목록에서 뺐을 때(플래너에 아직 없는 새 학생) 가장 비슷한 이름은 네루 → 메루 0.909·0.79, 히마리 → 미모리 0.889·0.82까지 나옴.
const NAME_SURE = 0.915, WEAK_SURE = 0.84, NAME_MIN = 0.85, WEAK_MIN = 0.7, SEP_MIN = 0.4;
const RANKS = Array.from({ length: 100 }, (_, i) => String(i + 1));
// 별 정렬의 버튼 글자는 「(노란 별 그림)의 수」 → 글자 "의 수"만 비교하고, 앞에 노란 별이 있는지는 색으로 따로 확인(다른 색 별이면 null)
const SORTS = { '인연 랭크': 'rank', '의 수': 'star', '이름': 'name' };
const SHIFT = { '의 수': 15 };      // 별 그림만큼 글자가 오른쪽으로 밀림 (기준 px)

function readName(img, names, c, y, s) {
  const r = match(img, 'name', names, c - STYLE.name.w / 2 * s, y + 9 * s, s, 1.6);
  r.sure = r.score >= NAME_SURE && r.weak >= WEAK_SURE && r.sep >= SEP_MIN;
  return r;
}
// 카드 아래 어두운 띠에 보이는 값
function readValue(img, c, y, s) {
  const { width: w, data: d } = img, y0 = Math.round(y - 58 * s), y1 = Math.round(y - 8 * s), x0 = Math.round(c - 122 * s), x1 = Math.round(c + 122 * s);
  const pink = [], star = []; let pinkN = 0, starN = 0;
  for (let x = x0; x <= x1; x++) {
    let a = 0, b = 0;
    for (let yy = y0; yy <= y1; yy++) {
      const p = (yy * w + x) * 4, R = d[p], G = d[p+1], B = d[p+2];
      if (R > 215 && B - G > 12 && R - G > 45) a++;                    // 하트 (분홍)
      if (R > 215 && G > 140 && R - B > 70 && G - B > 20) b++;         // 별 (노랑~주황)
    }
    pink.push(a); star.push(b); pinkN += a; starN += b;
  }
  const ext = v => { const lim = 3 * s, a = v.findIndex(q => q >= lim); let z = v.length - 1; while (z >= 0 && v[z] < lim) z--; return a < 0 ? null : [x0 + a, x0 + z]; };
  const area = s * s;
  if (pinkN > 500 * area && pinkN > starN) {
    const e = ext(pink), hw = (e[1] - e[0] + 1) / s;
    if (Math.abs(hw - HEART_W) <= 6) {
      const r = match(img, 'rank', RANKS, e[1] + 2 * s, y - 56 * s, s, 1.6);
      return { kind: 'rank', n: r.score >= 0.75 ? +r.text : null, sure: r.score >= 0.85 && r.weak >= 0.6 && r.sep >= SEP_MIN, ...info(r) };
    }
  }
  if (starN > 250 * area && starN > pinkN) {
    const e = ext(star), q = ((e[1] - e[0] + 1) / s + STAR_GAP) / STAR_P, n = Math.round(q), off = Math.abs((e[0] + e[1]) / 2 - c) / s;
    if (n >= 1 && n <= 5 && Math.abs(q - n) <= 0.25 && off <= 8) return { kind: 'star', n, sure: Math.abs(q - n) <= 0.15, width: q };
  }
  return { kind: 'other', n: null, sure: true };
}
const HEART_W = 40, STAR_P = 35.3, STAR_GAP = 9;
const info = r => ({ score: r.score, second: r.second, secondScore: r.secondScore, sep: r.sep, weak: r.weak });

function readSort(img, lay) {
  const S = STYLE.sort, last = lay.centers[lay.centers.length - 1];
  const x = last - 152 * lay.s, y = lay.t - 76 * lay.s;                 // 정렬 버튼 글자 가운데
  if (y - 24 * lay.s < 0) return { kind: null, score: 0 };
  const r = match(img, 'sort', Object.keys(SORTS), x - S.w / 2 * lay.s, y - 24 * lay.s, lay.s, 2.4);
  let kind = r.score >= 0.8 && r.sep >= SEP_MIN ? SORTS[r.text] : null;
  if (kind === 'star') {
    const { width: w, data: d } = img; let n = 0, y0 = Math.round(y - 20 * lay.s), y1 = Math.round(y + 20 * lay.s);
    for (let yy = y0; yy <= y1; yy++) for (let xx = Math.round(x - 60 * lay.s); xx < x; xx++) { const p = (yy * w + xx) * 4; if (d[p] > 215 && d[p+1] > 140 && d[p] - d[p+2] > 70 && d[p+1] - d[p+2] > 20) n++; }
    if (n < 200 * lay.s * lay.s) kind = null;
  }
  return { kind, text: r.text, ...info(r) };
}

// 스크롤 막대: 손잡이 (146,166,182), 바탕 (204,214,224). 목록 오른쪽 끝, 위아래로 목록보다 17·19 안쪽
const near = (d, p, c, tol) => Math.abs(d[p] - c[0]) + Math.abs(d[p+1] - c[1]) + Math.abs(d[p+2] - c[2]) <= tol;
function readBar(img, lay) {
  const { width: w, data: d } = img, { t, b, s, centers } = lay, x0 = Math.round(centers[centers.length - 1] + 158 * s);
  const kind = [];
  for (let y = t; y <= b; y++) { let th = 0, tr = 0; for (let x = x0 - 1; x <= x0 + 1; x++) { const p = (y * w + x) * 4; if (near(d, p, [146, 166, 182], 24)) th++; else if (near(d, p, [204, 214, 224], 24)) tr++; } kind.push(th >= 2 ? 2 : tr >= 2 ? 1 : 0); }
  const on = kind.filter(k => k).length;
  if (on < 20 * s) return { pos: null, top: true, bottom: true, none: true };
  const run = runsOf(kind.length, i => kind[i] === 2).sort((p, q) => q[1] - q[0] - p[1] + p[0])[0];
  if (!run || run[1] - run[0] < 8 * s) return { pos: null, top: false, bottom: false };
  const a = 17 * s, z = b - t - 19 * s, tol = Math.max(2, 4 * s);
  return { pos: Math.max(0, Math.min(1, (run[0] - a) / (z - a))), top: run[0] - a <= tol, bottom: z - run[1] <= tol };
}
// 고른 탭은 짙은 남색(22,55,87). All 탭의 왼쪽·오른쪽 끝 두 곳을 봄
function readTab(img, lay) {
  const { width: w, data: d } = img, y = Math.round(lay.t - 95 * lay.s); if (y < 0) return null;
  return [386, 526].every(x => near(d, (y * w + Math.round(lay.centers[0] + x * lay.s)) * 4, [22, 55, 87], 45)) ? 'all' : null;
}

const SIG = { top: 30, bottom: 64, dy: 4, nx: 8 };   // 위아래 흐려지는 곳은 뺌
function readSig(img, lay) {
  const { width: w, data: d } = img, { t, b, s, centers } = lay, n = Math.floor(((b - t) / s - SIG.top - SIG.bottom) / SIG.dy), nx = SIG.nx, v = new Uint8Array(n * centers.length * nx);
  let i = 0;
  for (let j = 0; j < n; j++) for (const c of centers) for (let k = 0; k < nx; k++) {
    let q = 0;
    for (let a = 0; a < 2; a++) for (let e = 0; e < 4; e++) {
      const y = Math.round(t + (SIG.top + (j + (a + 0.5) / 2) * SIG.dy) * s), x = Math.round(c + ((k + (e + 0.5) / 4) / nx - 0.5) * 240 * s), p = (y * w + x) * 4;
      q += d[p] * 0.3 + d[p+1] * 0.59 + d[p+2] * 0.11;
    }
    v[i++] = q / 8;
  }
  return { n, w: centers.length * nx, v };
}

function analyze(img, names, prev) {
  const lay = findLayout(img, prev);
  if (!lay.ok) return { ok: false, why: lay.why, students: [], rows: [] };
  const { s, t, b, centers } = lay, sort = readSort(img, lay), band = findBand(img, lay);
  const rows = [], students = [], links = []; let owned = 0, unowned = 0;
  for (const r of findRows(img, lay)) {
    if (band && r.y >= band.y0 - 2 && r.y <= band.y1 + 8 * s) continue;  // 띠 자체
    let state = 'ok';
    if (band && r.y > band.y1) state = 'below';
    else if (r.y - 60 * s < t + FADE * s) state = 'cut';                 // 값이 위쪽 흐려지는 곳에 걸림
    else if (r.y + 46 * s > b - FADE_B * s) state = 'cut';               // 이름이 아래쪽 흐려지는 곳에 걸림
    const row = rows.length; rows.push({ y: r.y, state, cells: r.cells });
    if (state === 'cut') {
      // 위쪽만 잘린 줄: 이름은 카드 아래에 있어 온전할 수 있음
      if (r.y + 9 * s >= t + FADE * s && r.y + 46 * s <= b - FADE_B * s) r.cells.forEach((k, col) => {
        if (k !== 'owned') return;
        const n = readName(img, names, centers[col], r.y, s);
        links.push({ row, col, name: n.sure ? n.text : null, sure: n.sure, guess: n.text, ...info(n), value: null, x: centers[col], y: r.y });
      });
      continue;
    }
    r.cells.forEach((k, col) => {
      if (k === 'unowned') unowned++;
      if (k !== 'owned' || state !== 'ok') return;
      owned++;
      const n = readName(img, names, centers[col], r.y, s), v = readValue(img, centers[col], r.y, s);
      const usable = v.n != null && sort.kind !== 'name' && (!sort.kind || sort.kind === v.kind);
      students.push({ row, col, name: n.score >= NAME_MIN && n.weak >= WEAK_MIN ? n.text : null, sure: n.sure, guess: n.text, ...info(n),
                      value: usable && v.sure ? { kind: v.kind, n: v.n } : null, shown: v, x: centers[col], y: r.y });
    });
  }
  return { ok: true, sort: sort.kind, sortInfo: sort, students, links, bar: readBar(img, lay), tab: readTab(img, lay), sig: readSig(img, lay), rows, band, owned, unowned, onlyUnowned: !band && !owned && unowned > 0,
           panel: { t, b, L: lay.L, R: lay.R }, scale: s, layout: { w: img.width, h: img.height, t, b, L: lay.L, R: lay.R, s, centers } };
}

root.BAStudent = { loadFont, analyze, findLayout, findRows, findBand, readValue, match, STYLE, SHIFT, SIG, clearTemplates: () => tplCache.clear() };
})(typeof window !== 'undefined' ? window : globalThis);
