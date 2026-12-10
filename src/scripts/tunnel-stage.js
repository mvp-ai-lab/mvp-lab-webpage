// The LLaVA-OneVision-2 card: a long video as the codec sees it, flown through as a tunnel.
//
// Frames are laid out in depth. An I-frame is a whole dot-matrix plane, a gate the camera flies through.
// Between two gates there is no picture, only the patches that moved (P-frames): they line up as a coloured
// double helix running through every gate. The flight speeds up as the timecode runs from 30 s to 15 min.
// The tunnel repeats, so the loop has no seam.
//
// One draw call. Events: 'ready', 'phase' ({ name, index }), 'tick' ({ t, seconds, frames }), 'loop'.
import * as THREE from 'three';

const GATES = 7, GAP = 6, LEN = GATES * GAP;        // gates, distance between two, length of one tunnel period
const GW = 3.4, GH = 1.9;                           // a gate is a 16:9 frame

export const PHASES = [
  { name: 'short', at: 0 },        // a 30 s clip
  { name: 'long', at: 3 },         // the timecode runs to 15 min
  { name: 'hold', at: 10.5 },
  { name: 'tokens', at: 12 },      // the whole tunnel folds into one token line, then opens again
];
export const LOOP = 18;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);

const VERT = /* glsl */ `
  uniform float uCam, uTime, uScale, uWarp, uToken, uPx;
  attribute float aKind;             // 0 inside of a gate · 1 its border · 2 a motion patch · 3 dust
  attribute vec3 aSeed;
  varying vec3 vColor;
  varying float vAlpha;

  float ease(float x) { return x * x * (3.0 - 2.0 * x); }
  vec3 brand(float x) {
    vec3 I = vec3(0.50, 0.40, 1.0), B = vec3(0.24, 0.66, 0.96), T = vec3(0.30, 0.90, 0.84);
    return x < 0.5 ? mix(I, B, x * 2.0) : mix(B, T, x * 2.0 - 1.0);
  }

  void main() {
    // distance ahead of the camera, wrapped so the tunnel never ends
    float ahead = mod(position.z - uCam, ${LEN.toFixed(1)});
    vec3 p = vec3(position.xy, -ahead);
    float near = smoothstep(0.25, 1.7, ahead);
    float far = 1.0 - smoothstep(${(LEN * 0.5).toFixed(1)}, ${(LEN * 0.92).toFixed(1)}, ahead);
    float alpha, size; vec3 color = vec3(0.93, 0.96, 1.0);
    if (aKind < 0.5) { alpha = 0.10 + 0.05 * aSeed.x; size = 0.020; }
    else if (aKind < 1.5) { alpha = 0.85; size = 0.030; }
    else if (aKind < 2.5) {
      color = mix(brand(fract(position.z / ${LEN.toFixed(1)} * 2.0 + aSeed.y * 0.08)), vec3(1.0), 0.12);
      alpha = 0.55 + 0.35 * sin(uTime * 2.3 + aSeed.z * 40.0);
      size = 0.034;
      p.xy += (aSeed.xy - 0.5) * 0.012 * sin(uTime * 1.7 + aSeed.z * 20.0);
    } else { alpha = 0.10; size = 0.012 + 0.03 * uWarp; color = vec3(0.6, 0.7, 1.0); }
    vColor = color;
    vAlpha = alpha * near * far;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = max(1.0, size * uScale / -mv.z);
    gl_Position = projectionMatrix * mv;

    // the ending: every frame takes its place on one line, in time order. A gate (I-frame) becomes a short
    // dense white run, the patches between two gates (P-frames) a long sparse coloured one.
    float along = position.z / ${LEN.toFixed(1)};
    float go = ease(clamp(uToken * 1.9 - along * 0.9, 0.0, 1.0));
    float gate = 1.0 - step(1.5, aKind);
    float joins = aKind > 2.5 ? 0.0 : mix(1.0, step(aSeed.z, 0.22), gate);       // a share of each gate's dots
    vec2 line = vec2(-0.86 + 1.5 * (along + mix(0.016 + aSeed.x * 0.118, aSeed.x * 0.012, gate)), 0.02 + (aSeed.y - 0.5) * mix(0.05, 0.085, gate));
    line.y += sin(go * 3.14159) * 0.22 * (0.3 + aSeed.x);
    // the line stays alive: every dot bobs a little, and bright runs travel along it in time order
    line += vec2(cos(uTime * 0.9 + aSeed.x * 40.0), sin(uTime * 1.3 + aSeed.z * 40.0)) * vec2(0.004, 0.013) * go;
    float run = pow(fract(along * 3.0 - uTime * 0.28 + aSeed.y * 0.05), 4.0);
    float w = gl_Position.w;
    gl_Position = mix(gl_Position, vec4(line * w, 0.0, w), go * joins);
    gl_PointSize = mix(gl_PointSize, (2.3 + 1.4 * run) * uPx, go * joins);
    vAlpha = mix(vAlpha, mix(0.5, 0.5, gate) * (0.7 + 0.8 * run) * (0.85 + 0.15 * sin(uTime * 2.1 + aSeed.z * 50.0)), go * joins) * (1.0 - go * (1.0 - joins));
    vColor = mix(vColor, vec3(1.0), go * max(gate, run * 0.6));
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

function buildPoints() {
  const pos = [], kind = [], seed = [];
  const push = (x, y, z, k) => { pos.push(x, y, z); kind.push(k); seed.push(Math.random(), Math.random(), Math.random()); };
  // the gates: dense dot-matrix frames
  const nx = 52, ny = 30;
  for (let g = 0; g < GATES; g++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const border = x === 0 || y === 0 || x === nx - 1 || y === ny - 1;
    push(((x + 0.5) / nx - 0.5) * GW, ((y + 0.5) / ny - 0.5) * GH, g * GAP, border ? 1 : 0);
  }
  // the motion patches: two strands, in slices (one slice per P-frame), snapped to the patch grid
  const dz = 0.22, cell = 0.045, turn = (Math.PI * 2 * 6) / LEN;     // 6 whole turns per period, so it wraps cleanly
  for (let z = 0; z < LEN; z += dz) {
    const r = 0.44 + 0.1 * Math.sin((z / LEN) * Math.PI * 2 * 3);
    for (const phase of [0, Math.PI]) {
      const cx = Math.cos(z * turn + phase) * r * 1.5, cy = Math.sin(z * turn + phase) * r;
      for (let i = 0; i < 20; i++) {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 0.1;
        push(Math.round((cx + Math.cos(a) * d) / cell) * cell, Math.round((cy + Math.sin(a) * d) / cell) * cell, z, 2);
      }
    }
  }
  for (let i = 0; i < 2600; i++) push((Math.random() - 0.5) * GW * 1.5, (Math.random() - 0.5) * GH * 1.6, Math.random() * LEN, 3);
  return { n: kind.length, pos: new Float32Array(pos), kind: new Float32Array(kind), seed: new Float32Array(seed) };
}

export class TunnelStage extends EventTarget {
  constructor(container) {
    super();
    this.container = container;
    this.running = false;
    this.t = 0;
    this.cam = 0;
    this.phase = -1;
  }

  async init() {
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    this.container.appendChild(renderer.domElement);
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.05, 80);

    const pts = buildPoints();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts.pos, 3));
    geo.setAttribute('aKind', new THREE.BufferAttribute(pts.kind, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(pts.seed, 3));
    this.uniforms = { uCam: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 }, uWarp: { value: 0 }, uToken: { value: 0 }, uPx: { value: 1 } };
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
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.uniforms.uPx.value = (h / 460) * this.renderer.getPixelRatio();
    this.uniforms.uScale.value = (h * this.renderer.getPixelRatio()) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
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
    if (this.t >= LOOP) { this.t = 0; this.phase = -1; this.dispatchEvent(new CustomEvent('loop')); }
    const t = this.t;
    const at = Object.fromEntries(PHASES.map((p) => [p.name, p.at]));
    let index = 0;
    for (let i = 0; i < PHASES.length; i++) if (t >= PHASES[i].at) index = i;
    if (index !== this.phase) {
      this.phase = index;
      this.dispatchEvent(new CustomEvent('phase', { detail: { name: PHASES[index].name, index } }));
    }

    // the video gets longer: the flight accelerates, then settles
    const run = ease(ramp(t, at.long, at.hold));
    const warp = Math.sin(Math.PI * ramp(t, at.long, at.hold + 1));
    this.cam += dt * (1.6 + 9 * warp);
    const u = this.uniforms;
    u.uCam.value = this.cam;
    u.uTime.value = now / 1000;
    u.uWarp.value = warp;
    u.uToken.value = ease(ramp(t, at.tokens, at.tokens + 2.2)) * (1 - ease(ramp(t, LOOP - 1.6, LOOP - 0.1)));
    const s = now / 1000;
    this.camera.position.set(Math.sin(s * 0.4) * 0.14, Math.cos(s * 0.33) * 0.09, 0);
    this.camera.rotation.set(0, 0, Math.sin(s * 0.21) * 0.07);

    // 30 s → 15 min (README of LLaVA-OneVision-2), and 6 → 18 frames for the same 54 tokens
    this.dispatchEvent(new CustomEvent('tick', { detail: { t, seconds: Math.round(30 + 870 * run), frames: Math.round(6 + 12 * run), run } }));
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.stop();
    this.ro?.disconnect();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
