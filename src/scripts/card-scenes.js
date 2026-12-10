// Particle animations for project cards (ProjectCard.astro, `scene:` in a module's frontmatter).
// Each one is a small, self-looping version of a stage; `mount` builds it inside a card's media area and
// returns { start, stop } so the card can run it only while it is on screen.

const pct = (v) => `${(v * 100).toFixed(2)}%`;

// HUD pieces drawn over a scene: panels, notes and meters, in the style of the stage labels
const CSS = `
[data-card-scene] [data-tags] :is(div, p, b, i, em) { font-style: normal; margin: 0; }
[data-card-scene] .h-panel { position: absolute; top: 14px; padding: 10px 13px 11px; border-radius: 10px; background: rgba(7,8,11,.6); border: 1px solid rgba(238,240,244,.14); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); max-width: 64%; }
[data-card-scene] .h-panel.l { left: 14px; } [data-card-scene] .h-panel.r { right: 14px; text-align: right; }
[data-card-scene] .h-eye { font: 500 9.5px/1.4 var(--f-mono); letter-spacing: .1em; text-transform: uppercase; color: #6aa8f5; }
[data-card-scene] .h-title { font: 540 16px/1.25 var(--f-display); letter-spacing: -.01em; color: #eef0f4; margin-top: 2px; }
[data-card-scene] .h-num { display: inline-block; font: 540 34px/1 var(--f-display); letter-spacing: -.04em; font-variant-numeric: tabular-nums; background: var(--em-stage); -webkit-background-clip: text; background-clip: text; color: transparent; margin-top: 4px; }
[data-card-scene] .h-sub { font: 10.5px/1.45 var(--f-mono); letter-spacing: .04em; color: rgba(238,240,244,.8); margin-top: 3px; }
[data-card-scene] .h-note { position: absolute; padding-left: 9px; border-left: 2px solid #4fb4ee; font: 10px/1.45 var(--f-mono); letter-spacing: .06em; text-transform: uppercase; color: rgba(238,240,244,.85); text-shadow: 0 1px 10px rgba(7,8,11,.95); opacity: 0; transform: translateY(5px); transition: opacity .6s, transform .6s; }
[data-card-scene] .h-note b { display: block; width: fit-content; font: 560 15px/1.35 var(--f-display); letter-spacing: -.01em; text-transform: none; background: var(--em-stage); -webkit-background-clip: text; background-clip: text; color: transparent; text-shadow: none; }
[data-card-scene] .h-note.on { opacity: 1; transform: none; }
[data-card-scene] .h-meters { position: absolute; left: 14px; right: 14px; bottom: 46px; display: grid; gap: 7px; }
[data-card-scene] .h-meter { display: grid; grid-template-columns: 118px 1fr 34px; align-items: center; gap: 10px; font: 9.5px/1 var(--f-mono); letter-spacing: .08em; text-transform: uppercase; color: rgba(238,240,244,.8); }
[data-card-scene] .h-meter i { display: block; height: 3px; border-radius: 3px; background: rgba(238,240,244,.16); overflow: hidden; }
[data-card-scene] .h-meter i em { display: block; height: 100%; width: 100%; transform-origin: left; background: var(--em-stage); }
[data-card-scene] .h-meter.flat i em { background: #eef0f4; }
[data-card-scene] .h-meter b { font: 500 12px/1 var(--f-mono); color: #eef0f4; text-align: right; font-variant-numeric: tabular-nums; }
[data-card-scene] .h-axis { position: absolute; left: 9%; right: 9%; display: flex; justify-content: space-between; font: 9.5px/1 var(--f-mono); letter-spacing: .08em; text-transform: uppercase; color: rgba(238,240,244,.7); transition: opacity .6s; }
[data-card-scene] .h-chips { position: absolute; left: 14px; right: 14px; display: flex; gap: 6px; justify-content: center; opacity: 0; transition: opacity .6s; }
[data-card-scene] .h-chips.on { opacity: 1; }
[data-card-scene] .h-chips i { padding: 5px 9px; border-radius: 999px; border: 1px solid rgba(238,240,244,.2); font: 9.5px/1 var(--f-mono); letter-spacing: .06em; text-transform: uppercase; color: rgba(238,240,244,.6); transition: color .4s, border-color .4s, background .4s; }
[data-card-scene] .h-chips i.on { color: #07080b; background: #6fe3da; border-color: #6fe3da; }
/* phones: the card is about 340px wide, so every piece gets smaller and the notes move apart */
@media (max-width: 640px) {
  [data-card-scene] .h-panel { top: 10px; padding: 7px 10px 8px; max-width: 56%; }
  [data-card-scene] .h-panel.l { left: 10px; } [data-card-scene] .h-panel.r { right: 10px; }
  [data-card-scene] .h-eye { font-size: 8px; letter-spacing: .08em; }
  [data-card-scene] .h-title { font-size: 13px; }
  [data-card-scene] .h-num { font-size: 24px; }
  [data-card-scene] .h-sub { font-size: 9px; }
  [data-card-scene] .h-note { font-size: 8.5px; padding-left: 7px; max-width: 42%; }
  [data-card-scene] .h-note b { font-size: 13px; }
  [data-card-scene] .h-note.p { left: 54% !important; }
  [data-card-scene] .h-note.rec { left: 14% !important; }
  [data-card-scene] .h-meters { left: 12px; right: 12px; bottom: 42px; gap: 6px; }
  [data-card-scene] .h-meter { grid-template-columns: 96px 1fr 26px; gap: 8px; font-size: 8.5px; }
  [data-card-scene] .h-axis { font-size: 8px; letter-spacing: .05em; }
  [data-card-scene] .h-chips i { padding: 4px 7px; font-size: 8.5px; }
}
`;
let styled = false;
const style = () => { if (styled) return; styled = true; const el = document.createElement('style'); el.textContent = CSS; document.head.appendChild(el); };
const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

const SCENES = {
  // LLaVA-OneVision-2: a long video flown through as a tunnel of frames
  async tunnel(view, { step, hud }) {
    const { TunnelStage } = await import('./tunnel-stage.js');
    const text = { short: 'a 30-second clip, frame by frame', long: 'the same token budget, stretched over a long video', hold: 'dense I-frames, motion-rich P-frame patches', tokens: 'one token sequence, in time order' };
    const panel = el('h-panel l', '<p class="h-eye">LLaVA-OneVision-2 · codec-aligned video</p><p class="h-title">A long video, as the codec sees it</p>');
    const time = el('h-panel r', '<p class="h-eye">video length</p><p class="h-num" data-tc>00:30</p>');
    const iNote = el('h-note', '<b>I-frame</b>kept whole'), pNote = el('h-note p', '<b>P-frames</b>only the patches that moved');
    Object.assign(iNote.style, { left: '7%', top: '60%' }); Object.assign(pNote.style, { left: '60%', top: '60%' });
    const meters = el('h-meters', '<div class="h-meter flat"><p>token budget</p><i><em></em></i><b>54</b></div><div class="h-meter"><p>frames covered</p><i><em data-fill></em></i><b data-frames>6</b></div>');
    const legend = el('h-axis', '<p>▮ I-frame tokens · dense</p><p>P-frame tokens · sparse</p><p>time →</p>');
    Object.assign(legend.style, { top: '57%', left: '7%', right: '7%', opacity: '0' });
    hud.replaceChildren(panel, time, iNote, pNote, legend, meters);
    const tc = time.querySelector('[data-tc]'), fill = meters.querySelector('[data-fill]'), frames = meters.querySelector('[data-frames]');
    const stage = new TunnelStage(view);
    stage.addEventListener('phase', (e) => {
      step(text[e.detail.name]);
    });
    stage.addEventListener('tick', (e) => {
      // labels follow what is on screen: the notes leave before the tunnel folds, the legend arrives once
      // the token line has formed and leaves before it opens again
      const t = e.detail.t;
      iNote.classList.toggle('on', t > 1.0 && t < 11.4);
      pNote.classList.toggle('on', t > 2.4 && t < 11.7);
      legend.style.opacity = t > 13.9 && t < 16.2 ? '1' : '0';
      tc.textContent = clock(e.detail.seconds);
      frames.textContent = String(e.detail.frames);
      fill.style.transform = `scaleX(${(e.detail.frames / 18).toFixed(3)})`;
    });
    return stage;
  },

  // LLaVA-OneVision-1.5: the open training data, balanced by concept and packed
  async balance(view, { step, hud }) {
    const { BalanceStage } = await import('./balance-stage.js');
    const text = {
      tail: 'pretraining pairs stacked by visual concept', balance: 'concept balancing: rare concepts are resampled up',
      pack: 'offline packing: samples laid end to end', stages: 'a three-stage training recipe, released in full', fade: 'reproducible training at scale',
    };
    const say = {
      tail: ['85M', 'image-text pairs · long-tailed'], balance: ['85M', 'image-text pairs · concept-balanced'],
      pack: ['~1×', 'offline data packing, up to ~11×'], stages: ['22M', 'instruction samples on top'], fade: ['22M', 'instruction samples on top'],
    };
    const panel = el('h-panel r', '<p class="h-eye">LLaVA-OneVision-1.5 · open training data</p><p class="h-num" data-num></p><p class="h-sub" data-sub></p>');
    const axis = el('h-axis', '<p>frequent concepts</p><p>rare concepts →</p>');
    axis.style.top = '77%';
    const chips = el('h-chips', '<i>stage 1</i><i>stage 1.5</i><i>stage 2</i>');
    chips.style.top = '70%';      // under the packed rows, clear of the panel
    hud.replaceChildren(panel, axis, chips);
    const num = panel.querySelector('[data-num]'), sub = panel.querySelector('[data-sub]'), chip = [...chips.children];
    let phase = 'tail';
    const stage = new BalanceStage(view);
    stage.addEventListener('phase', (e) => {
      phase = e.detail.name;
      step(text[phase]);
      [num.textContent, sub.textContent] = say[phase];
      axis.style.opacity = phase === 'tail' || phase === 'balance' ? '1' : '0';
      chips.classList.toggle('on', phase === 'stages');
    });
    stage.addEventListener('tick', (e) => {
      if (phase === 'pack') num.textContent = `~${Math.round(1 + 10 * e.detail.pack)}×`;
      chip.forEach((c, i) => c.classList.toggle('on', phase === 'stages' && e.detail.stage > i + 0.15));
    });
    return stage;
  },

  // the hero's codec scene, framed for a card (not used at the moment; LLaVA-OneVision-2 shows the tunnel)
  async codec(view, { step }) {
    const { CodecStage } = await import('./codec-stage.js');
    const text = {
      assemble: 'a video frame, as dots', unroll: 'unroll the video through time', select: 'first frame whole, then only what moved',
      stream: 'stream them as tokens, in time order', answer: 'same token budget, more frames', disperse: 'codec-aligned video tokens',
    };
    const stage = new CodecStage(view, { center: [0.5, 0.42], rail: [0.08, 0.92, 0.82], span: [0.84, 0.16], keepRail: false, quiet: false });
    stage.addEventListener('phase', (e) => step(text[e.detail.name]));
    return stage;
  },

  // MVP Engine: the hero's engine scene, framed for a card
  async engine(view, { step, tags, hud }) {
    const { EngineStage } = await import('./engine-stage.js');
    const text = {
      core: 'a small, stable core: the training loop', kits: 'kits: callable APIs, an open set', recipe: 'the experiment lives in a recipe',
      swap: 'swap the recipe: text → vision + text', train: 'train: loss, logs, checkpoints', disperse: 'swap the recipe, the core stays',
    };
    const stage = new EngineStage(view, { center: [matchMedia('(max-width: 640px)').matches ? 0.59 : 0.5, 0.4], radius: [0.19, 0.15], rail: [0.1, 0.9, 0.895], curve: [0.06, 0.94, 0.77, 6.5] });
    // the kit names arrive with the kits, not before
    hud.style.opacity = '0';
    stage.addEventListener('phase', (e) => {
      step(text[e.detail.name]);
      hud.style.opacity = e.detail.name === 'core' || e.detail.name === 'disperse' ? '0' : '1';
    });
    // what the recipe holds, written in the free space left of the ring
    const rec = el('h-note rec', '<b>recipes/</b><p data-rec>text</p>');
    Object.assign(rec.style, { left: '15%', top: '30%' });
    hud.parentElement.appendChild(rec);
    const recText = rec.querySelector('[data-rec]');
    stage.addEventListener('tick', (e) => {
      const t = e.detail.t;
      rec.classList.toggle('on', t > 5.2 && t < 13.6);
      const now = t > 7.0 ? 'vision + text' : 'text';
      if (recText.textContent !== now) recText.textContent = now;
    });
    stage.addEventListener('layout', (e) => tags(e.detail.kits.map((k) => ({ label: k.label, x: k.x, y: k.y, above: k.above, left: k.align === 'left', hl: k.late }))));
    return stage;
  },
};

/**
 * @param {HTMLElement} card  the card's media element: holds [data-cv] (canvas), [data-tags] (labels), [data-step] (caption)
 * @param {string} kind       a key of SCENES
 */
export async function mount(card, kind) {
  const build = SCENES[kind];
  if (!build) throw new Error(`unknown card scene: ${kind}`);
  const stepEl = card.querySelector('[data-step]');
  const tagsEl = card.querySelector('[data-tags]');
  style();
  const stage = await build(card.querySelector('[data-cv]'), {
    hud: tagsEl,
    step: (text) => { if (stepEl && text) stepEl.textContent = text; },
    tags: (list) => {
      if (!tagsEl) return;
      tagsEl.replaceChildren(...list.map((t) => {
        const s = document.createElement('span');
        s.textContent = t.label;
        s.style.left = pct(t.x); s.style.top = pct(t.y);
        if (t.above) s.dataset.above = '';
        if (t.left) s.dataset.left = '';
        if (t.hl) s.classList.add('hl');
        if (t.up) s.classList.add('up');
        return s;
      }));
    },
  });
  await stage.init();
  return {
    start: () => { if (!stage.running) stage.start(); },
    stop: () => stage.stop(),
  };
}
