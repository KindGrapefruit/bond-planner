// 계산을 화면과 분리해 돌린다. 12/27: 한 번에 한 회차(시드)만 풀어 돌려줌 — index.html의 run()이 워커 여러 개에 8회를 나눠 주고 가장 좋은 결과를 고름
importScripts('solver.js');
onmessage = function (e) {
  var d = e.data;
  postMessage({ i: d.i, res: BondSolver.solve(d.input, d.opts) });
};
