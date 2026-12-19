// 계산을 화면과 분리해 돌린다: 시드를 바꿔 여러 번 풀고 가장 좋은 결과를 돌려준다
importScripts('solver.js');
onmessage = function (e) {
  var d = e.data, best = null;
  for (var i = 0; i < d.runs; i++) {
    var r = BondSolver.solve(d.input, Object.assign({}, d.opts, { seed: 1000 + i * 7919 }));
    if (!best || r.key > best.key + 1e-9) best = r;  // XP 우선, 같으면 스탯
    postMessage({ type: 'progress', i: i + 1, runs: d.runs, best: best.wtotal });
  }
  postMessage({ type: 'done', res: best });
};