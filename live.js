// live.js — 12/20(사용자 결정, B안): 학생 인연 스탯·선물 선호를 SchaleDB에서 브라우저가 직접 받아 계산하고 하루 캐시.
//   data.js(내장본) 바로 다음, 메인 스크립트 전에 불러옴. 흐름:
//   ① 열 때(동기): localStorage에 검사 통과한 계산본이 있으면 BOND_DATA.chars를 그걸로 바꿈. 없거나 깨졌으면 내장본 그대로
//   ② 메인 스크립트가 BondLive.refresh() 호출(비동기): 캐시가 하루보다 오래됐을 때만 students·items를 받아 다시 계산 → 검사 통과 시 저장.
//      새 데이터는 다음에 열 때 반영(화면이 쓰는 도중에 학생 목록을 바꾸지 않으려고)
//   계산식은 tools/add.ps1과 같음(HANDOFF "SchaleDB 보충"): 선호 = ExpValue × (1 + 태그 겹침 수, 최대 3), 스탯 = FavorStatValue 7구간.
//   기존 학생(내장본에 있는 ID)은 계열 b·이름 n·줄임말 s를 내장본 그대로 두고 값만 SchaleDB로. 새 학생은 일본·글로벌 중 한 곳이라도 출시면 추가,
//   글로벌 미출시는 jp:1(한국 출시되면 자동으로 빠짐). 랭크별 XP·성급 상한은 SchaleDB에 없어 solver.js 고정값 그대로.
//   아티팩트(claude.ai)에서는 외부 fetch가 막혀 항상 내장본. SchaleDB는 CORS *.
(function () {
  const KEY = 'bondPlanner.live', VER = 2, DAY = 864e5, BASE = 'https://schaledb.com/data/kr/';
  const BUILT = '2026-12-20'; // 내장본(data.js) 만든 날 — data.js를 다시 만들면 같이 바꿈
  const COMMON = ['BC', 'Bc', 'ew']; // SchaleDB config CommonFavorItemTags
  const STAT = { AttackPower: 'atk', MaxHP: 'hp', HealPower: 'healing', DefensePower: 'def' }, ORDER = ['atk', 'hp', 'healing', 'def'];
  // 12/27(사용자 요청): t = 학생 스캔이 이름을 잘못 읽지 않았는지 확인하는 값. 구분(1 스트라이커·2 스페셜) + 공격 색 + 방어 색, 인게임 색 기준(R 빨강·Y 노랑·B 파랑·P 보라·T 청록. 분해 공격은 복합장갑과 같은 색), 모르는 타입은 ?. VER 1 → 2는 이 값이 없는 저장본을 버리려고
  const SQ = { Main: '1', Support: '2' }, ATK = { Explosion: 'R', Pierce: 'Y', Mystic: 'B', Sonic: 'P', Chemical: 'T' }, DEF = { LightArmor: 'R', HeavyArmor: 'Y', Unarmed: 'B', ElasticArmor: 'P', CompositeArmor: 'T' };
  const typeOf = s => (SQ[s.SquadType] || '?') + (ATK[s.BulletType] || '?') + (DEF[s.ArmorType] || '?');
  const D = window.BOND_DATA;
  if (!D) return;
  const BUILTIN = D.chars;
  D.from = { kind: 'builtin', built: BUILT };

  // 12/23: 번호(i)는 이미지 주소로 태그에 들어가므로 정수만 받음(SchaleDB 응답이나 저장값이 변조돼 글자가 들어오면 페이지에서 코드가 실행될 수 있었음)
  // 검사: 학생 수가 내장본보다 크게 줄지 않았고, 모든 학생이 스탯 7구간·선물 칸 수를 갖춤
  function ok(chars) {
    return Array.isArray(chars) && chars.length >= BUILTIN.length - 5 && chars.every(c => c && c.n && Number.isInteger(c.i) && c.i > 0 && c.st &&
      Object.keys(c.st).length && Object.values(c.st).every(a => Array.isArray(a) && a.length === 7 && a.every(Number.isFinite)) &&
      Array.isArray(c.sr) && c.sr.length === D.sr.length && Array.isArray(c.ssr) && c.ssr.length === D.ssr.length);
  }

  let cache = null;
  try { cache = JSON.parse(localStorage.getItem(KEY)); } catch (e) { cache = null; }
  if (cache && cache.v === VER && ok(cache.chars)) { D.chars = cache.chars; D.from = { kind: 'schale', at: cache.at, built: BUILT }; }
  else cache = null;

  function build(stu, itm) {
    const favor = Object.values(itm).filter(x => x && x.Category === 'Favor'), byN = new Map(favor.map(x => [x.Name, x]));
    const srI = D.sr.map(n => byN.get(n)), ssrI = D.ssr.map(n => byN.get(n));
    const miss = D.sr.concat(D.ssr).filter((n, k) => !(k < D.sr.length ? srI[k] : ssrI[k - D.sr.length]));
    if (miss.length) throw new Error('선물 이름 불일치: ' + miss.join(', '));
    const pref = (s, list) => {
      const t = new Set([...(s.FavorItemTags || []), ...(s.FavorItemUniqueTags || []), ...COMMON]);
      return list.map(it => it.ExpValue * (1 + Math.min(3, (it.Tags || []).filter(g => t.has(g)).length)));
    };
    const stats = s => {
      const st = {}, ty = s.FavorStatType || [], va = s.FavorStatValue || [];
      ORDER.forEach(k => { const ix = ty.findIndex(x => STAT[x] === k); if (ix >= 0) st[k] = va.map(v => v[ix]); });
      return st;
    };
    const rel = s => s.IsReleased || [];
    const list = Object.values(stu).filter(s => s && s.Id), byId = new Map(list.map(s => [s.Id, s]));
    const out = [], seen = new Set();
    for (const c of BUILTIN) {
      const s = byId.get(c.i); seen.add(c.i);
      if (!s) { out.push(c); continue; } // SchaleDB에서 빠진 학생은 내장본 값 유지
      const o = { b: c.b, n: c.n, i: c.i, s: c.s, t: typeOf(s), st: stats(s), sr: pref(s, srI), ssr: pref(s, ssrI) };
      if (!rel(s)[1]) o.jp = 1;
      out.push(o);
    }
    const names = new Set(out.map(c => c.n));
    const fresh = list.filter(s => !seen.has(s.Id) && !names.has(s.Name) && !(s.StyleId > 0) && (rel(s)[0] || rel(s)[1]) && (s.FavorStatType || []).length)
      .sort((a, b) => a.Id - b.Id);
    for (const s of fresh) {
      const alt = (s.FavorAlts || []).map(a => out.find(c => c.i === a)).find(Boolean);
      const b = alt ? alt.b : s.Name.replace(/\(.*\)$/, ''); // 계열: 기존 학생의 이격이면 그 계열, 아니면 괄호 앞 이름(add.ps1과 같음)
      const o = { b, n: s.Name, i: s.Id, s: s.Name, t: typeOf(s), st: stats(s), sr: pref(s, srI), ssr: pref(s, ssrI) };
      if (!rel(s)[1]) o.jp = 1;
      let pos = -1; out.forEach((c, k) => { if (c.b === b) pos = k + 1; });
      if (pos < 0) { pos = out.findIndex(c => c.b > b); if (pos < 0) pos = out.length; }
      out.splice(pos, 0, o); names.add(o.n);
    }
    return out;
  }

  // 반환: null(캐시가 아직 신선해 건너뜀) 또는 { changed, at, count, added }. 실패하면 reject(호출한 쪽이 내장본 유지)
  async function refresh(force) {
    if (!force && cache && Date.now() - cache.at < DAY) return null;
    if (!window.fetch) throw new Error('fetch 없음');
    const get = f => fetch(BASE + f + '.min.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
    const [stu, itm] = await Promise.all([get('students'), get('items')]);
    const chars = build(stu, itm);
    if (!ok(chars)) throw new Error('받은 데이터 검사 실패');
    const rec = { v: VER, at: Date.now(), chars };
    try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) {}
    cache = rec;
    return { changed: JSON.stringify(chars) !== JSON.stringify(D.chars), at: rec.at, count: chars.length, added: chars.length - D.chars.length };
  }
  window.BondLive = { refresh, KEY, BUILT };
})();
