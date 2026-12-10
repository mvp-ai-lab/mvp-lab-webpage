// The "MVP Engine" stage: the scene that follows the codec stage in the home hero, drawn with the same dots.
//
// It opens on the token line the codec stage leaves behind. The picture keeps that scene's colour rule:
// white is what stays the same, colour is what changes.
//   core    a white ring assembles: the engine's training loop
//   kits    sockets appear round it; three hold kits, the rest stay open (kits are an extensible set)
//   recipe  the coloured tokens fly into the ring and settle as a recipe (rows of text tokens)
//   swap    the recipe rearranges into image patches + text; no white dot moves
//   train   the loop opens into three orbits, a new kit docks in an open socket, and the loop draws a falling loss curve with checkpoints on it
// The loss curve is a drawing, not data: it has no scale and shows no measured numbers.
//
// One draw call, all motion in the vertex shader.
// Events: 'ready', 'phase' ({ name, index }), 'tick' ({ t, loop }), 'layout' ({ kits, core, recipe }), 'loop'.
import * as THREE from 'three';

// Kits are an open set, so the ring carries sockets rather than a fixed list: five hold kits the engine
// ships (each with its own glyph), and the last one is a dashed socket with a coloured "+": add your kit.
const SLOTS = [
  { deg: 90, glyph: 'loss', label: 'TokenNormedLossKit' },
  { deg: 54, glyph: 'data', label: 'MLLMDataKit' },
  { deg: 18, glyph: 'optim', label: 'OptimKit' },
  { deg: -18, glyph: 'mfu', label: 'MFUKit' },
  { deg: -54, glyph: 'model', label: 'MLLMModelKit' },
  { deg: -90, alpha: 0.4, glyph: 'plus', late: true, label: '+ add your kit' },
].map((s) => ({ ...s, ang: (s.deg * Math.PI) / 180 }));
const KIT_AT = 1.3;                     // distance of a socket from the centre, in ring radii
const KIT_R = 0.14;                     // radius of a socket

export const PHASES = [
  { name: 'core', at: 0 },
  { name: 'kits', at: 2.4 },
  { name: 'recipe', at: 4.4 },
  { name: 'swap', at: 6.2 },
  { name: 'train', at: 8.0 },
  { name: 'disperse', at: 13.8 }      // the finished curve holds for 2 s first,
];
export const LOOP = 15.2;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);

const VERT = /* glsl */ `
  uniform float uGyro, uFlow, uForm, uKits, uRecipe, uSwap, uTrain, uDisperse, uTime, uSpin, uScale, uR, uAspect, uThumb;
  uniform vec2 uC;                   // centre of the ring (world)
  uniform vec4 uRail;                // x0, x1, y of the token line (clip space), thickness
  uniform float uDot;                // dot size, smaller when the ring has to be small
  uniform float uDecay;              // how fast the loss curve falls
  uniform vec3 uCurve;               // x0, x1 of the loss curve (clip space), its height
  attribute float aRole;             // 0 ring · 1 kit · 2 recipe · 3 loss curve · 4 checkpoint
  attribute vec3 aA, aB, aSeed;
  varying vec3 vColor;
  varying float vAlpha;

  float ease(float x) { return x * x * (3.0 - 2.0 * x); }
  vec3 brand(float x) {
    vec3 I = vec3(0.50, 0.40, 1.0), B = vec3(0.24, 0.66, 0.96), T = vec3(0.30, 0.90, 0.84);
    return x < 0.5 ? mix(I, B, x * 2.0) : mix(B, T, x * 2.0 - 1.0);
  }
  float curveY(float u) { return uRail.z + uCurve.z * (0.05 + 0.95 * exp(-uDecay * u)); }

  void main() {
    vec3 p = vec3(uC, 0.0);
    vec2 clip = vec2(0.0);
    float toClip = 0.0, alpha = 0.0, size = 0.026;
    vec3 color = vec3(1.0);
    float d = ease(clamp(uDisperse * 1.6 - aSeed.y * 0.6, 0.0, 1.0));

    if (aRole < 0.5) {
      // the core: a ring of dots. Bright streaks run round it, head first, faster than the dots themselves.
      // While it trains the ring opens into three orbits, like a gyroscope; the first stays flat.
      float ang = aA.x + uSpin;
      float g = uGyro * (1.0 - step(aB.y, 0.5));
      float tilt = (aB.y > 1.5 ? -1.0 : 1.0) * 1.02 * g;
      vec3 q = uR * (1.0 + aA.y * (1.0 - 0.4 * uGyro)) * vec3(cos(ang), sin(ang), 0.0);
      if (aB.y > 1.5) q = vec3(q.x * cos(tilt) + q.z * sin(tilt), q.y, -q.x * sin(tilt) + q.z * cos(tilt));
      else q = vec3(q.x, q.y * cos(tilt) - q.z * sin(tilt), q.y * sin(tilt) + q.z * cos(tilt));
      vec3 tgt = vec3(uC, 0.0) + q;
      float k = ease(clamp(uForm * 1.7 - aSeed.x * 0.7, 0.0, 1.0));
      p = mix(tgt + (aSeed - 0.5) * vec3(3.0, 2.4, 3.0), tgt, k);
      float streak = pow(fract((aA.x + aB.y * 0.7 - uFlow) * 0.63662), 5.0);     // 4 streaks per turn
      alpha = k * (0.05 + 0.85 * streak);
      size = 0.017 + 0.012 * streak;
      // a share of the ring starts as the white I-frame run at the head of the token line
      if (aB.x > 0.5) {
        clip = vec2(uRail.x + aSeed.x * uThumb, uRail.z + (aSeed.y - 0.5) * uRail.w);
        toClip = 1.0 - k;
        alpha = mix(0.6, alpha, k);
        size = mix(0.019, size, k);
      }
    } else if (aRole < 1.5) {
      // a kit socket: aA.z is how bright the dot is, aB.z marks the coloured "your kit" glyph
      vec2 dir = vec2(cos(aB.x), sin(aB.x));
      float k = ease(clamp(uKits * 2.2 - aB.y * 0.25, 0.0, 1.0));
      if (aB.z > 0.5) color = brand(0.75 + aA.x * 2.0);      // docks with the others, in colour
      p = vec3(uC + uR * ${KIT_AT.toFixed(2)} * dir + aA.xy * uR + dir * (1.0 - k) * uR * 1.4, 0.0);
      alpha = k * aA.z;
      size = 0.017;
    } else if (aRole < 2.5) {
      // the recipe: the coloured tokens, first as text rows, then as image patches + text
      float k = ease(clamp(uRecipe * 1.8 - aSeed.x * 0.8, 0.0, 1.0));
      float s = ease(clamp(uSwap * 1.6 - aSeed.y * 0.6, 0.0, 1.0));
      vec2 local = mix(aA.xy, aB.xy, s) + (aSeed.xy - 0.5) * sin(3.14159 * s) * 0.9;
      p = vec3(uC + local * uR, (aSeed.z - 0.5) * 0.02);
      clip = vec2(mix(uRail.x + uThumb + 0.03, uRail.y, aSeed.x), uRail.z + (aSeed.y - 0.5) * uRail.w + sin(k * 3.14159) * 0.16 * (0.3 + aSeed.z));
      toClip = 1.0 - k;
      color = mix(mix(brand(1.0 - aSeed.x), vec3(1.0), 0.10), brand(clamp(0.5 + local.x * 0.85, 0.0, 1.0)), k);
      alpha = mix(0.4, 0.5, k) * (1.0 - 0.5 * sin(3.14159 * s));
      size = mix(0.019, 0.021, k);
    } else if (aRole < 3.5) {
      // the loss curve: dots thrown off the bottom of the ring, landing left to right in one long sweep
      // from the top-left of the stage down to the token line
      float u = aA.x;
      float k = ease(clamp(uTrain * 2.0 - u * 1.2, 0.0, 1.0));
      p = vec3(uC + uR * vec2(0.0, -1.0), 0.0);
      clip = vec2(mix(uCurve.x, uCurve.y, u), curveY(u) + (aSeed.y - 0.5) * uCurve.z * 0.07 * (1.0 - 0.55 * u));
      // it stays alive once drawn: every dot bobs a little, and bright runs slide down the curve
      clip += vec2(cos(uTime * 0.9 + aSeed.x * 40.0), sin(uTime * 1.3 + aSeed.z * 40.0)) * vec2(0.0035, 0.009) * k;
      float run = pow(fract(u * 2.5 - uTime * 0.22 + aSeed.y * 0.06), 4.0);
      toClip = k;
      color = mix(brand(u), vec3(1.0), 0.08 + 0.5 * run);
      alpha = k * (0.42 + 0.5 * run) * (0.8 + 0.2 * sin(uTime * 2.1 + aSeed.z * 50.0));
      size = 0.021 + 0.008 * run;
    } else {
      // a checkpoint: a small white ring on the curve, once the curve has reached it
      float u = aA.x;
      float k = clamp((uTrain * 2.0 - u * 1.2 - 0.9) * 6.0, 0.0, 1.0);
      clip = vec2(mix(uCurve.x, uCurve.y, u), curveY(u)) + aA.yz * vec2(1.0 / uAspect, 1.0) * 0.034 * (2.0 - k);
      toClip = 1.0;
      alpha = k * 0.95;
      size = 0.024;
    }

    p += normalize(vec3(p.xy - uC + (aSeed.xy - 0.5) * 0.4, 0.5)) * (1.0 + aSeed.z * 3.0) * d * (1.0 - toClip);
    clip += (aSeed.xy - 0.5) * d * 0.5;
    p.y += sin(uTime * 0.5 + aSeed.z * 30.0) * 0.003;
    vColor = color;
    vAlpha = alpha * (1.0 - d);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = max(1.0, size * uDot * uScale / -mv.z);
    gl_Position = mix(projectionMatrix * mv, vec4(clip, 0.0, 1.0) * 4.0, toClip);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    float a = (1.0 - smoothstep(0.18, 0.5, r)) * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor * a, a);
  }
`;

// a row of "tokens": short runs of dots with gaps between them
function tokenRow(x0, x1, y) {
  const cell = 0.085, gap = 0.03;
  for (;;) {
    const x = x0 + Math.random() * (x1 - x0);
    const f = ((x - x0) / (cell + gap)) % 1;
    if (f < cell / (cell + gap)) return [x, y + (Math.random() - 0.5) * 0.05];
  }
}

function buildPoints() {
  const role = [], A = [], B = [], seed = [];
  const push = (r, a, b) => { role.push(r); A.push(...a); B.push(...b); seed.push(Math.random(), Math.random(), Math.random()); };
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

  for (let i = 0; i < 9000; i++) push(0, [Math.random() * Math.PI * 2, gauss() * 0.03, 0], [Math.random() < 0.1 ? 1 : 0, i % 3, 0]);

  SLOTS.forEach((slot, k) => {
    const filled = slot.glyph && !slot.late;
    const dot = (x, y, bright, late = 0) => push(1, [x, y, bright], [slot.ang, k, late]);
    // the socket: a full circle when a kit sits in it, a dashed one while it is empty
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      if (!filled && Math.floor(i / 6) % 2) continue;
      dot(Math.cos(a) * KIT_R, Math.sin(a) * KIT_R, filled ? 0.8 : slot.alpha);
    }
    const g = [];
    const line = (x0, y0, x1, y1, n) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); g.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); } };
    if (slot.glyph === 'loss') {            // a falling curve over a baseline
      for (let i = 0; i < 26; i++) { const t = i / 25; g.push([-0.085 + 0.17 * t, -0.06 + 0.13 * Math.exp(-3.6 * t)]); }
      line(-0.085, -0.075, 0.085, -0.075, 12);
    } else if (slot.glyph === 'data') {     // samples of different lengths packed into rows
      [[0.055, [0.07, 0.03, 0.05]], [0, [0.04, 0.11]], [-0.055, [0.09, 0.03, 0.03]]].forEach(([y, parts]) => {
        let x = -0.085;
        for (const w of parts) { line(x, y, x + w, y, Math.round(w * 130)); line(x, y + 0.014, x + w, y + 0.014, Math.round(w * 130)); x += w + 0.012; }
      });
    } else if (slot.glyph === 'optim') {    // a step down a valley
      for (let i = 0; i < 26; i++) { const x = -0.085 + (0.17 * i) / 25; g.push([x, -0.07 + 17 * x * x]); }
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; g.push([-0.045 + Math.cos(a) * 0.014, 0.0 + Math.sin(a) * 0.014]); }
      g.push([-0.045, 0]);
    } else if (slot.glyph === 'mfu') {      // a gauge: an arc and its needle
      for (let i = 0; i < 26; i++) { const a = Math.PI * (1 - i / 25); g.push([Math.cos(a) * 0.08, -0.04 + Math.sin(a) * 0.08]); }
      line(0, -0.04, 0.045, 0.02, 10);
    } else if (slot.glyph === 'model') {    // a stack of layers, narrowing upwards
      [[-0.06, 0.085], [-0.02, 0.07], [0.02, 0.055], [0.06, 0.04]].forEach(([y, w]) => line(-w, y, w, y, Math.round(w * 260)));
    } else if (slot.glyph === 'plus') {
      line(-0.06, 0, 0.06, 0, 14); line(0, -0.06, 0, 0.06, 14);
    }
    for (const [x, y] of g) dot(x, y, 0.95, slot.late ? 1 : 0);
  });

  // recipe A: a text model, eight rows of tokens · recipe B: a vision-language model, image patches + text
  const rowsA = Array.from({ length: 8 }, (_, i) => {
    const y = 0.42 - (i * 0.84) / 7, half = Math.min(0.5, Math.sqrt(0.66 * 0.66 - y * y));
    return { y, x0: -half, x1: -half + 2 * half * (0.55 + 0.45 * Math.random()) };
  });
  const rowsB = Array.from({ length: 6 }, (_, i) => ({ y: 0.25 - i * 0.1, x0: 0.08, x1: 0.08 + 0.48 * (0.6 + 0.4 * Math.random()) }));
  for (let i = 0; i < 6400; i++) {
    const ra = rowsA[Math.floor(Math.random() * rowsA.length)];
    const a = tokenRow(ra.x0, ra.x1, ra.y);
    let b;
    if (Math.random() < 0.6) {
      const cx = Math.floor(Math.random() * 5), cy = Math.floor(Math.random() * 5);
      b = [-0.56 + cx * 0.104 + Math.random() * 0.08, -0.26 + cy * 0.104 + Math.random() * 0.08];
    } else {
      const rb = rowsB[Math.floor(Math.random() * rowsB.length)];
      b = tokenRow(rb.x0, rb.x1, rb.y);
    }
    push(2, [a[0], a[1], 0], [b[0], b[1], 0]);
  }

  for (let i = 0; i < 7000; i++) push(3, [Math.random(), 0, 0], [0, 0, 0]);
  for (const u of [0.3, 0.52, 0.74, 0.94]) for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    push(4, [u, Math.cos(a), Math.sin(a)], [0, 0, 0]);
  }
  return { n: role.length, role: new Float32Array(role), A: new Float32Array(A), B: new Float32Array(B), seed: new Float32Array(seed) };
}

export class EngineStage extends EventTarget {
  /**
   * @param {HTMLElement} container  positioned element; the canvas fills it
   * @param {{ center?: number[], radius?: number[], rail?: number[], curve?: number[] }} options
   *   center: centre of the ring (fractions of the stage from the top-left)
   *   radius: [fraction of the stage height, cap as a fraction of its width]
   *   rail: [x0, x1, y] of the token line this scene opens on · curve: [x0, x1, height, decay (optional, 3.8)] of the loss curve
   */
  constructor(container, options = {}) {
    super();
    this.container = container;
    this.options = { center: [0.845, 0.42], radius: [0.18, 0.1], rail: [0.46, 0.95, 0.8], curve: [0.06, 0.95, 0.64], ...options };
    this.running = false;
    this.t = 0;
    this.spin = 0;
    this.phase = -1;
  }

  async init() {
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'codec-canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    this.container.appendChild(renderer.domElement);
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);

    const pts = buildPoints();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.n * 3), 3));
    geo.setAttribute('aRole', new THREE.BufferAttribute(pts.role, 1));
    geo.setAttribute('aA', new THREE.BufferAttribute(pts.A, 3));
    geo.setAttribute('aB', new THREE.BufferAttribute(pts.B, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(pts.seed, 3));
    this.uniforms = {
      uGyro: { value: 0 }, uFlow: { value: 0 }, uForm: { value: 0 }, uKits: { value: 0 }, uRecipe: { value: 0 }, uSwap: { value: 0 }, uTrain: { value: 0 }, uDisperse: { value: 0 },
      uTime: { value: 0 }, uSpin: { value: 0 }, uScale: { value: 1 }, uR: { value: 0.5 }, uAspect: { value: 1 }, uThumb: { value: 0.09 },
      uC: { value: new THREE.Vector2() }, uRail: { value: new THREE.Vector4() }, uCurve: { value: new THREE.Vector3() }, uDecay: { value: 3.8 }, uDot: { value: 1 },
    };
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
    const cam = this.camera, u = this.uniforms, o = this.options;
    cam.aspect = w / h;
    cam.position.set(0, 0, 4);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    const tan = Math.tan((cam.fov * Math.PI) / 360);
    const viewH = 2 * tan * 4, viewW = viewH * cam.aspect;
    const R = Math.min(o.radius[0] * viewH, o.radius[1] * viewW);
    const cx = (o.center[0] - 0.5) * viewW, cy = (0.5 - o.center[1]) * viewH;
    u.uR.value = R;
    u.uDot.value = Math.min(1, Math.max(0.5, R / (0.15 * viewH)));
    u.uC.value.set(cx, cy);
    u.uAspect.value = cam.aspect;
    u.uRail.value.set(o.rail[0] * 2 - 1, o.rail[1] * 2 - 1, 1 - o.rail[2] * 2, 0.055);
    u.uDecay.value = o.curve[3] ?? 3.8;
    u.uCurve.value.set(o.curve[0] * 2 - 1, o.curve[1] * 2 - 1, o.curve[2] * 2);
    u.uScale.value = (h * this.renderer.getPixelRatio()) / (2 * tan);

    // where the HTML labels go (fractions of the stage): each kit's block, and the top / bottom of the ring's inside
    const fx = (x) => 0.5 + x / viewW, fy = (y) => 0.5 - y / viewH;
    const kits = SLOTS.filter((s) => s.label).map((slot) => {
      const c = Math.cos(slot.ang), s = Math.sin(slot.ang);
      const bx = cx + KIT_AT * R * c, by = cy + KIT_AT * R * s;
      const above = s > 0.3;
      return { x: fx(c > 0.3 ? bx - KIT_R * R : bx), align: c > 0.3 ? 'left' : 'center', y: fy(by + (above ? 1 : -1) * KIT_R * R), above, late: Boolean(slot.late), label: slot.label };
    });
    // points on the loss curve (the same formula as curveY in the shader), for the labels that sit on it
    const on = (t) => ({ x: o.curve[0] + (o.curve[1] - o.curve[0]) * t, y: o.rail[2] - o.curve[2] * (0.05 + 0.95 * Math.exp(-(o.curve[3] ?? 3.8) * t)) });
    const curve = { start: on(0), mark: on(0.74), end: on(1), markR: 0.017 };   // markR: a checkpoint ring's radius, as a share of the stage height
    this.layout = { kits, curve, core: { x: fx(cx), y: fy(cy + 0.7 * R) }, recipe: { x: fx(cx), y: fy(cy - 0.7 * R) }, ring: { left: fx(cx - R), y: fy(cy) } };
    this.dispatchEvent(new CustomEvent('layout', { detail: this.layout }));
  }

  setPlacement(options) {
    Object.assign(this.options, options);
    if (this.renderer) this.resize();
  }

  start() {
    this.t = 0; this.phase = -1; this.last = performance.now();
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
    if (this.t >= LOOP) {
      this.t = 0; this.phase = -1;
      this.dispatchEvent(new CustomEvent('loop'));
      if (!this.running) return;
    }
    const t = this.t;
    const at = Object.fromEntries(PHASES.map((p) => [p.name, p.at]));
    let index = 0;
    for (let i = 0; i < PHASES.length; i++) if (t >= PHASES[i].at) index = i;
    if (index !== this.phase) {
      this.phase = index;
      this.dispatchEvent(new CustomEvent('phase', { detail: { name: PHASES[index].name, index } }));
    }

    const u = this.uniforms;
    // the loop idles, then runs faster while it trains
    this.flow = (this.flow || 0) + dt * (1.6 + 2.6 * ease(ramp(t, at.train - 0.4, at.train + 1.2)));
    u.uFlow.value = this.flow;
    u.uGyro.value = ease(ramp(t, at.train + 0.2, at.train + 1.8)) * (1 - ease(ramp(t, at.disperse - 0.9, at.disperse)));
    this.spin += dt * (0.35 + 1.5 * ease(ramp(t, at.train - 0.4, at.train + 1.2)));
    u.uTime.value = now / 1000;
    u.uSpin.value = this.spin;
    u.uForm.value = ramp(t, 0.2, at.kits);
    u.uKits.value = ramp(t, at.kits, at.recipe - 0.3);
    u.uRecipe.value = ramp(t, at.recipe, at.recipe + 1.5);
    u.uSwap.value = ramp(t, at.swap + 0.3, at.train - 0.5);
    u.uTrain.value = ramp(t, at.train + 0.3, at.train + 3.2);
    u.uDisperse.value = ramp(t, at.disperse, LOOP);

    this.dispatchEvent(new CustomEvent('tick', { detail: { t, loop: LOOP } }));
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.stop();
    this.ro?.disconnect();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
