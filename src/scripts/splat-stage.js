// Live 3D Gaussian splatting for the website, after Agent3D Studio's viewer (viewer_core.js): the PlayCanvas engine
// streams a Streamed SOG (lod-meta.json + WebP chunks at three levels of detail), coarse first; the Agent3D
// "reveal" shader assembles the scene from particles, echoing the lab's particle logo.
//
// Two camera modes, both in the capture's own world frame (metres, z up):
//   tour     glides along the rig's smoothed capture trajectory (path.json); dragging looks around and eases back
//   explore  orbit / pan / zoom about a point ahead of the camera (only this mode takes the wheel, so the page
//            still scrolls normally over the hero); W/A/S/D or the arrow keys fly forwards / sideways, Q/E down / up,
//            Shift 3x faster (the orbit point moves with the camera)
// Rendering pauses while the canvas is off screen or the tab is hidden; prefers-reduced-motion stops the glide.

import * as pc from 'playcanvas';

// ---- Agent3D reveal effect (GLSL for WebGL 2, WGSL for WebGPU) ------------------------------------------------
const REVEAL_GLSL = /* glsl */`
uniform vec3 uRevealCenter;
uniform float uRevealFront;
uniform float uRevealBand;
uniform float uRevealScatter;
uniform vec3 uRevealTint;
uniform float uRevealTime;
uniform vec3 uRevealShine;
uniform float uRevealDot;
vec3 revealHash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
}
float revealT;
vec3 revealH;
float revealShine;
void modifySplatCenter(inout vec3 center) {
    revealH = revealHash3(center * 97.0);
    revealT = clamp((uRevealFront - distance(center, uRevealCenter) - revealH.x * uRevealBand) / uRevealBand, 0.0, 1.0);
    revealShine = 0.0;
    if (revealT > 0.0 && revealT < 1.0) {
        float rim = exp(-pow((revealT - 0.12) / 0.1, 2.0));
        float twinkle = pow(0.5 + 0.5 * sin(uRevealTime * (8.0 + 10.0 * revealH.z) + revealH.y * 6.2832), 6.0);
        revealShine = rim * (0.2 + 1.8 * twinkle);
        float rest = (1.0 - revealT) * (1.0 - revealT);
        center += rest * uRevealScatter * (normalize(revealH - 0.5 + 1e-4) + vec3(0.0, 0.0, 1.5));
    }
}
void modifySplatRotationScale(vec3 originalCenter, vec3 modifiedCenter, inout vec4 rotation, inout vec3 scale) {
    if (revealT <= 0.0) {
        scale = vec3(0.0);
    } else if (revealT < 1.0) {
        float grow = smoothstep(0.35, 1.0, revealT);
        float dotSize = min(uRevealDot, gsplatGetSizeFromScale(scale)) * (1.0 + revealShine);
        scale = mix(vec3(dotSize), scale, grow);
    }
}
void modifySplatColor(vec3 center, inout vec4 color) {
    if (revealT > 0.0 && revealT < 1.0) color.rgb += uRevealTint * (1.0 - smoothstep(0.0, 0.8, revealT)) + uRevealShine * revealShine;
}
`;

const REVEAL_WGSL = /* wgsl */`
uniform uRevealCenter: vec3f;
uniform uRevealFront: f32;
uniform uRevealBand: f32;
uniform uRevealScatter: f32;
uniform uRevealTint: vec3f;
uniform uRevealDot: f32;
uniform uRevealTime: f32;
uniform uRevealShine: vec3f;
var<private> revealT: f32;
var<private> revealH: vec3f;
var<private> revealShine: f32;
fn revealHash3(q: vec3f) -> vec3f {
    var p = fract(q * vec3f(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
}
fn modifySplatCenter(center: ptr<function, vec3f>) {
    revealH = revealHash3(*center * 97.0);
    revealT = clamp((uniform.uRevealFront - distance(*center, uniform.uRevealCenter) - revealH.x * uniform.uRevealBand) / uniform.uRevealBand, 0.0, 1.0);
    revealShine = 0.0;
    if (revealT > 0.0 && revealT < 1.0) {
        let rim = exp(-pow((revealT - 0.12) / 0.1, 2.0));
        let twinkle = pow(0.5 + 0.5 * sin(uniform.uRevealTime * (8.0 + 10.0 * revealH.z) + revealH.y * 6.2832), 6.0);
        revealShine = rim * (0.2 + 1.8 * twinkle);
        let rest = (1.0 - revealT) * (1.0 - revealT);
        *center += rest * uniform.uRevealScatter * (normalize(revealH - 0.5 + 1e-4) + vec3f(0.0, 0.0, 1.5));
    }
}
fn modifySplatRotationScale(originalCenter: vec3f, modifiedCenter: vec3f, rotation: ptr<function, vec4f>, scale: ptr<function, vec3f>) {
    if (revealT <= 0.0) {
        *scale = vec3f(0.0);
    } else if (revealT < 1.0) {
        let grow = smoothstep(0.35, 1.0, revealT);
        let dotSize = min(uniform.uRevealDot, gsplatGetSizeFromScale(*scale)) * (1.0 + revealShine);
        *scale = mix(vec3f(dotSize), *scale, grow);
    }
}
fn modifySplatColor(center: vec3f, color: ptr<function, vec4f>) {
    if (revealT > 0.0 && revealT < 1.0) {
        *color = vec4f((*color).rgb + uniform.uRevealTint * (1.0 - smoothstep(0.0, 0.8, revealT)) + uniform.uRevealShine * revealShine, (*color).a);
    }
}
`;

const REVEAL = { seconds: 2.2, power: 1.4, band: 0.3, scatter: 0.05, dot: 0.002, maxSeconds: 7 };
const REVEAL_TINT = [0.13, 0.57, 0.82];   // logo blue #2191d0
const REVEAL_SHINE = [0.75, 0.95, 1.0];

const QUALITY = {
  low: { pixelScale: 0.6, budget: 1.5e6, minPixelSize: 2.5, minContribution: 3, lodFloor: 2 },
  mid: { pixelScale: 0.75, budget: 3e6, minPixelSize: 2.5, minContribution: 2, lodFloor: 1 },
  high: { pixelScale: 0.9, budget: 5e6, minPixelSize: 2, minContribution: 1, lodFloor: 0 },
};

const TOUR_SPEED = 0.32;      // metres per second along the path
const TOUR_NEAR = 0.5;        // metres: the tour culls splats closer than this (floaters along the walked path)
const EXPLORE_NEAR = 0.05;
const FLY_SPEED = 1.5;         // m/s for W/A/S/D in explore mode (Shift: 3x)
const LOOK_AHEAD = 3.0;       // metres: the tour looks at a point this far along its gaze

const v3 = (a) => new pc.Vec3(a[0], a[1], a[2]);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

function constrainedDevice() {
  const screenMin = Math.min(screen.width || 1, screen.height || 1);
  const tablet = navigator.maxTouchPoints > 1 && screenMin <= 1180;
  return tablet || (navigator.deviceMemory !== undefined && navigator.deviceMemory <= 4)
    || (navigator.hardwareConcurrency !== undefined && navigator.hardwareConcurrency <= 4);
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2'));
  } catch { return false; }
}

export class SplatStage extends EventTarget {
  /**
   * @param {HTMLElement} container  positioned element; the canvas fills it
   * @param {{background?: string, quality?: 'low'|'mid'|'high', reveal?: boolean}} options
   */
  constructor(container, options = {}) {
    super();
    this.container = container;
    this.options = { background: '#07080b', reveal: true, exposure: 1, ...options };
    this.paused = false;        // freeze the tour (posters, inspection)
    this.loading = 0;           // chunks still streaming
    this.quality = QUALITY[options.quality || (constrainedDevice() ? 'low' : 'high')];
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.mode = 'tour';
    this.visible = true;
    this.scene = null;
    this.entity = null;
    this.asset = null;
    this.revealState = null;
    // tour state
    this.s = 0;                 // arc length along the path (m)
    this.dir = 1;
    this.look = { yaw: 0, pitch: 0, yawV: 0, pitchV: 0 };
    // explore state
    this.orbit = { target: new pc.Vec3(), yaw: 0, pitch: 0, dist: 3, tYaw: 0, tPitch: 0, tDist: 3 };
    this.pointers = new Map();
    this.keys = new Set();      // movement keys held down (explore)
  }

  async init() {
    const canvas = document.createElement('canvas');
    canvas.className = 'splat-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    this.container.appendChild(canvas);
    this.canvas = canvas;
    const device = await pc.createGraphicsDevice(canvas, { deviceTypes: ['webgpu', 'webgl2'], antialias: false, alpha: false });
    const options = new pc.AppOptions();
    options.graphicsDevice = device;
    options.componentSystems = [pc.CameraComponentSystem, pc.GSplatComponentSystem];
    options.resourceHandlers = [pc.TextureHandler, pc.GSplatHandler];
    const app = new pc.AppBase(canvas);
    app.init(options);
    app.setCanvasFillMode(pc.FILLMODE_NONE);
    app.setCanvasResolution(pc.RESOLUTION_AUTO);
    this.app = app;

    const camera = new pc.Entity('camera');
    camera.addComponent('camera', { clearColor: new pc.Color().fromString(this.options.background), nearClip: 0.05, farClip: 1000 });
    app.root.addChild(camera);
    this.camera = camera;

    const params = app.scene.gsplat;
    params.lodUpdateAngle = 90;
    params.lodBehindPenalty = 3;
    params.lodUnderfillLimit = 10;
    params.splatBudget = this.quality.budget;
    params.minPixelSize = this.quality.minPixelSize;
    params.minContribution = this.quality.minContribution;

    app.systems.gsplat.on('frame:ready', (_c, _l, ready, loading) => {
      this.loading = loading;
      // a real first picture: the scene is in and its first (coarsest) chunks have streamed
      ready = ready && Boolean(this.entity) && loading === 0;
      if (ready && this.revealState?.start === null) this.revealState.start = performance.now();
      if (ready && !this.readyFired) {
        this.readyFired = true;
        this.dispatchEvent(new CustomEvent('ready'));
      }
      this.dispatchEvent(new CustomEvent('progress', { detail: { loading } }));
    });
    app.on('update', (dt) => this.update(Math.min(dt, 0.1)));
    app.scene.exposure = this.options.exposure;

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.container);
    this.io = new IntersectionObserver(([e]) => this.setVisible(e.isIntersecting), { threshold: 0.01 });
    this.io.observe(this.container);
    this.onVis = () => this.setVisible(!document.hidden && this.inView !== false);
    document.addEventListener('visibilitychange', this.onVis);
    this.bindInput();
    this.bindKeys();
    app.start();
    return this;
  }

  resize() {
    if (!this.app) return;
    const screenMin = Math.min(screen.width || 1, screen.height || 1);
    const cap = (constrainedDevice() ? 1440 : 2160) / screenMin;
    this.app.graphicsDevice.maxPixelRatio = Math.min(cap, devicePixelRatio || 1) * this.quality.pixelScale;
    this.app.resizeCanvas(Math.max(1, this.container.clientWidth), Math.max(1, this.container.clientHeight));
  }

  setVisible(on) {
    if (on !== undefined && typeof on === 'boolean') this.inView = on;
    const run = this.inView !== false && !document.hidden && !this.held;
    if (!this.app || run === this.visible) return;
    this.visible = run;
    this.app.timeScale = run ? 1 : 0;
    this.app.autoRender = run;
  }

  /** stop rendering while another layer covers the stage (the hero carousel); releasing replays the reveal */
  setHeld(on) {
    this.held = on;
    this.setVisible();
    if (!on && this.scene && this.entity) this.startReveal();
  }

  /** scene: { id, url (lod-meta.json), up, fov, path, center, radius, start? } */
  async load(scene) {
    this.scene = scene;
    this.readyFired = false;
    this.up = v3(scene.up || [0, 0, 1]);
    this.path = scene.path.map((p) => ({ p: v3(p), f: new pc.Vec3(p[3], p[4], p[5]) }));
    this.pathLen = (this.path.length - 1) * (scene.step || 0.2);
    const [r0, r1] = scene.range || [0, 1];
    this.range = [Math.max(0.5, r0 * this.pathLen), Math.min(this.pathLen - 0.5, r1 * this.pathLen)];
    this.s = clamp((scene.start ?? r0) * this.pathLen, this.range[0], this.range[1]);
    this.dir = 1;
    this.camera.camera.fov = scene.fov || 60;
    this.setMode('tour');

    if (this.entity) { this.entity.destroy(); this.entity = null; }
    if (this.asset) { this.app.assets.remove(this.asset); this.asset.unload(); }
    const asset = new pc.Asset(scene.id, 'gsplat', { url: scene.url });
    this.app.assets.add(asset);
    this.asset = asset;
    await new Promise((resolve, reject) => {
      asset.once('load', resolve);
      asset.once('error', reject);
      this.app.assets.load(asset);
    });
    if (this.asset !== asset) return;   // another scene was picked meanwhile
    const entity = new pc.Entity('splats');
    entity.addComponent('gsplat', { asset });
    this.app.root.addChild(entity);
    this.entity = entity;
    const g = entity.gsplat;
    g.lodBaseDistance = 5;
    g.lodMultiplier = 3;
    const levels = g.resource?.octree?.lodLevels || 3;
    g.lodRangeMin = g.lodRangeMax = levels - 1;            // coarsest first, for a quick first picture
    const opened = (_c, _l, ready, loading) => {
      if (!ready || loading) return;
      this.app.systems.gsplat.off('frame:ready', opened);
      g.lodRangeMin = Math.min(this.quality.lodFloor, levels - 1);
      g.lodRangeMax = levels - 1;
    };
    this.app.systems.gsplat.on('frame:ready', opened);
    this.startReveal();
  }

  // ---- reveal ------------------------------------------------------------------------------------------------
  startReveal() {
    if (!this.options.reveal || this.reduced) return;
    const here = this.pathPoint(this.s).p;
    const radius = 4;
    this.revealState = { start: null, center: here, radius, extent: Math.max(30, (this.scene.radius || 20) * 2) };
    this.setRevealShader(true);
  }

  setRevealShader(on) {
    const material = this.app.scene.gsplat.material;
    const webgpu = this.app.graphicsDevice.isWebGPU;
    const chunks = material.getShaderChunks(webgpu ? 'wgsl' : 'glsl');
    if (on === chunks.has('gsplatModifyVS')) return;
    if (on) chunks.set('gsplatModifyVS', webgpu ? REVEAL_WGSL : REVEAL_GLSL);
    else chunks.delete('gsplatModifyVS');
    material.update();
  }

  updateReveal(now) {
    const r = this.revealState;
    if (!r) return;
    let front = 0;
    if (r.start !== null) {
      const sec = (now - r.start) / 1000;
      front = r.radius * (sec / REVEAL.seconds) ** REVEAL.power;
      if (sec > REVEAL.seconds) {
        const growth = Math.log(Math.max(r.extent / r.radius, 1.01));
        const tail = Math.min(growth * REVEAL.seconds / REVEAL.power, 2.5);
        front = r.radius * Math.exp(growth * (sec - REVEAL.seconds) / tail);
      }
      if (front > r.extent + 2 * REVEAL.band * r.radius || sec > REVEAL.maxSeconds) {
        this.revealState = null;
        this.setRevealShader(false);
        return;
      }
    }
    const m = this.app.scene.gsplat.material;
    m.setParameter('uRevealCenter', [r.center.x, r.center.y, r.center.z]);
    m.setParameter('uRevealFront', front);
    m.setParameter('uRevealBand', REVEAL.band * r.radius);
    m.setParameter('uRevealScatter', REVEAL.scatter * r.radius);
    m.setParameter('uRevealDot', REVEAL.dot * r.radius);
    m.setParameter('uRevealTint', REVEAL_TINT);
    m.setParameter('uRevealShine', REVEAL_SHINE);
    m.setParameter('uRevealTime', r.start === null ? 0 : (now - r.start) / 1000);
    m.update();
  }

  // ---- cameras -----------------------------------------------------------------------------------------------
  pathPoint(s) {
    const n = this.path.length;
    const x = clamp(s / this.pathLen, 0, 1) * (n - 1);
    const i = Math.min(n - 2, Math.floor(x));
    const t = x - i;
    // Catmull-Rom through the neighbouring samples
    const P = (k) => this.path[clamp(k, 0, n - 1)];
    const cr = (a, b, c, d, key) => {
      const t2 = t * t, t3 = t2 * t;
      const out = new pc.Vec3();
      for (const ax of ['x', 'y', 'z']) {
        out[ax] = 0.5 * ((2 * b[key][ax]) + (-a[key][ax] + c[key][ax]) * t + (2 * a[key][ax] - 5 * b[key][ax] + 4 * c[key][ax] - d[key][ax]) * t2 + (-a[key][ax] + 3 * b[key][ax] - 3 * c[key][ax] + d[key][ax]) * t3);
      }
      return out;
    };
    const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    const p = cr(a, b, c, d, 'p');
    const f = cr(a, b, c, d, 'f').normalize();
    return { p, f };
  }

  basis(f) {
    const right = new pc.Vec3().cross(f, this.up).normalize();
    const up = new pc.Vec3().cross(right, f).normalize();
    return { right, up };
  }

  rotate(v, axis, angle) {
    const q = new pc.Quat().setFromAxisAngle(axis, angle * pc.math.RAD_TO_DEG);
    return q.transformVector(v, new pc.Vec3());
  }

  setMode(mode) {
    if (mode === 'explore' && this.path) {
      // orbit about the point the tour is looking at, from where the tour camera is
      const pos = this.camera.getPosition().clone();
      const fwd = this.camera.forward.clone();
      const target = pos.clone().add(fwd.clone().mulScalar(LOOK_AHEAD));
      this.orbit.target.copy(target);
      const off = pos.clone().sub(target);
      const dist = off.length();
      const { e1, e2 } = this.orbitAxes();
      const h = off.dot(this.up);
      const yaw = Math.atan2(off.dot(e2), off.dot(e1));
      const pitch = Math.asin(clamp(h / dist, -1, 1));
      Object.assign(this.orbit, { yaw, pitch, dist, tYaw: yaw, tPitch: pitch, tDist: dist });
    }
    if (mode !== 'explore') this.keys.clear();
    if (mode === 'tour' && this.mode === 'explore' && this.path) {
      // resume the tour at the path point nearest the camera
      const pos = this.camera.getPosition();
      let best = 0, bd = Infinity;
      const step = this.scene.step || 0.2;
      for (let i = Math.ceil(this.range[0] / step); i <= Math.floor(this.range[1] / step); i += 2) {
        const d = this.path[i].p.distance(pos);
        if (d < bd) { bd = d; best = i; }
      }
      this.s = best * step;
      this.look.yaw = this.look.pitch = 0;
    }
    this.mode = mode;
    this.camera.camera.nearClip = mode === 'tour' ? TOUR_NEAR : EXPLORE_NEAR;
    this.container.dataset.mode = mode;
    this.dispatchEvent(new CustomEvent('mode', { detail: { mode } }));
  }

  orbitAxes() {
    const ref = Math.abs(this.up.z) < 0.9 ? new pc.Vec3(0, 0, 1) : new pc.Vec3(1, 0, 0);
    const e1 = new pc.Vec3().cross(this.up, ref).normalize();
    const e2 = new pc.Vec3().cross(this.up, e1).normalize();
    return { e1, e2 };
  }

  update(dt) {
    const now = performance.now();
    if (this.path) {
      if (this.mode === 'tour') this.updateTour(dt);
      else this.updateOrbit(dt);
    }
    this.updateReveal(now);
  }

  updateTour(dt) {
    if (!this.reduced && !this.dragging && !this.paused) {
      this.s += this.dir * TOUR_SPEED * dt;
      if (this.s > this.range[1]) { this.s = this.range[1]; this.dir = -1; }
      if (this.s < this.range[0]) { this.s = this.range[0]; this.dir = 1; }
    }
    const { p, f } = this.pathPoint(this.s);
    const L = this.look;
    if (!this.dragging) {   // ease the look offset back to the path's gaze
      L.yaw += L.yawV * dt; L.pitch += L.pitchV * dt;
      L.yawV *= Math.exp(-6 * dt); L.pitchV *= Math.exp(-6 * dt);
      const k = 1 - Math.exp(-0.8 * dt);
      L.yaw = lerp(L.yaw, 0, k); L.pitch = lerp(L.pitch, 0, k);
    }
    // backwards along the path: still look forwards along the route (turn around smoothly)
    let fwd = f.clone();
    let g = this.rotate(fwd, this.up, L.yaw);
    const { right } = this.basis(g);
    g = this.rotate(g, right, L.pitch);
    const target = p.clone().add(g.mulScalar(LOOK_AHEAD));
    this.camera.setPosition(p);
    this.camera.lookAt(target, this.up);
  }

  updateOrbit(dt) {
    const o = this.orbit;
    this.fly(dt);
    const k = 1 - Math.exp(-10 * dt);
    o.yaw = lerp(o.yaw, o.tYaw, k);
    o.pitch = lerp(o.pitch, o.tPitch, k);
    o.dist = lerp(o.dist, o.tDist, k);
    const { e1, e2 } = this.orbitAxes();
    const cp = Math.cos(o.pitch);
    const dir = e1.clone().mulScalar(cp * Math.cos(o.yaw))
      .add(e2.clone().mulScalar(cp * Math.sin(o.yaw)))
      .add(this.up.clone().mulScalar(Math.sin(o.pitch)));
    const pos = o.target.clone().add(dir.mulScalar(o.dist));
    this.camera.setPosition(pos);
    this.camera.lookAt(o.target, this.up);
  }

  /** W/A/S/D (arrows) move along the view direction and sideways, Q/E down and up; the orbit point moves along */
  fly(dt) {
    if (!this.keys.size) return;
    const K = this.keys, has = (...c) => c.some((k) => K.has(k));
    const fwd = this.camera.forward.clone();
    const { right } = this.basis(fwd);
    const v = new pc.Vec3();
    if (has('KeyW', 'ArrowUp')) v.add(fwd);
    if (has('KeyS', 'ArrowDown')) v.sub(fwd);
    if (has('KeyD', 'ArrowRight')) v.add(right);
    if (has('KeyA', 'ArrowLeft')) v.sub(right);
    if (has('KeyE')) v.add(this.up);
    if (has('KeyQ')) v.sub(this.up);
    if (v.lengthSq() < 1e-6) return;
    const speed = FLY_SPEED * (this.flyFast ? 3 : 1);
    this.orbit.target.add(v.normalize().mulScalar(speed * dt));
  }

  // ---- input -------------------------------------------------------------------------------------------------
  bindInput() {
    const el = this.container;
    el.style.touchAction = 'pan-y';      // vertical swipes scroll the page in tour mode
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a, select, input')) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button, shift: e.shiftKey });
      if (this.pointers.size === 1) { this.dragging = true; el.setPointerCapture(e.pointerId); }
    });
    const end = (e) => {
      this.pointers.delete(e.pointerId);
      if (!this.pointers.size) this.dragging = false;
      this.pinch = null;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      const h = el.clientHeight || 1;
      if (this.mode === 'explore' && this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch) this.orbit.tDist = clamp(this.orbit.tDist * this.pinch / d, 0.3, 60);
        this.pinch = d;
        return;
      }
      if (this.mode === 'tour') {
        this.look.yaw = clamp(this.look.yaw - dx / h * 1.6, -1.6, 1.6);
        this.look.pitch = clamp(this.look.pitch - dy / h * 1.2, -0.7, 0.7);
        this.look.yawV = -dx / h * 40; this.look.pitchV = -dy / h * 30;
      } else if (p.button === 2 || p.shift) {
        const { right, up } = this.basis(this.camera.forward.clone());
        const s = this.orbit.dist * 1.2 / h;
        this.orbit.target.add(right.mulScalar(-dx * s)).add(up.mulScalar(dy * s));
      } else {
        this.orbit.tYaw -= dx / h * 3;
        this.orbit.tPitch = clamp(this.orbit.tPitch + dy / h * 2.4, -1.45, 1.45);
      }
    });
    el.addEventListener('contextmenu', (e) => { if (this.mode === 'explore') e.preventDefault(); });
    el.addEventListener('wheel', (e) => {
      if (this.mode !== 'explore') return;
      e.preventDefault();
      this.orbit.tDist = clamp(this.orbit.tDist * Math.exp(e.deltaY * 0.0012), 0.3, 60);
    }, { passive: false });
  }

  bindKeys() {
    const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    this.onKeyDown = (e) => {
      if (this.mode !== 'explore' || !this.visible || !MOVE.has(e.code) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();          // the arrows would scroll the page
      this.keys.add(e.code);
      this.flyFast = e.shiftKey;
    };
    this.onKeyUp = (e) => { this.keys.delete(e.code); this.flyFast = e.shiftKey; };
    this.onBlur = () => this.keys.clear();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  setExploreTouch(on) { this.container.style.touchAction = on ? 'none' : 'pan-y'; }

  destroy() {
    this.ro?.disconnect();
    this.io?.disconnect();
    document.removeEventListener('visibilitychange', this.onVis);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.app?.destroy();
    this.canvas?.remove();
    this.app = null;
  }
}
