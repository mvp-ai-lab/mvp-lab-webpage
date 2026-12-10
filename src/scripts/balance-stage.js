// The LLaVA-OneVision-1.5 card: the open training data, as dots.
//
//   tail     the pretraining pairs stacked by visual concept: a few huge columns and a long, low tail
//   balance  concept balancing: dots leave the head for the tail and the skyline flattens
//   pack     offline packing: the dots drop into a few dense rows of samples laid end to end
//   stages   the rows run through the three training stages
// Every dot stands for a batch of samples; the shapes are a drawing of the idea, not a plot of the data.
// The figures shown beside it (85M, 22M, ~11x) are the published ones (see src/content/blog/llava-onevision-1-5.md).
//
// One draw call, everything in clip space. Events: 'ready', 'phase' ({ name, index }), 'tick' ({ t, pack }), 'loop'.
import * as THREE from 'three';

const N = 4200, COLS = 24, WIDE = 6;                 // dots, concept columns, dots across a column
const X0 = -0.82, X1 = 0.82, BASE = -0.5, DY = 0.007;
const ROWS = 5;

export const PHASES = [
  { name: 'tail', at: 0 },
  { name: 'balance', at: 3.4 },
  { name: 'pack', at: 7 },
  { name: 'stages', at: 10.4 },
  { name: 'fade', at: 14.6 },
];
export const LOOP = 15.6;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));

const VERT = /* glsl */ `
  uniform float uIn, uBal, uPack, uFlow, uFade, uTime, uPx;
  attribute vec2 aA, aB, aC;         // where the dot sits: long tail · balanced · packed
  attribute vec3 aCol;               // column (0..1) before and after balancing · which packed sample
  attribute vec3 aSeed;
  varying vec3 vColor;
  varying float vAlpha;

  float ease(float x) { return x * x * (3.0 - 2.0 * x); }
  vec3 brand(float x) {
    vec3 I = vec3(0.50, 0.40, 1.0), B = vec3(0.24, 0.66, 0.96), T = vec3(0.30, 0.90, 0.84);
    return x < 0.5 ? mix(I, B, x * 2.0) : mix(B, T, x * 2.0 - 1.0);
  }

  void main() {
    float a = ease(clamp(uIn * 1.6 - aA.y * 0.5 - 0.3 - aSeed.x * 0.2, 0.0, 1.0));
    float moved = step(0.002, distance(aA, aB));
    float b = ease(clamp(uBal * 1.7 - aSeed.y * 0.7, 0.0, 1.0));
    float c = ease(clamp(uPack * 1.7 - aSeed.z * 0.7, 0.0, 1.0));
    vec2 p = mix(aA, aB, b);
    p.y += sin(3.14159 * b) * moved * (0.25 + 0.3 * aSeed.x);          // dots that change column fly over the skyline
    // packed, the rows run to the right as one stream
    vec2 packed = vec2(${X0.toFixed(2)} + fract((aC.x - ${X0.toFixed(2)}) / ${(X1 - X0).toFixed(2)} + uFlow) * ${(X1 - X0).toFixed(2)}, aC.y);
    p = mix(p, packed, c);
    p.y += sin(uTime * 1.1 + aSeed.z * 40.0) * 0.003;
    p.y -= (1.0 - a) * 0.5;

    vec3 col = mix(brand(aCol.x), brand(aCol.y), b);
    col = mix(col, mix(brand(aCol.z), vec3(1.0), 0.15), c);
    vColor = mix(col, vec3(1.0), moved * sin(3.14159 * b) * 0.6);
    vAlpha = a * mix(0.6, 0.7, c) * (1.0 - uFade);
    gl_PointSize = max(1.0, mix(2.4, 2.5, c) * uPx);
    gl_Position = vec4(p, 0.0, 1.0);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    float a = (1.0 - smoothstep(0.2, 0.5, r)) * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor * a, a);
  }
`;

// how many of n dots each column holds when column k weighs 1 / (k + 1)^power
function split(n, power) {
  const w = Array.from({ length: COLS }, (_, k) => 1 / Math.pow(k + 1, power));
  const sum = w.reduce((s, x) => s + x, 0);
  const counts = w.map((x) => Math.floor((x / sum) * n));
  for (let i = 0, left = n - counts.reduce((s, x) => s + x, 0); i < left; i++) counts[i % COLS]++;
  return counts;
}

function buildPoints() {
  const dx = (X1 - X0) / COLS, sub = (dx * 0.78) / WIDE;
  const slot = (k, i) => [X0 + k * dx + dx * 0.11 + (i % WIDE + 0.5) * sub, BASE + Math.floor(i / WIDE) * DY];
  const before = split(N, 0.9), after = split(N, 0.22);

  // a dot stays in its column while the column still has room after balancing; the surplus moves to
  // the columns that grew
  const cols = [];
  before.forEach((n, k) => { for (let i = 0; i < n; i++) cols.push(k); });
  const kept = new Array(COLS).fill(0), need = after.slice(), dots = [], spare = [];
  cols.forEach((k) => { if (kept[k] < after[k]) { dots.push({ kA: k, kB: k }); kept[k]++; need[k]--; } else spare.push(k); });
  let to = 0;
  for (const k of spare) { while (need[to] <= 0) to++; dots.push({ kA: k, kB: to }); need[to]--; }

  const A = new Float32Array(N * 2), B = new Float32Array(N * 2), C = new Float32Array(N * 2), col = new Float32Array(N * 3), seed = new Float32Array(N * 3);
  const ia = new Array(COLS).fill(0), ib = new Array(COLS).fill(0);
  // packed rows: samples of different lengths, end to end, with a hair of space between them
  const cuts = Array.from({ length: ROWS }, () => { const c = [0]; while (c[c.length - 1] < 1) c.push(c[c.length - 1] + 0.05 + Math.random() * 0.16); return c; });
  dots.sort((p, q) => p.kA - q.kA).forEach((d, i) => {
    const a = slot(d.kA, ia[d.kA]++);
    A[i * 2] = a[0]; A[i * 2 + 1] = a[1];
  });
  // fill the balanced columns from the bottom with the dots that stayed, then the ones that arrived
  dots.map((d, i) => ({ d, i })).sort((p, q) => (p.d.kA === p.d.kB ? 0 : 1) - (q.d.kA === q.d.kB ? 0 : 1)).forEach(({ d, i }) => {
    const b = slot(d.kB, ib[d.kB]++);
    B[i * 2] = b[0]; B[i * 2 + 1] = b[1];
    const row = Math.floor(Math.random() * ROWS);
    let x = Math.random(), s = cuts[row].findIndex((c) => c > x) - 1;
    if (x - cuts[row][s] < 0.012) x += 0.012;
    C[i * 2] = X0 + x * (X1 - X0);
    C[i * 2 + 1] = -0.26 + row * 0.115 + (Math.random() - 0.5) * 0.034;
    col[i * 3] = d.kA / (COLS - 1); col[i * 3 + 1] = d.kB / (COLS - 1); col[i * 3 + 2] = (s * 0.37 + row * 0.21) % 1;
    seed[i * 3] = Math.random(); seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = Math.random();
  });
  return { A, B, C, col, seed };
}

export class BalanceStage extends EventTarget {
  constructor(container) {
    super();
    this.container = container;
    this.running = false;
    this.t = 0;
    this.flow = 0;
    this.phase = -1;
  }

  async init() {
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    this.container.appendChild(renderer.domElement);
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();

    const pts = buildPoints();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aA', new THREE.BufferAttribute(pts.A, 2));
    geo.setAttribute('aB', new THREE.BufferAttribute(pts.B, 2));
    geo.setAttribute('aC', new THREE.BufferAttribute(pts.C, 2));
    geo.setAttribute('aCol', new THREE.BufferAttribute(pts.col, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(pts.seed, 3));
    this.uniforms = { uIn: { value: 0 }, uBal: { value: 0 }, uPack: { value: 0 }, uFlow: { value: 0 }, uFade: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms,
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.container);
    this.frame = this.frame.bind(this);
    this.dispatchEvent(new CustomEvent('ready'));
    return this;
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.uniforms.uPx.value = (h / 380) * this.renderer.getPixelRatio();
  }

  start() {
    this.last = performance.now();
    if (!this.running) { this.running = true; requestAnimationFrame(this.frame); }
  }

  stop() { this.running = false; }

  frame(now) {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    if (document.hidden) { this.last = now; return; }
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    if (this.t >= LOOP) { this.t = 0; this.flow = 0; this.phase = -1; this.dispatchEvent(new CustomEvent('loop')); }
    const t = this.t;
    const at = Object.fromEntries(PHASES.map((p) => [p.name, p.at]));
    let index = 0;
    for (let i = 0; i < PHASES.length; i++) if (t >= PHASES[i].at) index = i;
    if (index !== this.phase) {
      this.phase = index;
      this.dispatchEvent(new CustomEvent('phase', { detail: { name: PHASES[index].name, index } }));
    }
    const u = this.uniforms;
    if (t > at.stages) this.flow += dt * 0.1;
    u.uTime.value = now / 1000;
    u.uIn.value = ramp(t, 0, 1.8);
    u.uBal.value = ramp(t, at.balance + 0.2, at.pack - 0.8);
    u.uPack.value = ramp(t, at.pack + 0.2, at.stages - 0.8);
    u.uFlow.value = this.flow;
    u.uFade.value = ramp(t, at.fade, LOOP);
    // pack: how far the packing has got · stage: which training stage the stream is in (0..3)
    this.dispatchEvent(new CustomEvent('tick', { detail: { t, pack: u.uPack.value, stage: ramp(t, at.stages + 0.4, at.fade - 0.6) * 3 } }));
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.stop();
    this.ro?.disconnect();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
