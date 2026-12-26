// ◇ inventory_scanner/student_detail.js : 학생 상세 화면(한 명씩 넘기기)에서 이름·인연 랭크·노란 별 수 읽기 (student_scan.js 다음에 불러옴)
// v0.9: 걸린 시간(result().ms) = 첫 학생을 확정한 때부터 마지막 학생까지. 10초 넘게 비면(멈췄다 이어 함) 그 시간은 뺌
// v0.8: 이름을 확정하기 전에 구분(STRIKER·SPECIAL)·공격 색·방어 색이 그 학생과 맞는지도 확인(사용자 결정). 하나라도 다르면 '못 읽음'으로 돌림 → 플래너에 아직 없는 새 학생이 비슷한 이름의 학생으로 확정되던 문제를 줄임
//       색을 못 알아본 항목은 비교하지 않음(그 전과 같음). 셋이 모두 같은 학생끼리는 여전히 구분하지 못함
// v0.7: 한 번 못 읽으면 뒤의 학생도 줄줄이 못 읽던 문제(사용자 시험: 레이~미사키 등 44명 연속). 넘어가는 순간의 화면에서 하트를 2~3px 어긋난 자리로 기억하면 그 자리를 계속 썼음
//       → 자리는 모두 확실하게 읽었을 때만 기억하고, 기억한 자리로 못 읽으면 하트부터 다시 찾음
// v0.6: 최소 폭 800 → 1000. 실제 818 창에서 59명 중 31명을 못 읽었고, 캡처를 폭 800대로 줄인 시험에서 랭크 43을 11로 확정한 일도 있음(1000 이상은 정상). 작은 창은 보조 프로그램 v0.32가 스캔 동안 키움
//       창이 작아서 못 읽는 동안은 한 바퀴를 새로 세지 않음(멈추면 창이 원래 크기로 돌아가므로, 이어 할 때 처음부터 세지 않게)
// v0.5: 상세 화면을 0.7초 넘게 벗어났다가 다시 열면 그때 연 학생부터 한 바퀴를 셈(보조 프로그램 v0.28이 목록으로 나갔다가 첫 학생부터 시작하므로). 읽은 값은 그대로 둠
// v0.4: 멈춘 화면을 확정하는 시간 0.25 → 0.12초(student.html v0.3의 확인 간격 0.1초에 맞춤)
// v0.3: 칸에 맞춰 줄여 그린 긴 이름도 읽음(세리나·하나에(크리스마스))
// v0.2: 이름이 조금 좁게 그려진 화면도 읽음(실제 게임 창에서 이로하(수영복)를 못 읽던 문제)
// v0.1: 사용
//     await BAStudent.loadFont();
//     r = BADetail.read(canvas, names, layout, done, types)   // types = Map(이름 → '1RB' 같은 값, 플래너 data.js의 t. 없으면 색을 확인하지 않음), layout = 앞 화면의 r.layout(없어도 됨)
//       r: { ok, why, name, sure, guess, rank, star, layout, key, pic() }
//         why   읽지 못한 까닭: 'small'(창 폭 1000 미만) 'view'(상세 화면이 아님)
//         sure  이름·랭크·별을 모두 믿을 수 있음. false면 name은 null이고 guess에 가장 비슷한 이름
//         key   정보 칸의 이름 줄을 줄인 그림. BADetail.same(a, b)로 같은 화면인지 봄
//     S = BADetail.session(); st = S.add(r, 시각ms); S.idle(시각ms); out = S.result()
// 원리: 좌표는 모두 게임 폭 1990(16:9) 기준 px이고, 정보 칸의 분홍 하트를 찾아 거기서부터 잼(제목 표시줄·화면 비율이 달라도 되게).
//   글자는 student_scan.js의 match로 비교. 시험: dev/student_detail_lab.html (영상 27명, 폭 700~1990 모두 맞음)
'use strict';
(function (B, root) {
const BASE = 1990, MIN_W = 996;                     // 폭 1000 창(테두리가 빠지거나 더해질 수 있어 조금 작게)
const HEART = { w: 42 };                   // 분홍 부분의 폭(폭 800~1990에서 40.8~42.3)
const ink = {
  // 짙은 회색 숫자만. 하트 바깥의 파란 바탕은 뺌
  rank: (r, g, b) => (200 - Math.max(r, g, b)) / 110 * (1 - Math.min(1, Math.max(0, (b - r - 55) / 35))),
  name: (r, g, b) => (Math.min(r, g, b) - 120) / 120,
};
B.STYLE.drank = { w: 80, h: 60, size: 50, ls: -3, align: 'center', dx: 40, dy: 46, ink: ink.rank };   // 단위 0.5px(작은 글자라 두 배로 촘촘히)
B.STYLE.dname = { w: 400, h: 64, size: 40, align: 'left', dx: 14, dy: 48, ink: ink.name };
B.STYLE.dname2 = { ...B.STYLE.dname, ls: -0.4 };       // v0.2: 실제 게임 창(폭 1282)에서는 이름이 약 1% 좁게 그려져 긴 이름의 뒤쪽이 어긋남(이로하(수영복) 끝에서 -2.6px)
// v0.3: 칸보다 긴 이름(세리나(크리스마스) 등)은 게임이 글자를 줄여서 그림(40 → 36~38). 폭 270 넘는 이름만 작은 글자로도 비교
const LONG = [[38, -0.5], [38, -1], [37, 0], [37, -0.5], [37, -1], [36.5, -0.4], [36.5, -0.8], [36, 0], [36, -0.4]].map(([size, ls], i) => { B.STYLE['dlong' + i] = { ...B.STYLE.dname, size, ls }; return 'dlong' + i; });
let pen = null; const wide = new Map();
function isLong(name) {
  if (!wide.has(name)) { if (!pen) { pen = document.createElement('canvas').getContext('2d'); pen.font = B.STYLE.dname.size + 'px BAStudentM'; } wide.set(name, pen.measureText(name).width > 270); }
  return wide.get(name);
}
const RANKS = Array.from({ length: 100 }, (_, i) => String(i + 1));
const CAP = { 1: 10, 2: 10, 3: 20, 4: 30, 5: 100 };  // 성급별 랭크 상한(플래너 CAP과 같음)

// 하트 찾기: 하트 크기의 분홍 덩어리이고 아래쪽 둘레가 남색. 숫자의 흰 테두리가 하트를 위아래로 가르므로 세로로 가까운 조각은 이음
function hearts(img, k) {
  const { width: w, height: h, data: d } = img, m = new Uint8Array(w * h), out = [], st = [], gap = Math.round(29 * k);
  for (let i = 0, p = 0; i < m.length; i++, p += 4) if (d[p] > 215 && d[p] - d[p+1] > 40 && d[p+2] - d[p+1] > 8) m[i] = 1;
  for (let x = 0; x < w; x++) {
    let last = -1e6;
    for (let y = 0; y < h; y++) if (m[y * w + x]) { if (y - last <= gap) for (let q = last + 1; q < y; q++) m[q * w + x] = 1; last = y; }
  }
  const navy = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return false; const p = (y * w + x) * 4; return d[p+2] - d[p] > 40 && d[p] < 90; };
  for (let i = 0; i < m.length; i++) if (m[i] === 1) {
    let x0 = w, x1 = 0, y0 = h, y1 = 0; st.push(i); m[i] = 2;
    while (st.length) {
      const j = st.pop(), x = j % w, y = j / w | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x && m[j-1] === 1) { m[j-1] = 2; st.push(j - 1); } if (x < w - 1 && m[j+1] === 1) { m[j+1] = 2; st.push(j + 1); }
      if (m[j-w] === 1) { m[j-w] = 2; st.push(j - w); } if (m[j+w] === 1) { m[j+w] = 2; st.push(j + w); }
    }
    const W = x1 - x0 + 1, H = y1 - y0 + 1, q = W / HEART.w / k;          // q: 폭으로 짐작한 배율과의 비
    if (q < 0.7 || q > 1.4 || W / H < 0.95 || W / H > 1.45) continue;
    if (navy(x0 + 2 * k, y1 - 1) && navy(x1 - 2 * k, y1 - 1) && navy((x0 + x1) / 2, y1 + 5 * k)) out.push({ x: x0, y: y0, q });
  }
  return out;
}
const readRank = (img, x, y, k) => B.match(img, 'drank', RANKS, x + 2 * k, y + 2 * k, k / 2, 3);

// 노란 별: 이어진 폭 ÷ 별 간격 21.6
function readStar(img, x, y, k) {
  const { width: w, height: h, data: d } = img, x0 = Math.round(x + 313 * k), x1 = Math.min(w, Math.round(x + 523 * k)), y0 = Math.max(0, Math.round(y - 3 * k)), y1 = Math.min(h, Math.round(y + 39 * k)), col = [];
  for (let i = x0; i < x1; i++) { let n = 0; for (let j = y0; j < y1; j++) { const p = (j * w + i) * 4; if (d[p] > 200 && d[p+1] > 140 && d[p] - d[p+2] > 90 && d[p+1] - d[p+2] > 50) n++; } col.push(n); }
  const lim = Math.max(1, 2 * k), a = col.findIndex(q => q >= lim); let z = col.length - 1; while (z >= 0 && col[z] < lim) z--;
  if (a < 0) return { n: null, sure: false };
  const q = (z - a + 1) / k / 21.6, n = Math.round(q), right = (x0 + z - x) / k;      // 별은 오른쪽 끝이 늘 같은 자리(시험에서 453~456)
  return { n: n >= 1 && n <= 5 ? n : null, q, sure: n >= 1 && n <= 5 && Math.abs(q - n) <= 0.3 && Math.abs(right - 455) <= 10, x: x0 + a, right };
}
// 이름: 별이 비교 칸에 들어오므로 별부터 오른쪽을 바탕색으로 지우고 비교
function readName(img, names, x, y, k, star) {
  const { width: w, height: h } = img, d = new Uint8ClampedArray(img.data);
  if (star.x) for (let j = Math.max(0, Math.round(y - 20 * k)); j < Math.min(h, y + 55 * k); j++) for (let i = Math.max(0, Math.round(star.x - 5 * k)); i < w; i++) { const p = (j * w + i) * 4; d[p] = 20; d[p+1] = 60; d[p+2] = 110; }
  const m = { width: w, height: h, data: d }, go = (style, list = names) => B.match(m, style, list, x + 36 * k, y - 16 * k, k, 1.6), a = go('dname');
  if (nameOk(a)) return a;
  let b = a;
  if (a.score >= 0.8) { const c = go('dname2'); if (c.score > b.score) b = c; }       // v0.2: 확신하지 못할 때만 좁은 글자로 한 번 더
  if (nameOk(b)) return b;
  // 화면의 이름이 실제로 길 때만(흰 글자가 이름 시작에서 250 넘게 이어짐)
  let far = 0; for (let j = Math.round(y); j < Math.min(h, y + 38 * k); j++) for (let i = Math.round(x + 300 * k); i < Math.min(w, x + 345 * k); i++) { const p = (j * w + i) * 4; if (Math.min(d[p], d[p+1], d[p+2]) > 180) far++; }
  const long = far > 20 * k * k ? names.filter(isLong) : [];
  if (long.length) for (const s of LONG) { const c = go(s, long); if (nameOk(c) === nameOk(b) ? c.score + c.weak > b.score + b.weak : nameOk(c)) b = c; }
  return b;
}
// v0.8 타입: '1RB' = 구분(1 STRIKER·2 SPECIAL) + 공격 색 + 방어 색. 못 알아본 자리는 '?'
//   색은 영상(전체 화면)과 창 캡처에서 잰 값의 가운데(둘의 차이는 채널당 15 안팎)
const PLATE = { R: [152, 8, 7], Y: [193, 135, 1], B: [30, 108, 157], P: [160, 83, 171], T: [19, 121, 115] }, ROLE = { 1: [249, 80, 40], 2: [12, 119, 245] };
const BOX = { role: [470, 10, 566, 38], atk: [255, 105, 362, 143], def: [243, 161, 350, 199] };   // 하트 왼쪽 위에서부터
function vote(img, x, y, k, box, set, near, min) {   // 가까운 색의 점을 세어 가장 많은 것. 넓이의 min보다 적거나 2등이 1등의 1/4을 넘으면 '?'
  const { width: w, height: h, data: d } = img, x0 = Math.round(x + box[0] * k), x1 = Math.min(w, Math.round(x + box[2] * k)), y0 = Math.round(y + box[1] * k), y1 = Math.min(h, Math.round(y + box[3] * k)), ks = Object.keys(set), n = ks.map(() => 0);
  let all = 0;
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
    const p = (j * w + i) * 4; all++;
    for (let q = 0; q < ks.length; q++) { const c = set[ks[q]]; if (Math.abs(d[p] - c[0]) <= near && Math.abs(d[p+1] - c[1]) <= near && Math.abs(d[p+2] - c[2]) <= near) { n[q]++; break; } }
  }
  const top = Math.max(...n), i = n.indexOf(top), rest = Math.max(0, ...n.filter((_, q) => q !== i));
  return all && top >= all * min && rest * 4 <= top ? ks[i] : '?';
}
const readType = (img, x, y, k) => vote(img, x, y, k, BOX.role, ROLE, 40, 0.04) + vote(img, x, y, k, BOX.atk, PLATE, 30, 0.35) + vote(img, x, y, k, BOX.def, PLATE, 30, 0.35);
const typeFit = (a, b) => typeof b !== 'string' || b.length !== 3 || [0, 1, 2].every(i => a[i] === '?' || b[i] === '?' || a[i] === b[i]);
function keyOf(img, x, y, k) {     // 이름·랭크 줄을 가로 60 × 세로 6칸으로
  const { width: w, height: h, data: d } = img, v = new Uint8Array(360); let i = 0;
  for (let j = 0; j < 6; j++) for (let c = 0; c < 60; c++) {
    let q = 0;
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const X = Math.min(w - 1, Math.round(x + (c + (b + .5) / 3) * 9 * k)), Y = Math.min(h - 1, Math.max(0, Math.round(y + (j + (a + .5) / 3) * 6.5 * k))), p = (Y * w + X) * 4; q += Math.min(d[p], d[p+1], d[p+2]); }
    v[i++] = q / 9;
  }
  return v;
}
const same = (a, b) => { if (!a || !b) return false; let s = 0, big = 0; for (let i = 0; i < a.length; i++) { const e = Math.abs(a[i] - b[i]); s += e; if (e > 60) big++; } return s / a.length < 4 && big < 4; };

const NAME = { score: 0.9, weak: 0.7, sep: 0.4 }, RANK = { score: 0.6, sep: 0.45, gap: 0.03 };
const nameOk = n => n.score >= NAME.score && n.weak >= NAME.weak && n.sep >= NAME.sep;
function read(canvas, names, prev, done, types) {   // done: 이미 확정한 화면의 key. 같은 화면이면 비교하지 않고 { skip: true }
  const w = canvas.width, h = canvas.height;
  if (w < MIN_W) return { ok: false, why: 'small' };
  // 정보 칸은 왼쪽 아래 → 그 부분만 봄
  const oy = Math.floor(h * 0.55), img = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, oy, Math.ceil(w * 0.36), h - oy);
  const lay = prev && prev.w === w && prev.h === h ? prev : null, kw = w / BASE;
  if (lay && done && same(keyOf(img, lay.x, lay.y, lay.k), done)) return { ok: true, skip: true, layout: lay };
  const look = (x, y, k) => { const r = readRank(img, x, y, k), star = readStar(img, x, y, k), n = readName(img, names, x, y, k, star); return { x, y, k, r, star, n, v: n.score + r.score }; };
  let at = null;
  for (const e of hearts(img, lay ? lay.k : kw)) {
    if (e.x > w * 0.2) continue;
    if (lay) { if (Math.abs(e.x - lay.x) <= 3 && Math.abs(e.y - lay.y) <= 3) { at = look(lay.x, lay.y, lay.k); break; } continue; }
    let b = look(e.x, e.y, kw);
    // 배율은 창 폭으로 정함. 글자가 안 맞으면(예: 화면 비율에 따라 크기가 다름) 하트 크기로 짐작한 배율도 비교해 더 잘 맞는 쪽
    if (b.n.score < 0.88) for (const t of [0.95, 0.975, 1, 1.025, 1.05]) { const c = look(e.x, e.y, kw * e.q * t); if (c.v > b.v + 0.05) b = c; }
    if (b.r.score >= RANK.score && (!at || b.v > at.v)) at = b;
  }
  if (!at) return lay ? read(canvas, names, null, null, types) : { ok: false, why: 'view' };
  const { x, y, k, r, star, n } = at;
  const rankSure = r.score >= RANK.score && r.sep >= RANK.sep && r.score - r.secondScore >= RANK.gap, nameSure = nameOk(n);
  const rank = rankSure ? +r.text : null, stars = star.sure ? star.n : null, fit = rank == null || stars == null || rank <= CAP[stars], seen = nameSure && rankSure && star.sure && fit;
  const type = readType(img, x, y, k), typeOk = !types || typeFit(type, types.get(n.text)), sure = seen && typeOk;   // v0.8
  if (lay && !seen) { const again = read(canvas, names, null, null, types); if (again.ok && (again.sure || again.info.n.score + again.info.r.score > at.v)) return again; }   // v0.7
  return { ok: true, sure, name: sure ? n.text : null, guess: n.text, rank, star: stars, layout: sure ? { w, h, x, y, k } : null, key: keyOf(img, x, y, k), info: { n, r, star, nameSure, rankSure, fit, type, typeOk },
    pic: () => { const c = document.createElement('canvas'); c.width = 280; c.height = 30; c.getContext('2d').drawImage(canvas, x - 8 * k, oy + y - 8 * k, 523 * k, 56 * k, 0, 0, 280, 30); return c.toDataURL('image/webp', .8); } };
}

// ── 여러 명 모으기 ──
// 같은 화면이 두 번(또는 CONFIRM ms 동안 그대로) 읽혀야 받아들임: 넘어가는 순간의 섞인 화면을 거르기 위해
const GAP = 700;       // v0.5: 이보다 오래 상세 화면이 안 보이면 한 바퀴를 새로 셈(넘어가는 순간의 섞인 화면은 훨씬 짧음)
const CONFIRM = 120;   // v0.4: 250 → 120
const PAUSE = 10000;   // v0.9
function session() {
  let spent = 0, tick = null;
  const got = new Map(), order = [], passed = new Set(), clash = new Map(), unread = [];   // passed: 한 번만 스치고 확정 못 한 이름
  let pend = null, last = null, lap = false, laps = 0, idleRun = 0, fast = 0, gone = null, run = [];       // run: 이번 바퀴에서 읽은 순서(이름)
  function take(now) {
    if (tick != null && now - tick <= PAUSE) spent += now - tick; tick = now;
    const r = pend.r; pend.done = true;
    if (!r.sure) {
      if (!unread.some(u => same(u.key, r.key))) unread.push({ key: r.key, guess: r.guess, rank: r.rank, star: r.star, pic: r.pic() });
      return { state: 'unread', r };
    }
    const old = got.get(r.name); passed.delete(r.name);
    if (!run.includes(r.name)) run.push(r.name);
    if (run.length > 2 && r.name === run[0] && last !== run[0] && last !== run[1]) lap = true, laps++;      // 둘째에서 되돌아온 것이 아니면 한 바퀴
    idleRun = old ? idleRun + 1 : 0; if (run.length === 2 && idleRun >= 4) lap = true, laps++;      // 두 명뿐이면(필터) 네 번 이어서 이미 읽은 학생만 나올 때
    last = r.name;
    if (old) {
      if (old.rank === r.rank && old.star === r.star) return { state: 'again', r };
      clash.set(r.name, [old, { rank: r.rank, star: r.star }]); return { state: 'clash', r };               // 같은 이름인데 값이 다름: 비슷한 이름의 다른 학생일 수 있음
    }
    got.set(r.name, { rank: r.rank, star: r.star }); order.push(r.name);
    return { state: 'new', r };
  }
  function add(r, now) {
    if (!r.ok) { pend = null; if (gone == null && r.why !== 'small') gone = now; return { state: 'none', why: r.why }; }
    if (gone != null) { if (now - gone >= GAP) run = [], last = null, idleRun = 0; gone = null; }
    if (pend && same(pend.r.key, r.key)) {
      if (pend.done) return { state: 'same', r: pend.r };
      if (r.sure === pend.r.sure && r.guess === pend.r.guess && r.rank === pend.r.rank && r.star === pend.r.star) return take(now);
      pend = { r, at: now, done: false }; return { state: 'wait' };
    }
    if (pend && !pend.done && pend.r.sure && !got.has(pend.r.name)) { passed.add(pend.r.name); fast = now; }
    pend = { r, at: now, done: false };
    return { state: 'wait' };
  }
  // 화면이 멈춰 새 프레임이 안 오는 동안에도 확정되게(부르는 쪽이 주기적으로)
  const idle = now => pend && !pend.done && now - pend.at >= CONFIRM ? take(now) : null;
  return { add, idle, get doneKey() { return pend && pend.done ? pend.r.key : null; }, get count() { return got.size; }, get lap() { return lap; }, get laps() { return laps; }, get passed() { return [...passed]; }, get unread() { return unread.length; }, get clash() { return clash.size; }, tooFast: now => fast && now - fast < 1500,
    result: () => ({ lap, ms: Math.round(spent), students: order.filter(n => !clash.has(n)).map(n => ({ name: n, ...got.get(n) })), passed: [...passed], clash: [...clash].map(([name, v]) => ({ name, values: v })), unread: unread.map(({ guess, rank, star, pic }) => ({ guess, rank, star, pic })) }) };
}
root.BADetail = { read, session, same, hearts, MIN_W, CAP };
})((typeof window !== 'undefined' ? window : globalThis).BAStudent, typeof window !== 'undefined' ? window : globalThis);
