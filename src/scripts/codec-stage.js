// The "multimodal perception" stage, drawn entirely with particles (no footage).
//
// A video is shown the way a model meets it: a dot-matrix frame, then the same frame unrolled through time as a
// stack of 18 frames receding into the stage. Codec-aligned sparsity (the idea behind LLaVA-OneVision-2) is the
// next beat: dots that do not change between frames fade out, and the ones that carry motion stay lit, so the
// moving subject (a figure and its skipping rope) is left as a ribbon through space-time. Those dots then leave
// their frames and line up along a time axis as a token stream.
//
// One draw call: FRAMES × COLS × ROWS points, all motion computed in the vertex shader.
// Events: 'ready', 'phase' ({ name, index }), 'tick' ({ t, loop, frames }), 'loop'.
import * as THREE from 'three';

const FRAMES = 18;

// seconds; the loop ends with the picture dispersing, so a carousel can hand over on 'loop'
export const PHASES = [
  { name: 'assemble', at: 0 },
  { name: 'unroll', at: 2.6 },
  { name: 'select', at: 5.2 },
  { name: 'stream', at: 9.4 },
  { name: 'answer', at: 12.6 },
  { name: 'disperse', at: 15.8 },
];
export const LOOP = 17.2;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);

const VERT = /* glsl */ `
  uniform float uAssemble, uStack, uSelect, uStream, uDisperse, uClock, uTime, uScale, uFrames, uQuiet, uKeep;
  uniform vec2 uSpan;                // where the first and the last frame's subject land once unrolled (0..1 of the stage)
  uniform vec2 uPlane, uCenter;      // size of one frame (world) · where the subject stands (0..1 of the frame)
  uniform vec3 uStep;                // x: view width at the front frame · y: unused · z: depth of the whole strip
  uniform vec2 uGrid;                // columns and rows of dots in a frame
  uniform float uZoom;               // size of the subject and its room (1 = as designed for a wide stage)
  uniform float uThumb;              // length of the I-frame's run at the head of the token line (clip space)
  uniform vec4 uRail;                // x0, x1, y of the token line (clip space), thickness
  attribute vec3 aCell;              // cell x, cell y (0..1), frame index
  attribute vec3 aSeed;
  varying vec3 vColor;
  varying float vAlpha;

  float ease(float x) { return x * x * (3.0 - 2.0 * x); }

  float seg(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
  }

  // someone skipping rope, seen from the front, at time tau (one turn of the rope per 2π).
  // x = how strongly this cell changes between frames, y = how solid it is
  vec2 subject(vec2 q, float tau) {
    float c = cos(tau);
    float hop = pow(max(0.0, -c), 1.5) * 0.065;          // in the air while the rope passes under the feet
    vec2 p = vec2(abs(q.x), q.y - hop);                   // the figure is symmetric
    float d = length(p - vec2(0.0, 0.222)) - 0.044;                                   // head
    d = min(d, seg(p, vec2(0.0, 0.14), vec2(0.0, -0.02)) - 0.040);                    // torso
    d = min(d, seg(p, vec2(0.024, -0.04), vec2(0.036, -0.245 + hop * 0.9)) - 0.021);  // legs, tucked in the air
    d = min(d, seg(p, vec2(0.046, 0.13), vec2(0.092, 0.035)) - 0.016);                // upper arms
    d = min(d, seg(p, vec2(0.092, 0.035), vec2(0.175, 0.0)) - 0.014);                 // forearms, hands out to the sides
    float solid = 1.0 - smoothstep(0.0, 0.010, d);
    float edge = 1.0 - smoothstep(0.004, 0.013, abs(d + 0.008));                       // the outline is what changes
    // the rope: half an ellipse from hand to hand, over the head or under the feet
    float ry = c > 0.0 ? 0.40 * c : 0.31 * c;
    vec2 e = p / vec2(0.185, max(abs(ry), 0.014));
    float le = max(length(e), 1e-3);
    float dr = abs(le - 1.0) * length(p) / le;
    float rope = (1.0 - smoothstep(0.011, 0.022, dr)) * step(0.0, p.y * sign(ry) + 0.004);
    return vec2(max(rope, edge), max(solid, rope));
  }

  // the room around the jumper: a floor line and a window. It is the same in every frame.
  float scene(vec2 q) {
    float fl = (1.0 - smoothstep(0.004, 0.011, abs(q.y + 0.290))) * step(abs(q.x), 0.66);
    vec2 w = abs(q - vec2(-0.43, 0.13)) - vec2(0.12, 0.16);
    float inside = step(max(w.x, w.y), 0.0);
    float frame = 1.0 - smoothstep(0.004, 0.011, abs(max(w.x, w.y)));
    float bars = (1.0 - smoothstep(0.003, 0.009, min(abs(q.x + 0.43), abs(q.y - 0.13)))) * inside;
    return max(fl, max(frame, bars)) * 0.8;
  }

  vec3 brand(float x) {
    vec3 I = vec3(0.50, 0.40, 1.0), B = vec3(0.24, 0.66, 0.96), T = vec3(0.30, 0.90, 0.84);
    return x < 0.5 ? mix(I, B, x * 2.0) : mix(B, T, x * 2.0 - 1.0);
  }

  void main() {
    float f = aCell.z;
    float fn = f / (uFrames - 1.0);
    vec2 q = (aCell.xy - uCenter) * vec2(uPlane.x / uPlane.y, 1.0) * 1.2 / uZoom;
    // collapsed, every frame shows the same instant; unrolled, each one is a little later
    float tau = uClock + f * 0.40 * uStack;
    vec2 s = subject(q, tau);
    float motion = s.x, solid = max(s.y, scene(q));
    // the first frame is the I-frame: it is kept whole. Every later one is a P-frame: only what moved is kept
    float isI = 1.0 - step(0.5, f);
    float sel = uSelect * (1.0 - isI);

    vec3 home = vec3((aCell.x - 0.5) * uPlane.x, (aCell.y - 0.5) * uPlane.y, 0.0);
    // unrolled, the frames form a strip across the whole stage, like a chronophotograph of the jump: the
    // first frame in front on the right, later ones trailing away to the left
    float zf = -fn * uStep.z;
    float sx0 = mix(uSpan.x, uSpan.y, fn) - 0.5;                                  // where this frame's subject lands
    float shift = sx0 * uStep.x * (4.0 - zf) / 4.0 - (uCenter.x - 0.5) * uPlane.x;
    home += vec3(shift, 0.0, zf) * uStack;
    float kept = sel * motion;
    float dropped = sel * (1.0 - motion);

    vec3 p = home;
    p.z += kept * 0.08;
    p.xy += dropped * (aSeed.xy - 0.5) * 0.03;

    // kept dots leave their frames for the time axis, earliest frame first
    float along = (f + aSeed.x) / uFrames;
    float go = ease(clamp(uStream * 1.9 - fn * 0.7 - aSeed.z * 0.2, 0.0, 1.0)) * mix(step(0.5, motion), step(aSeed.z, 0.14), isI);

    // assemble from / disperse into a cloud
    float a = ease(clamp(uAssemble * 1.8 - aSeed.x * 0.5 - aCell.x * 0.3, 0.0, 1.0));
    // the token line does not disperse: the next scene (engine-stage.js) opens on it
    float d = ease(clamp(uDisperse * 1.6 - aSeed.y * 0.6, 0.0, 1.0)) * (1.0 - go * uKeep);
    vec3 cloud = home + (aSeed - 0.5) * vec3(4.0, 3.0, 5.0);
    vec3 away = p + normalize(vec3(p.xy - vec2(uPlane.x * (uCenter.x - 0.5), 0.0) + (aSeed.xy - 0.5), 0.6)) * (1.0 + aSeed.z * 3.0);
    p = mix(cloud, p, a);
    p = mix(p, away, d);
    p.y += sin(uTime * 0.5 + aSeed.z * 30.0) * 0.004 * (1.0 + dropped * 3.0);

    // colour: a plain dot-matrix picture first; once selected, time runs indigo → teal through the stack
    vec3 plain = mix(vec3(0.34, 0.40, 0.56), vec3(0.95, 0.97, 1.0), solid);
    vec3 lit = mix(brand(1.0 - fn), vec3(1.0), 0.10);
    vColor = mix(plain, lit, kept);
    vColor = mix(vColor, vec3(1.0), go * isI);

    float depth = mix(1.0, 1.0 - 0.62 * fn, uStack);        // far (later) frames are fainter
    float base = mix(0.20, 0.95, solid);
    float alpha = mix(base * depth, 0.92 - 0.4 * fn, kept) * (1.0 - dropped * 0.96);
    alpha *= mix(1.0, 0.5, go * (1.0 - isI));
    alpha = mix(alpha, 0.8, go * isI);
    alpha *= (0.2 + 0.8 * a) * (1.0 - d);
    vAlpha = alpha;

    float size = mix(0.30, 0.62, solid);
    size = mix(size, 0.95, kept);
    size *= mix(1.0, 0.55, dropped);
    size = mix(size, 0.5, go);
    size = mix(0.9, size, a);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // on a portrait stage the columns are much closer than the rows: keep the dots from merging into lines
    float pitch = min(uPlane.y / uGrid.y, uPlane.x / uGrid.x * 2.2);
    gl_PointSize = max(1.0, size * pitch * uScale / -mv.z);
    gl_Position = projectionMatrix * mv;
    // the time axis is fixed on the stage (not in the scene), so the dots fly to it in clip space
    // the I-frame stays on stage; a share of its dots goes first, as a short dense white run, and the P-frame
    // dots follow as a sparse line
    vec2 dense = vec2(uRail.x + aSeed.x * uThumb, uRail.z + (aSeed.y - 0.5) * uRail.w);
    vec2 sparse = vec2(mix(uRail.x + uThumb + 0.03, uRail.y, (along * uFrames - 1.0) / (uFrames - 1.0)), uRail.z + (aSeed.y - 0.5) * uRail.w);
    vec2 slot = mix(sparse, dense, isI);
    vec4 rail = vec4(slot.x, slot.y + sin(go * 3.14159) * 0.18 * (0.3 + aSeed.x), 0.0, 1.0) * 4.0;
    gl_Position = mix(gl_Position, rail, go);
    // the background stays quiet behind the headline
    float sx = gl_Position.x / gl_Position.w * 0.5 + 0.5;
    vAlpha *= mix(1.0, mix(0.07, 1.0, smoothstep(0.36, 0.66, sx)), uQuiet * (1.0 - max(solid, kept)));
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

export class CodecStage extends EventTarget {
  /**
   * @param {HTMLElement} container  positioned element; the canvas fills it
   * @param {{ center?: number[], rail?: number[] }} options
   *   center: where the subject stands in the stage (fractions from the top-left)
   *   rail: [x0, x1, y] of the token line (fractions of the stage)
   */
  constructor(container, options = {}) {
    super();
    this.container = container;
    // span: see uSpan · keepRail: the token line survives the final dispersal (the hero's next scene opens on it)
    // quiet: dim the background dots on the left, behind the hero headline
    this.options = { center: [0.7, 0.46], rail: [0.44, 0.95, 0.8], span: [0.8, 0.07], zoom: 1, depth: 2.4, keepRail: true, quiet: true, ...options };
    this.running = false;
    this.t = 0; this.heldFor = 0;
    this.clock = 0;
    this.phase = -1;
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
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

    // options.grid: [columns, rows] of a frame, read once here (a portrait stage wants more rows than columns)
    const [COLS, ROWS] = this.options.grid || [144, 81];
    const n = COLS * ROWS * FRAMES;
    const cells = new Float32Array(n * 3), seeds = new Float32Array(n * 3);
    let i = 0;
    for (let f = 0; f < FRAMES; f++) for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      cells[i * 3] = (x + 0.5) / COLS; cells[i * 3 + 1] = (y + 0.5) / ROWS; cells[i * 3 + 2] = f;
      seeds[i * 3] = Math.random(); seeds[i * 3 + 1] = Math.random(); seeds[i * 3 + 2] = Math.random();
      i++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aCell', new THREE.BufferAttribute(cells, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    this.uniforms = {
      uAssemble: { value: 0 }, uStack: { value: 0 }, uSelect: { value: 0 }, uStream: { value: 0 }, uDisperse: { value: 0 },
      uClock: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 }, uFrames: { value: FRAMES },
      uPlane: { value: new THREE.Vector2(1, 1) }, uCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uStep: { value: new THREE.Vector3() }, uThumb: { value: 0.09 }, uZoom: { value: 1 }, uGrid: { value: new THREE.Vector2(COLS, ROWS) }, uQuiet: { value: 1 }, uKeep: { value: 1 }, uSpan: { value: new THREE.Vector2(0.8, 0.07) }, uRail: { value: new THREE.Vector4() },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms,
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,   // additive: dots glow where they pile up
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.container);
    this.onMove = (e) => {
      const r = this.container.getBoundingClientRect();
      this.pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    };
    window.addEventListener('pointermove', this.onMove, { passive: true });
    this.frame = this.frame.bind(this);
    this.dispatchEvent(new CustomEvent('ready'));
    return this;
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    const cam = this.camera, u = this.uniforms;
    cam.aspect = w / h;
    const dist = 4;
    cam.position.set(0, 0, dist);
    cam.updateProjectionMatrix();
    const tan = Math.tan((cam.fov * Math.PI) / 360);
    const viewH = 2 * tan * dist, viewW = viewH * cam.aspect;
    // the front frame overfills the stage, so the picture has no edge
    u.uPlane.value.set(viewW * 1.14, viewH * 1.14);
    const [cx, cy] = this.options.center;
    u.uCenter.value.set(0.5 + (cx - 0.5) / 1.14, 0.5 + (0.5 - cy) / 1.14);
    // later frames recede behind the first one, drifting up a little
    u.uStep.value.set(viewW, 0, this.options.depth);
    u.uZoom.value = this.options.zoom;
    this.tall = cam.aspect < 1.3;
    this.subjectX = (cx - 0.5) * viewW;
    u.uQuiet.value = this.tall || !this.options.quiet ? 0 : 1;
    u.uKeep.value = this.options.keepRail ? 1 : 0;
    u.uSpan.value.set(this.options.span[0], this.options.span[1]);
    const [x0, x1, y] = this.options.rail;
    u.uRail.value.set(x0 * 2 - 1, x1 * 2 - 1, 1 - y * 2, 0.055);   // in clip space
    u.uScale.value = (h * this.renderer.getPixelRatio()) / (2 * tan);
  }

  setPlacement(options) {
    Object.assign(this.options, options);
    if (this.renderer) this.resize();
  }

  /** play the sequence from the start */
  start() {
    this.t = 0; this.heldFor = 0; this.phase = -1; this.last = performance.now();
    if (!this.running) { this.running = true; requestAnimationFrame(this.frame); }
  }

  stop() { this.running = false; }

  frame(now) {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    if (document.hidden) { this.last = now; return; }
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    // options.hold: extra seconds on the single assembled frame (the jumper keeps jumping), for small stages
    // where the subject needs longer to read
    if (this.t >= 2.4 && this.heldFor < (this.options.hold || 0)) this.heldFor += dt;
    else this.t += dt;
    if (this.t >= LOOP) {
      this.t = 0; this.phase = -1; this.heldFor = 0;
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

    // the subject keeps moving until its dots leave for the time axis, then holds still
    const speed = 1 - ease(ramp(t, at.stream - 0.6, at.stream + 0.4));
    this.clock += dt * 2.6 * speed;

    const u = this.uniforms;
    u.uTime.value = now / 1000;
    u.uClock.value = this.clock;
    u.uAssemble.value = ramp(t, 0, 2.2);
    u.uStack.value = ease(ramp(t, at.unroll, at.unroll + 2.0));
    u.uSelect.value = ease(ramp(t, at.select, at.select + 1.8));
    u.uStream.value = ramp(t, at.stream, at.answer - 0.2);
    u.uDisperse.value = ramp(t, at.disperse, LOOP);

    // the camera leans a little towards the pointer and drifts on its own
    const P = this.pointer;
    P.x += (P.tx - P.x) * 0.04; P.y += (P.ty - P.y) * 0.04;
    const sway = u.uStack.value;
    // once the video is unrolled the camera drifts a little, so the strip of frames shows its depth
    const side = this.tall ? 0.5 : 1;
    const drift = Math.sin(now / 4300) * 0.12;
    this.camera.position.x = (0.35 * side + P.x * 0.35 + drift) * sway;
    this.camera.position.y = (0.12 - P.y * 0.2 + Math.cos(now / 5100) * 0.05) * sway;
    this.camera.lookAt(0, 0, -1.2 * sway);

    // frames covered by the same budget: 6 with uniform sampling → 18 with codec patches
    const frames = Math.round(6 + 12 * ease(ramp(t, at.select + 0.4, at.select + 2.8)));
    this.dispatchEvent(new CustomEvent('tick', { detail: { t, loop: LOOP, frames } }));
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.stop();
    this.ro?.disconnect();
    window.removeEventListener('pointermove', this.onMove);
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
