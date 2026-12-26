// 헤일로 LP + BGM (12/26, 시험 페이지 test_halo_lp.html에서 옮김). index.html의 HaloLP.init에서 시작.
// 원본 halo_a1·p1.png(350px, 링 폭 150px)를 늘리면 흐려서, 띠 모양·조각 배치·색을 원본에서 재서 WebGL2로 다시 그림.
// 조각은 펼친 띠 그림(band)에 한 번 그리고, 셰이더가 원통에 감아 돌림 → 뒤쪽(안쪽 면)과 앞쪽 면이 서로 반대로 흐름
window.HaloLP = (() => {
let playing = () => false; // BGM이 나오는 중인지(init에서 연결)
const PI = Math.PI;
// 12/26 사용자 확정값. g = 빛(소리가 가장 작을 때~클 때의 밝기, 평소 대비 %), r = 회전(가장 느린 곡~빠른 곡, RPM 대비 %)
const TUNE = { gMin: 20, gMax: 200, rMin: 55, rMax: 290 }, RPM = 3;
const ERR = '음원을 못 불러왔습니다';
const VOL = .068; // 실제 음량(시험 페이지 볼륨 막대 50% = .085에서 20% 줄임, 사용자 요청). 12/27부터 음량 숫자 50일 때의 값

// 원본 PNG에서 잰 색
const PAL = {
  arona: { deep2:'#10a4ff', deep:'#00bfff', mid:'#5cd8ff', base:'#68fffc', mid2:'#72e8f8', tint:'#64f8d8', tint2:'#98f8d0', light:'#b8fffe', glow:[.72,1,1] },
  plana: { deep2:'#ff0010', deep:'#ff0322', mid:'#ff5674', base:'#ff6a9a', mid2:'#f96a86', tint:'#f860b8', tint2:'#f890cc', light:'#ffb8d0', glow:[1,.72,.82] },
};

// 펼친 띠: 가로 = 각도(-π~π, 0 = 정면 가운데), 세로 = 띠의 위→아래
function drawBand(p, W, H) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), X = a => (a / (2 * PI) + .5) * W;
  // [위 시작, 위 끝, 아래 끝, 아래 시작] 각도로 사다리꼴. 이음매(±π)를 넘는 조각은 양쪽에 한 번씩
  const quad = (t0, t1, b1, b0, fill, v0 = 0, v1 = 1) => {
    for (const o of [-W, 0, W]) {
      g.save(); g.translate(o, 0);
      if (Array.isArray(fill)) { // 가로 그러데이션
        const lg = g.createLinearGradient(X(Math.min(t0, b0)), 0, X(Math.max(t1, b1)), 0);
        fill.forEach((f, i) => lg.addColorStop(i / (fill.length - 1), f)); g.fillStyle = lg;
      } else g.fillStyle = fill;
      g.beginPath(); g.moveTo(X(t0), v0 * H); g.lineTo(X(t1), v0 * H); g.lineTo(X(b1), v1 * H); g.lineTo(X(b0), v1 * H); g.fill();
      g.restore();
    }
  };
  g.fillStyle = p.base; g.fillRect(0, 0, W, H);
  // 앞쪽(바깥 면)
  quad(-1.62, -1.02, -1.02, -1.62, [p.deep, p.deep2, p.mid2]);
  quad(-1.03, -.56, -.64, -1.03, p.mid2);
  quad(-.20, .02, -.05, -.27, [p.base, p.tint, p.base]);
  quad(-.363, -.204, -.300, -.308, p.light, .06, .80);
  quad(.055, .160, .197, -.045, p.light, .08, .95);
  quad(.60, 1.62, 1.62, .52, [p.base, p.mid, p.deep]);
  // 뒤쪽(안쪽 면)
  quad(1.60, 2.07, 2.13, 1.60, p.deep);
  quad(2.07, 2.29, 2.29, 2.13, p.mid);
  quad(2.86, 3.05, 3.12, 2.93, [p.base, p.tint, p.tint]);
  quad(3.05, 3.28, 3.24, 3.12, p.mid2);
  quad(3.28, 3.48, 3.49, 3.24, [p.tint2, p.tint2, p.base]);
  quad(3.59, 3.86, 3.86, 3.546, [p.mid, p.deep]);
  quad(3.84, 4.20, 4.20, 3.84, [p.deep, p.deep2]);
  quad(4.19, 4.663, 4.663, 4.19, [p.deep2, p.deep]);
  quad(3.59, 3.762, 3.705, 3.698, p.mid, 0, .85);
  quad(3.930, 3.940, 4.070, 3.850, p.base, .06, 1);
  return c;
}

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uRot, uTexW, uBeat, uMix; uniform vec3 uGlowA, uGlowP; uniform sampler2D uArona, uPlana; // uMix: 0 = Arona, 1 = Plana
out vec4 o;
const float PI = 3.14159265, RY = .378, BH = .113; // 원본 비율(가로 반지름 = 1): 세로 반지름, 띠 높이
float R;                                           // 가로 반지름(px)
vec4 band(float a, float v){
  float u = (a + uRot) / (2.*PI) + .5;
  float lod = log2(max(uTexW / (2.*PI*R) / max(abs(cos(a)), .02) / 3., 1.)); // 옆으로 갈수록 눌리므로 그만큼 흐린 단계를 읽음
  vec2 uv = vec2(fract(u), clamp(v,.01,.99)); lod = min(lod, 6.);
  vec3 c = mix(textureLod(uArona, uv, lod).rgb, textureLod(uPlana, uv, lod).rgb, uMix);
  float rim = smoothstep(.07, 0., min(v, 1.-v));   // 위아래 가장자리의 얇은 선
  return vec4(mix(c, c*.86, rim*.6), 1.);
}
vec4 over(vec4 a, vec4 b){ return a + b*(1.-a.a); }
void main(){
  R = uRes.x * .40;
  vec2 px = gl_FragCoord.xy; px.y = uRes.y - px.y;
  // 띠까지의 대략 거리: 띠 높이만큼 위아래로 옮긴 타원들 중 가장 가까운 것
  vec2 p0 = (px - uRes*.5)/R, e = vec2(1., RY); float dist = 9.;
  for (int i=0;i<9;i++) {
    vec2 t = p0 + vec2(0., (float(i)/8. - .5)*BH); float f = length(t/e);
    dist = min(dist, f < .001 ? RY : abs(f*(f-1.)/length(t/(e*e))));
  }
  vec4 sum = vec4(0.);
  const int N = 4;                                 // 픽셀마다 4×4번 계산해 가장자리를 매끈하게
  if (dist < .06)                   // 띠에서 먼 픽셀은 건너뜀(부하 줄이기)
  for (int i=0;i<N;i++) for (int j=0;j<N;j++) {
    vec2 q = (px - .5 + (vec2(i,j)+.5)/float(N) - uRes*.5) / R;
    vec4 c = vec4(0.);
    if (abs(q.x) < 1.) {
      float cs = sqrt(1.-q.x*q.x), a = asin(q.x);
      float vf = (q.y - RY*cs)/BH + .5, vb = (q.y + RY*cs)/BH + .5;
      if (vf > 0. && vf < 1.) c = band(a, vf);
      if (vb > 0. && vb < 1.) c = over(c, band(PI - a, vb));
    }
    sum += c;
  }
  sum /= float(N*N);
  // 빛 번짐
  float gl = .34*exp(-dist*dist/.0035) + .20*exp(-dist*dist/.022);
  gl = min(gl*(1. + .9*uBeat), .95);               // 소리 빛: 번짐이 밝아지고 띠도 살짝 하얘짐
  sum.rgb = mix(sum.rgb, vec3(sum.a), clamp(.2*uBeat, 0., .5));
  vec2 ed = min(px, uRes-px)/uRes; gl *= smoothstep(0., .08, min(ed.x, ed.y)); // 캔버스 끝에서 잘린 티가 안 나게
  o = over(sum, vec4(mix(uGlowA, uGlowP, uMix), 1.)*gl);
}`;

function makeHalo(cv) {
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) throw new Error('WebGL2를 쓸 수 없음');
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), u = { res: U('uRes'), rot: U('uRot'), beat: U('uBeat'), mix: U('uMix') };
  const TW = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  gl.uniform1f(U('uTexW'), TW);
  [['arona', 'uArona', 'uGlowA'], ['plana', 'uPlana', 'uGlowP']].forEach(([k, tex, glow], i) => { // 두 테마를 모두 올려 두고 uMix로 섞음
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawBand(PAL[k], TW, 256)); gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(U(tex), i); gl.uniform3fv(U(glow), PAL[k].glow);
  });
  return (rot, beat, mix) => {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h); gl.uniform2f(u.res, w, h); gl.uniform1f(u.rot, rot); gl.uniform1f(u.beat, beat); gl.uniform1f(u.mix, mix);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// [표시 이름, 위키 파일 경로, 음량(LUFS), BPM, 첫 박 위치(초)]. 음량·박은 12/26 음원을 직접 분석한 값. BPM 0 = 박이 뚜렷하지 않음.
// 12/26 사용자 즐겨찾기 43곡에서 Theme_09(Midsummer cat과 같은 음원)를 빼고, Pixel Time·Lovely Picnic도 뺀 뒤 彩りキャンバス를 더한 41곡 → Alkaline Tears도 빼서 40곡(사용자 요청)
const WIKI = 'https://static.wikitide.net/bluearchivewiki/';
// (Orch.) = 사운드 아카이브 오케스트라 앨범 음원(사용자 요청). Constant Moderato는 제목에 피아노 편곡이라 적혀 있어 안 붙임
// 순서(12/26 사용자 요청): 1번 Hifumi Daisuki, 나머지는 이름순(彩り = Irodori). Aoharu 4곡처럼 비슷한 이름·편곡은 일부러 떼어 놓음
const LIST = [
  ['Hifumi Daisuki (Orch.)', '6/6a/Sound_Archive_Orchestra_Hifumi_Daisuki.ogg', -13.1, 163, .258],
  ['0k@eri', '2/2f/Track_228_Mitsukiyo_0k%40eri.ogg', -10.1, 160, .005],
  ['Aoharu Band Arrange', 'e/ea/Theme_152_Title.ogg', -7.5, 100, .013],
  ['Bunny Bunny Carrot Carrot', 'd/d5/Track_94_Mitsukiyo_Bunny_Bunny_Carrot_Carrot.ogg', -7.3, 170, .006],
  ['Candy Step', '3/37/Track_222_Nor_Candy_Step.ogg', -9.2, 128, .001],
  ['Chilling Out', 'f/ff/Track_192_Nor_Chilling_Out.ogg', -16, 120, .006],
  ['Connected Sky (Night Arrange)', '9/9b/Track_338_KARUT_Connected_Sky_%28Night_Arrange%29.ogg', -8.5, 124, .007],
  ['Constant Moderato -Piano Arrange-', 'f/fa/Sound_Archive_Orchestra_Constant_Moderato_-Piano_Arrange.ogg', -17.9, 0, 0],
  ['Daily Routine (Orch.)', '4/40/Sound_Archive_Orchestra_Daily_Routine.ogg', -15.5, 116, .253],
  ['Midsummer cat', '3/39/Track_9_Mitsukiyo_Midsummer_cat.ogg', -9.5, 100, .013],
  ['Dolce Biblioteca', '4/42/Track_109_Mitsukiyo_Dolce_Biblioteca.ogg', -8.9, 90, .01],
  ['Fruitful Blossom', '6/69/Track_135_Mitsukiyo_Fruitful_Blossom.ogg', -10.2, 90, .005],
  ['Aoharu (Concert)', '2/23/Sound_Archive_Concert_Aoharu.ogg', -12.7, 100, .476],
  ['Guruguru Usagi', '1/12/Track_38_Mitsukiyo_Guruguru_Usagi.ogg', -8.9, 131, .003],
  ['彩りキャンバス', '1/1a/Track_180_Mitsukiyo_%E5%BD%A9%E3%82%8A%E3%82%AD%E3%83%A3%E3%83%B3%E3%83%90%E3%82%B9.ogg', -9.5, 180, .005],
  ['Koi is love', '8/86/Track_36_Mitsukiyo_Koi_is_love.ogg', -9.4, 120, .006],
  ['Kyrie Eleison', '9/9c/Track_136_Mitsukiyo_Kyrie_Eleison.ogg', -9.2, 0, 0],
  ['Lemonade Diary', '7/74/Track_26_Mitsukiyo_Lemonade_Diary.ogg', -11.6, 120, .006],
  ['Luminous Memory', '9/96/Theme_271_Title.ogg', -8.9, 0, 0],
  ['Midnight Trip (Orch.)', 'b/bc/Sound_Archive_Orchestra_Midnight_Trip.ogg', -17.6, 150, .303],
  ['Moment', '2/24/Track_55_Nor_Moment.ogg', -21, 0, 0],
  ['Aoharu Band Arrange (Orch.)', '3/32/Sound_Archive_Orchestra_Aoharu_Band_Arrange.ogg', -13, 100, .013],
  ['Morose Dreamer', '8/80/Track_35_Mitsukiyo_Morose_Dreamer.ogg', -13.9, 140, .001],
  ['NekoTime', 'e/e4/Track_239_Mitsukiyo_NekoTime.ogg', -9.1, 120, .131],
  ['Starry Night', '5/5c/Track_186_Mitsukiyo_Starry_Night.ogg', -11.9, 100, .013],
  ['Neo City Dive (Orch.)', 'c/c8/Sound_Archive_Orchestra_Neo_City_Dive.ogg', -12.7, 130, .431],
  ['Odekake', 'a/a7/Track_262_EmoCosine_Odekake.ogg', -10.5, 128, .008],
  ['Play Ball!', '0/07/Track_250_EmoCosine_Play_Ball%21.ogg', -6.7, 165, .005],
  ['Romantic Smile', '0/09/Track_10_Mitsukiyo_Romantic_Smile.ogg', -9.1, 117, .005],
  ['Shooting Stars', 'e/e2/Track_12_KARUT_Shooting_Stars.ogg', -13.3, 110, .013],
  ['Signal of Abydos (Orch.)', 'e/e7/Sound_Archive_Orchestra_Signal_of_Abydos.ogg', -12.3, 110, .446],
  ['RE Aoharu (Orch.)', 'a/a5/Sound_Archive_Orchestra_RE_Aoharu.ogg', -12.5, 180, .23],
  ['someday, sometime (Arrange)', '8/8a/Track_339.ogg', -13, 130, .037], // 정식 제목 미확인(나무위키: 67번 곡의 편곡)
  ['Sugar story', '9/92/Track_46_Nor_Sugar_story.ogg', -13.5, 144, .001],
  ['Tremendous Celebration', '3/3c/Track_226_7mai_Tremendous_Celebration.ogg', -8.2, 139, .009],
  ['Sweet Allegro', '1/10/Track_255_EmoCosine_Sweet_Allegro.ogg', -8.1, 120, .016],
  ['U mak3 m3 smil3', 'f/fe/Track_221_KARUT_U_mak3_m3_smil3.ogg', -10.2, 114, .004],
  ['Unwelcome School (Orch.)', '9/9f/Sound_Archive_Orchestra_Unwelcome_School.ogg', -11.3, 180, .167],
  ['Usagi Flap', 'c/cc/Track_113_Nor_Usagi_Flap.ogg', -7.6, 170, .006],
  ['Walkthrough', 'b/bc/Track_44_Nor_Walkthrough.ogg', -9.9, 160, .012],
];
const TRACKS = LIST.map((t, i) => `${i + 1}. ${t[0]}`); // 번호 = 목록 순서(셔플해도 그대로, 12/27 사용자 요청)
const BPMS = LIST.map(t => t[3]).filter(Boolean), BPM0 = Math.min(...BPMS), BPM1 = Math.max(...BPMS); // 가장 느린 곡·빠른 곡
const N = TRACKS.length, wrap = i => ((i % N) + N) % N;
const STEP = 50 * PI / 180;           // 트랙 하나 = 링 50°
const RX = .40, RY = .378, BH = .113; // 셰이더와 같은 비율(RX는 캔버스 폭 대비)

// box = #halo. opt.muted() = 소리 꺼짐, opt.hold() = 잠시 멈춰야 하는지(스캔 중). 준비에 실패하면 원래 이미지 헤일로를 그대로 둠
function init(box, opt) {
  const cv = document.createElement('canvas'); let draw;
  try { draw = makeHalo(cv); } catch (e) { console.warn('헤일로 LP를 쓸 수 없어 이미지로 표시', e); return; }
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const PLAY = 'M7 4.500v15L20 12z', PAUSE = 'M6 5h4v14H6zM14 5h4v14h-4z';
  const SHUF = 'M2 19.5C9.5 19 11.2 14.8 13 11.3 14.2 9 15.3 8.2 17 8.1V11l5.5-4.7L17 1.7v2.9C13.6 4.8 11.9 6.7 10.5 9.5 8.7 13.2 7.4 16 2 16.5zM2 4.5C5.9 4.8 8.2 6.1 9.7 8.1L8.2 10.8C7 9 5.3 7.8 2 7.5zM12.9 13.7C14 15.2 15.2 15.8 17 15.9V13l5.5 4.7L17 22.3v-2.9C14.3 19.2 12.7 18.1 11.4 16.5z'; // 리본 두 줄이 입체교차하는 모양(사용자가 시안 4번 선택)
  const ui = document.createElement('div'); ui.className = 'deck';
  ui.innerHTML = `<div class="names" aria-hidden="true"></div>
    <button type="button" class="grab" aria-label="BGM 재생·멈춤. 좌우 화살표 키로 곡 바꾸기"></button><div class="tgrab" aria-hidden="true"></div>
    <div class="ctl"><button type="button" class="prev" aria-label="이전 곡">${icon('M5 5h3v14H5zM20 5v14L9 12z')}</button><button type="button" class="play">${icon(PLAY)}</button><button type="button" class="next" aria-label="다음 곡">${icon('M16 5h3v14h-3zM4 5v14l11-7z')}</button><button type="button" class="shuf" aria-pressed="false">${icon(SHUF)}</button><span class="volw"><button type="button" class="vol" aria-expanded="false" title="BGM 음량"></button><span class="vpop"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5h3.5L11 5.5v13L6.5 14.5H3z"/><path class="w" d="M14.5 9.5a3.8 3.8 0 0 1 0 5M17.3 6.8a7.6 7.6 0 0 1 0 10.4"/></svg><span class="vbar" role="slider" tabindex="0" aria-label="BGM 음량" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100"><i></i></span></span></span></div><span class="sr" role="status"></span>`;
  ui.prepend(cv); box.append(ui); box.classList.add('lp'); box.removeAttribute('aria-hidden');
  const q = s => ui.querySelector(s), names = q('.names'), grab = q('.grab'), tgrab = q('.tgrab'), info = q('.sr'), shufBtn = q('.shuf'), playBtn = q('.play'), volBtn = q('.vol'), volBox = q('.volw'), volBar = q('.vbar');

  // on = 사용자가 재생을 누른 상태, held = 스캔 때문에 잠시 멈춤. 실제로 도는 것은 live()
  let on = false, held = false, rot = 0, speed = 0, last = performance.now(), lvl = 0, glowMul = 1, seen = true;
  // pos: 지금 정면에 온 트랙(소수 = 넘어가는 중, 끝없이 이어지고 표시할 때만 감음). target: 멈출 자리. vel: 초당 트랙 수
  let pos = 0, target = 0, vel = 0, track = 0, drag = null, err = false;
  // order: 자리 → 곡 번호. 셔플을 켜면 지금 곡은 제자리에 두고 나머지를 섞음(모든 곡이 다 나올 때까지 겹치지 않고, 이전 곡으로도 돌아갈 수 있음)
  let shuffle = false, order = TRACKS.map((_, i) => i);
  let vol = 50; // 음량 숫자 0~100(12/27 사용자 요청). 50 = VOL, 100 = 그 4배, 0 = 무음
  // axis: 곡 이름이 움직이는 방향. 'x' = 좌우(헤일로·버튼·자동), 'y' = 제목·헤일로에서 휠(다음 곡이 아래에), 'drag' = 제목 세로 끌기(다음 곡이 위에). 휠과 끌기의 방향이 반대인 것은 사용자 확정(12/27)
  let axis = 'x';
  const songAt = p => order[wrap(p)];
  const live = playing = () => on && !held;
  const showPlay = () => { playBtn.innerHTML = icon(on ? PAUSE : PLAY); playBtn.setAttribute('aria-label', on ? 'BGM 멈춤' : 'BGM 재생'); };
  // 12/26(사용자 요청): 마지막 곡·셔플·재생 중이었는지를 저장. 곡은 목록이 바뀌어도 찾게 음원 경로로. 「저장값 지우기」로는 안 지워짐
  // resume = 지난번에 재생 중이었는데 브라우저가 소리를 막아 첫 클릭·키 입력을 기다리는 중
  let resume = false, leaving = false;
  const KEY = 'bondPlanner.bgm';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ song: LIST[track][1], shuffle, vol, on: on || resume })); } catch (e) {} };
  const setOn = v => { on = v; showPlay(); bgm.start(); };
  const toggle = () => { resume = false; setOn(!on); save(); };
  const goTo = (t, ax = 'x') => { if (t !== target) axis = ax; target = t; const i = songAt(t); if (i !== track) { track = i; bgm.change(); save(); } };

  function setShuffle(v) {
    shuffle = v;
    if (v) {
      const rest = order.filter(i => i !== track);
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      rest.splice(wrap(target), 0, track); order = rest;
    } else { // 원래 순서로: 지금 곡이 정면에 그대로 있도록 자리만 옮김
      const d = track - wrap(target); order = TRACKS.map((_, i) => i); pos += d; target += d;
    }
    shufBtn.setAttribute('aria-pressed', v); shufBtn.title = v ? '셔플 끄기' : '셔플 켜기'; shufBtn.setAttribute('aria-label', '셔플');
  }

  // BGM: 위키 음원 주소를 <audio> 두 개로 번갈아 재생(하나는 줄이고 하나는 키움). 고른 곡만 그때 받음
  const bgm = (() => {
    const P = [0, 1].map(() => ({ a: new Audio(), i: -1, g: 0, goal: 0, sec: 1, k: 1 })); // g: 지금 페이드 값, goal: 목표, sec: 0↔1에 걸리는 시간
    const LOUD = -10.5;                               // 맞출 음량(LUFS, 목록의 중간쯤이라 전체 크기는 그대로)
    const END = 2;                                    // 끝나기 2초 전부터 다음 곡으로 겹쳐 넘김
    let cur = 0, timer = 0, duck = 1, out = .25, last = performance.now(), ctx = null;
    P.forEach(p => {
      p.a.crossOrigin = 'anonymous';
      // 키보드 미디어 키·브라우저가 직접 멈춘 경우: 화면도 멈춤으로 맞춤
      p.a.addEventListener('pause', () => { if (p.a.paused && !p.a.ended && p === P[cur] && p.goal && live() && !leaving) toggle(); });
    });
    const fade = (p, goal, sec) => { p.goal = goal; p.sec = sec; };
    function play(p, sec) {
      const i = p.i; err = false; wire(); fade(p, 1, sec);
      p.a.play().catch(e => {
        if (e.name === 'AbortError' || P[cur] !== p || p.i !== i || !live()) return; // 그 사이 다른 곡·멈춤을 고른 경우
        fade(p, 0, .1); p.i = -1; setOn(false); err = true;                              // 못 불러오면 멈추고 알림. 재생을 다시 누르면 다시 시도
      });
    }
    function start() {
      clearTimeout(timer); timer = 0;
      let p = P[cur];
      if (!live()) { if (p.goal) fade(p, 0, .7); return; }
      if (p.i !== track) {
        if (p.goal) fade(p, 0, .25);
        p = P[cur = 1 - cur]; p.a.pause(); p.g = 0; p.i = track; p.a.src = WIKI + LIST[track][1];
        p.k = Math.pow(10, (LOUD - LIST[track][2]) / 20);          // 곡마다 다른 원래 음량을 같은 크기로 맞춤
      }
      play(p, .8);
    }
    setInterval(() => {                               // 화면 그리기와 따로 돌려서 창이 가려져도 페이드가 이어지게
      const now = performance.now(), dt = Math.min((now - last) / 1000, 2); last = now;
      const h = !!opt.hold(), mute = opt.muted(); if (h !== held) { held = h; if (on) start(); }
      duck += ((drag && drag.live ? .35 : 1) - duck) * (1 - Math.exp(-dt / .12));  // 링을 끄는 동안 소리를 줄임
      P.forEach(p => {
        if (p.goal > p.g && p.a.readyState < 3) return;                            // 아직 받는 중이면 기다렸다가 키움
        p.g = p.goal > p.g ? Math.min(p.goal, p.g + dt / p.sec) : Math.max(p.goal, p.g - dt / p.sec);
        if (p.gn) p.gn.gain.setTargetAtTime(mute ? 0 : Math.max(0, Math.min(1, p.g * duck * VOL * (vol / 50) ** 2 * p.k)), ctx.currentTime, .015);
        if (!p.g && !p.goal && !p.a.paused) p.a.pause();
      });
      const p = P[cur], a = p.a, here = p.i === track;
      if (live() && here && !timer && !(drag && drag.live) && a.duration && (a.ended || a.duration - a.currentTime < END)) {
        out = END; goTo(target + 1); out = .25;
      }
      const t = err ? ERR : TRACKS[track];           // 화면 낭독기용(눈에는 곡 이름 자리로 보임)
      if (info.textContent !== t) info.textContent = t;
    }, 40);
    // 지금 들리는 소리 크기 0~1(곡별 음량 보정과 페이드 포함, 소리 끄기와는 무관). 부드럽게 만드는 일은 tick에서 함
    const buf = new Float32Array(2048);
    function level() {
      const p = P[cur];
      if (!p.an || p.i !== track || p.a.paused || !p.g) return 0;
      p.an.getFloatTimeDomainData(buf);
      let e = 0; for (const x of buf) e += x * x;
      const db = 10 * Math.log10(e / buf.length + 1e-9) + 20 * Math.log10(p.k);
      return p.g * Math.max(0, Math.min(1, (db + 26) / 16));
    }
    // 소리 길: 음원 → 크기 재기(an) → 음량(gn) → 스피커. 음원 사이트가 CORS를 열어 두어서 가능(crossOrigin 필요)
    function wire() {
      if (!ctx) {
        ctx = new AudioContext();
        P.forEach(p => {
          p.an = ctx.createAnalyser(); p.an.fftSize = 2048; p.gn = ctx.createGain(); p.gn.gain.value = 0;
          ctx.createMediaElementSource(p.a).connect(p.an); p.an.connect(p.gn); p.gn.connect(ctx.destination);
        });
      }
      if (ctx.state === 'suspended') ctx.resume();
    }
    // 클릭 없이 소리를 낼 수 있는지(브라우저 자동재생 허용 여부)
    async function allowed() {
      try { wire(); await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 400))]); return ctx.state === 'running'; } catch (e) { return false; }
    }
    return { start, level, allowed,
      change() { err = false; if (!live()) return; if (P[cur].goal) fade(P[cur], 0, out); clearTimeout(timer); timer = setTimeout(start, 250); } }; // 연달아 넘기면 마지막 곡만 받음
  })();

  // ---------- 손으로 돌리기 ----------
  let moved = false;
  const nameGap = () => parseFloat(getComputedStyle(slots[0]).fontSize) * 1.45; // 위아래로 움직일 때 곡 이름 사이 거리(px)
  const down = e => {
    moved = false; if (e.button || drag) return;
    const el = e.currentTarget, title = el === tgrab;
    const r = cv.getBoundingClientRect();
    // 링 뒤쪽(위쪽 가장자리)을 잡으면 반대 방향: 잡은 곳이 손을 따라오게
    const back = !title && (e.clientY - r.top - r.height / 2) / (r.width * RX * RY) < -.55;
    drag = { id: e.pointerId, title, vert: false, y: e.clientY, y0: e.clientY, x: e.clientX, x0: e.clientX, cx: r.left + r.width / 2, R: r.width * RX, dir: back ? -1 : 1, add: 0, live: false, log: [] };
    el.setPointerCapture(e.pointerId);
  };
  const move = e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.live) {
      const dx = Math.abs(e.clientX - drag.x0), dy = drag.title && e.pointerType === 'mouse' ? Math.abs(e.clientY - drag.y0) : 0; // 터치의 세로 끌기는 페이지 스크롤로 둠
      if (Math.max(dx, dy) < 5) return;
      drag.vert = dy > dx; axis = drag.vert ? 'drag' : 'x';
      drag.live = moved = true; vel = 0; box.classList.add('drag');
    }
    if (drag.vert) { // 제목이 손을 그대로 따라감. 아래로 = 다음 곡(다음 곡이 위에서 내려옴)
      const d = (e.clientY - drag.y) / nameGap() * STEP; drag.y = e.clientY;
      drag.add += d; drag.log.push([performance.now(), d]); return;
    }
    // 화면에서 움직인 거리 → 링 각도. 옆쪽은 눌려 보이므로 같은 거리라도 더 돎
    const s = ((e.clientX + drag.x) / 2 - drag.cx) / drag.R;
    const d = -drag.dir * (e.clientX - drag.x) / drag.R / Math.max(Math.sqrt(Math.max(1 - s * s, 0)), .45);
    drag.add += d; drag.log.push([performance.now(), d]);
    drag.x = e.clientX;
  };
  const end = e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (drag.live) {
      pos += drag.add / STEP; rot += drag.add;
      const t = performance.now() - 100;      // 놓기 직전 0.1초의 손 속도만 이어받음(멈췄다 놓으면 0)
      vel = Math.max(-14, Math.min(14, drag.log.reduce((a, [w, d]) => w > t ? a + d : a, 0) / STEP / .1));
      goTo(Math.round(pos + vel * (drag.vert ? .08 : .22)), axis); // 세게 튕기면 여러 곡을 넘어감
      speed = 0;
    }
    drag = null; box.classList.remove('drag');
  };
  for (const el of [grab, tgrab]) {
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end);
  }
  // 제목·헤일로에서 휠: 한 칸에 한 곡, 아래로 = 다음 곡(번호가 커짐, 12/27 사용자 확정). 잘게 들어오는 터치패드는 40px 모일 때마다, 최대 20ms에 한 곡
  let wAcc = 0, wAt = 0, wGo = 0;
  for (const el of [grab, tgrab]) el.addEventListener('wheel', e => {
    if (e.ctrlKey || !e.deltaY) return; // Ctrl+휠은 확대·축소
    e.preventDefault(); if (drag) return;
    const now = performance.now(), dy = e.deltaY * (e.deltaMode ? 33 : 1);
    if (now - wAt > 200 || dy * wAcc < 0) wAcc = 0;
    wAt = now; wAcc += dy;
    if (Math.abs(wAcc) < 40 || now - wGo < 20) return;
    wGo = now; wAcc = 0; goTo(target + Math.sign(dy), 'y');
  }, { passive: false });
  grab.addEventListener('click', () => { if (moved) { moved = false; return; } toggle(); });
  grab.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') goTo(target - 1); else if (e.key === 'ArrowRight') goTo(target + 1); else return;
    e.preventDefault();
  });
  playBtn.onclick = toggle; shufBtn.onclick = () => { setShuffle(!shuffle); save(); }; q('.prev').onclick = () => goTo(target - 1); q('.next').onclick = () => goTo(target + 1);

  // ---------- 음량: 평소엔 숫자, 누르면 세로 막대(12/27 사용자 요청, 시안 1+3 조합). 숫자를 바로 위아래로 끌어도 됨 ----------
  const setVol = v => {
    vol = Math.max(0, Math.min(100, Math.round(v))); volBtn.textContent = vol; volBtn.setAttribute('aria-label', 'BGM 음량 ' + vol);
    volBar.setAttribute('aria-valuenow', vol); volBar.firstChild.style.height = vol + '%';
  };
  const volOpen = v => { volBox.classList.toggle('open', v); volBtn.setAttribute('aria-expanded', v); };
  let vd = null, volMoved = false; // 숫자를 끄는 중: { id, y0, y, v, live }. 1.5px에 1씩, 위로 = 크게. 4px 넘게 움직이면 누르기가 아니라 끌기
  volBtn.addEventListener('pointerdown', e => {
    if (e.button || vd) return;
    volMoved = false; vd = { id: e.pointerId, y0: e.clientY, y: e.clientY, v: vol, live: false }; volBtn.setPointerCapture(e.pointerId);
  });
  volBtn.addEventListener('pointermove', e => {
    if (!vd || vd.id !== e.pointerId) return;
    if (!vd.live) { if (Math.abs(e.clientY - vd.y0) < 4) return; vd.live = volMoved = true; volBtn.classList.add('on'); }
    vd.v = Math.max(0, Math.min(100, vd.v + (vd.y - e.clientY) / 1.5)); vd.y = e.clientY; setVol(vd.v); // 끝에서 더 끌어도 되돌리면 바로 움직이게
  });
  const volEnd = e => { if (!vd || vd.id !== e.pointerId) return; if (vd.live) save(); vd = null; volBtn.classList.remove('on'); };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) volBtn.addEventListener(n, volEnd);
  volBtn.addEventListener('click', () => { if (volMoved) { volMoved = false; return; } volOpen(!volBox.classList.contains('open')); });
  addEventListener('pointerdown', e => { if (!volBox.contains(e.target)) volOpen(false); }, true); // 바깥을 누르면 닫힘
  let vb = null; // 막대를 누르거나 끄는 중인 포인터
  const volAt = e => { const r = volBar.getBoundingClientRect(), p = parseFloat(getComputedStyle(volBar).paddingTop); setVol((r.bottom - p - e.clientY) / (r.height - 2 * p) * 100); };
  volBar.addEventListener('pointerdown', e => { if (e.button || vb !== null) return; vb = e.pointerId; volBar.setPointerCapture(vb); volAt(e); });
  volBar.addEventListener('pointermove', e => { if (vb === e.pointerId) volAt(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) volBar.addEventListener(n, e => { if (vb === e.pointerId) { vb = null; save(); } });
  volBox.addEventListener('keydown', e => {
    if (e.key === 'Escape' && volBox.classList.contains('open')) { volOpen(false); volBtn.focus(); return; }
    const d = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[e.key]; if (!d) return;
    e.preventDefault(); setVol(vol + d); save();
  });

  // ---------- 그리기 ----------
  const slots = [-1, 0, 1].map(() => names.appendChild(document.createElement('span')));
  function drawNames() { // 곡 이름은 링 아래에서 좌우로 이동(사용자 선택). 멈추면 지금 곡만 보임
    const w = cv.clientWidth, h = cv.clientHeight, fs = parseFloat(getComputedStyle(slots[0]).fontSize), c = Math.round(pos);
    const mid = (h / 2 + (RY + BH / 2) * w * RX + h + 27) / 2 + .5; // 헤일로 아래 끝과 버튼 그림 위 끝(캔버스 아래 27px)의 한가운데. .5 = 글꼴이 위로 치우친 만큼
    slots.forEach((s, k) => {
      const i = c + k - 1, name = err && i === target ? ERR : TRACKS[songAt(i)]; if (s.textContent !== name) s.textContent = name; // 못 불러오면 곡 이름 자리에 알림
      s.style.opacity = Math.pow(Math.max(0, 1 - Math.abs(i - pos)), 1.4).toFixed(3);
      const o = i - pos, ox = axis === 'x' ? o * w * .4 : 0, oy = axis === 'x' ? 0 : (axis === 'y' ? o : -o) * fs * 1.45;
      s.style.transform = `translate(${(w / 2 + ox).toFixed(2)}px,${(mid + oy).toFixed(2)}px) translate(-50%,-50%) scale(${Math.min(1, (w + 64) / (s.offsetWidth || 1)).toFixed(3)})`; // 번호까지 붙어 너무 긴 제목(8번)은 화면 밖으로 나가지 않게 줄임
    });
  }
  // 테마 색: html[data-tone]을 따라감. 바꿀 때는 0.7초 뒤부터 1.6초에 걸쳐 서서히(머리말 배경 전환과 같은 박자)
  const toneNow = () => document.documentElement.dataset.tone === 'plana' ? 1 : 0;
  let tone = toneNow(), mix = tone, mix0 = tone, toneAt = -1e9;
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; }).observe(cv); // 스크롤해서 안 보이면 그리지 않음
  let dead = false;
  cv.addEventListener('webglcontextlost', () => { dead = true; if (on) toggle(); resume = false; ui.hidden = true; box.classList.remove('lp', 'drag'); }); // 그래픽이 끊기면 이미지 헤일로로. resume도 꺼야 버튼이 사라진 뒤 첫 클릭에 BGM이 켜지지 않음
  // 움직임은 스크립트로(윈도우 "애니메이션 효과"를 꺼도 돌게 — haloLoop와 같은 이유)
  (function tick(now) {
    if (dead) return;
    const dt = Math.min(Math.max(now - last, 0) / 1000, 1); last = now;
    const run = live(), raw = bgm.level();         // 커질 때 0.35초, 작아질 때 0.9초쯤에 걸쳐 따라감 → 번쩍이지 않고 서서히
    lvl += (raw - lvl) * (1 - Math.exp(-dt / (raw > lvl ? .35 : .9)));
    glowMul += ((run ? (TUNE.gMin + (TUNE.gMax - TUNE.gMin) * lvl) / 100 : 1) - glowMul) * (1 - Math.exp(-dt / (run ? .15 : .6))); // 멈추면 평소 밝기로
    if (drag && drag.live) {                       // 손으로 돌리는 중: 링·이름이 손을 그대로 따라감
      const d = drag.add; drag.add = 0; rot += d; pos += d / STEP; speed = 0;
    } else {
      // 놓으면 가던 속도를 이어받아 고른 트랙이 정면에 오도록 멈춤(임계 감쇠). 링도 같은 만큼 돎
      const W = { x: 7, drag: 36, y: 60 }[axis], x = pos - target, b = vel + W * x, k = Math.exp(-W * dt), nx = (x + b * dt) * k;
      vel = (vel - W * b * dt) * k;
      rot += (nx - x) * STEP; pos = target + nx;
      if (Math.abs(nx) < .0005 && Math.abs(vel) < .005) { pos = target; vel = 0; }
      // 회전 연동: 곡의 BPM만 따름(한 곡 안에서는 일정, 소리 크기와 무관). 박이 뚜렷하지 않은 곡은 90으로 침
      const vary = (TUNE.rMin + (TUNE.rMax - TUNE.rMin) * ((LIST[track][3] || 90) - BPM0) / (BPM1 - BPM0)) / 100;
      const goal = run ? RPM / 60 * 2 * PI * vary : 0;
      speed += (goal - speed) * (1 - Math.exp(-dt / (run ? .45 : .7))); // 턴테이블처럼 서서히 붙고 서서히 멈춤
      if (!run && speed < .003) speed = 0;
      rot += speed * dt;                           // LP처럼 위에서 봐서 시계 방향(앞쪽이 왼쪽으로)
    }
    rot = ((rot % (2 * PI)) + 2 * PI) % (2 * PI);
    if (toneNow() !== tone) { tone = toneNow(); mix0 = mix; toneAt = now; }
    const tk = Math.max(0, Math.min(1, (now - toneAt - 700) / 1600)); mix = mix0 + (tone - mix0) * tk * tk * (3 - 2 * tk);
    if (seen) {                                    // 제자리에서 둥실거리던 움직임은 뺌(12/26 사용자 요청). 테마 버튼의 하트 헤일로는 그대로 둥실
      draw(rot, (glowMul - 1) / .9, mix); drawNames();
    }
    requestAnimationFrame(tick);
  })(last);
  // ---------- 지난번 상태 이어받기 ----------
  let old = {}; try { old = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  { const i = LIST.findIndex(t => t[1] === old.song); if (i > 0) track = target = pos = i; }
  showPlay(); setShuffle(!!old.shuffle); setVol(Number.isFinite(old.vol) ? old.vol : 50);
  if (old.on) {
    resume = true;
    const go = () => { if (!resume) return; resume = false; off(); if (!on) setOn(true); };
    const first = () => setTimeout(() => { if (!navigator.userActivation || navigator.userActivation.hasBeenActive) go(); }, 0); // 누른 것이 재생 버튼이면 그 동작이 먼저 끝나게 한 박자 뒤에
    const EV = ['click', 'keydown'], off = () => EV.forEach(n => removeEventListener(n, first, true));
    EV.forEach(n => addEventListener(n, first, true));
    bgm.allowed().then(ok => { if (ok) go(); });
  }
  // 페이지를 떠날 때 브라우저가 멈춘 것은 사용자가 멈춘 것으로 치지 않음. 뒤로 가기로 돌아오면 이어서
  addEventListener('pagehide', () => { leaving = true; });
  addEventListener('pageshow', e => { leaving = false; if (e.persisted && on) bgm.start(); });
  box.haloLP = () => ({ on, resume, shuffle, vol, order, target, held, track, pos, axis, speed, glowMul, mix }); // 확인용
}
return { init, playing: () => playing() };
})();
