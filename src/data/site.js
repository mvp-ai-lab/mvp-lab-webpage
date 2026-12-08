// Site-wide content that is not a research module: navigation, news, roles, people.

export const site = {
  name: 'MVP Lab',
  fullName: 'Multimodal, Virtual & Physical Intelligence',
  tagline: 'AI that perceives, creates, understands space, and acts in the physical world.',
  sub: 'From multimodal perception, to virtual world modeling, to physical interaction.',
  email: 'contact@mvp-lab.ai',
  github: 'https://github.com/mvp-ai-lab',
  huggingface: 'https://huggingface.co/mvp-lab',
  location: 'London, United Kingdom',
};

export const nav = [
  { label: 'About', href: '/about/' },
  { label: 'Research', href: '/research/' },
  { label: 'Blog', href: '/blog/' },
  { label: 'Join Us', href: '/join/' },
];

// Newest first. `module` links an item to a research module's accent.
export const news = [
  { date: '2026-11-30', module: 'spatial', title: 'Depth Pro 2 added to the SpatialArena leaderboard, scored on MonoDepth and VideoDepth.', href: 'https://mvp-ai-lab.github.io/SpatialArena/' },
  { date: '2026-11-28', module: 'spatial', title: 'Blog: SpatialArena, where do geometric foundation models stand? (English · 中文)', href: '/blog/spatialarena-geometric-foundation-models/' },
  { date: '2026-12-01', module: 'spatial', title: 'SGT: Stereo Geometry Transformer for full-resolution, zero-shot stereo matching.', href: 'https://arxiv.org/abs/2612.01501' },
  { date: '2026-11-24', module: 'spatial', title: 'SpatialArena released: 52 geometric foundation models on one benchmark.', href: 'https://github.com/mvp-ai-lab/SpatialArena' },
  { date: '2026-05-19', module: 'generative', title: 'RAVEN: real-time autoregressive video extrapolation.', href: 'https://yanzuo.lu/raven/' },
  { date: '2026-05-19', module: 'multimodal', title: 'LLaVA-OneVision-2: open long-video multimodal training.', href: 'https://evolvinglmms-lab.github.io/LLaVA-OneVision-2/' },
  { date: '2026-05-19', module: 'multimodal', title: 'MVP Engine: agentic training recipes for multimodal models.', href: 'https://mvp-ai-lab.github.io/mvp-engine/' },
];

export const director = {
  name: 'Jiankang Deng',
  role: 'Director',
  title: 'Assistant Professor in Computing, Imperial College London',
  href: 'https://jiankangdeng.github.io/',
  photo: '/images/people/jiankang-deng.webp',
  bio: 'His research focuses on multimodal foundation models and generative modeling of the physical world, with a broader goal of connecting computer vision research to real-world applications.',
};

// Team, by research direction (module = the accent and the research page they belong to), in display order.
export const people = [
  {
    name: 'Changrui Chen', module: 'multimodal', photo: '/images/people/changrui-chen.webp',
    title: 'Research Scientist, leads Multimodal Perception research',
    focus: 'Multimodal language models, post-training, semi-supervised learning',
    links: [{ label: 'Homepage', href: 'https://www.geoch.top/' }],
  },
  {
    name: 'Emmanuelle Bourigault', module: 'multimodal', photo: '/images/people/emmanuelle-bourigault.webp',
    title: 'Research Scientist, Multimodal AI',
    focus: 'Multimodal LLMs, post-training, geometry-aware 3D vision',
    links: [{ label: 'Homepage', href: 'https://emmanuelleb985.github.io/emmanuellebourigault/' }],
  },
  {
    name: 'Shangchen Zhou', module: 'generative', photo: '/images/people/shangchen-zhou.webp',
    title: 'Postdoctoral Research Associate, Imperial College London',
    links: [{ label: 'Homepage', href: 'https://shangchenzhou.com/' }],
  },
  {
    name: 'Yanzuo Lu', module: 'generative', photo: '/images/people/yanzuo-lu.webp',
    title: 'PhD student, Imperial College London',
    focus: 'Real-time and long-video world models',
    links: [{ label: 'Homepage', href: 'https://yanzuo.lu' }],
  },
  {
    name: 'Yu Chen', module: 'spatial', photo: '/images/people/yu-chen.webp',
    title: 'Research Scientist, leads spatial intelligence research',
    focus: '3D coding LLMs, 3D/4D foundation models, geometric reconstruction',
    links: [{ label: 'Homepage', href: 'https://aibluefisher.github.io/' }],
  },
  {
    name: 'Zhelun Shen', module: 'spatial', photo: '/images/people/zhelun-shen.webp',
    title: 'PhD student, Imperial College London',
    links: [{ label: 'Homepage', href: 'https://gallenszl.github.io/' }],
  },
  {
    name: 'Junpeng Jing', module: 'spatial', photo: '/images/people/junpeng-jing.webp',
    title: 'Postdoctoral Research Associate, Imperial College London',
    links: [{ label: 'Homepage', href: 'https://tomtomtommi.github.io/' }],
  },
  {
    name: 'Haosen Yang', module: 'spatial', photo: '/images/people/haosen-yang.webp',
    title: 'Visiting Researcher',
    links: [{ label: 'Homepage', href: 'https://happy-hsy.github.io/' }],
  },
  {
    name: 'Fei Ni', module: 'physical', photo: '/images/people/fei-ni.webp',
    title: 'Postdoctoral Research Associate, Imperial College London',
    focus: 'Reinforcement learning, embodied AI (MSCA Fellowship)',
    links: [{ label: 'Homepage', href: 'https://fei-ni.github.io/' }, { label: 'Scholar', href: 'https://scholar.google.com/citations?user=qCXW6sYAAAAJ&hl=zh-CN' }],
  },
  {
    name: 'Zerui Chen', module: 'physical', photo: '/images/people/zerui-chen.webp',
    title: 'Research Associate, Imperial College London',
    focus: 'Embodied agents, VLM reasoning, world models',
    links: [{ label: 'Homepage', href: 'https://zerchen.github.io/' }],
  },
  {
    name: 'Zhuo Chen', module: 'physical', photo: '/images/people/zhuo-chen.webp',
    title: 'Visiting Researcher',
    focus: 'Visual-tactile sensing',
    links: [{ label: 'Homepage', href: 'https://zhuochenn.github.io/' }],
  },
];

// How each direction is introduced on the About page (the research loop: perceive, generate, simulate, act).
export const TEAM_GROUPS = [
  { module: 'multimodal', verb: 'Perceive', label: 'Multimodal AI' },
  { module: 'generative', verb: 'Generate', label: 'Generative AI' },
  { module: 'spatial', verb: 'Simulate', label: 'Spatial AI / World Models' },
  { module: 'physical', verb: 'Act', label: 'Physical AI' },
];

export const MODULE_TITLE = { multimodal: 'Multimodal AI', generative: 'Generative AI', spatial: 'Spatial AI', physical: 'Physical AI' };

export const collaborators = [
  'Imperial College London', 'HKUST', 'National University of Singapore', 'KTH', 'University of Surrey',
];

const benefits = [
  'Competitive base salary, with individually negotiated packages for exceptional candidates.',
  'Annual performance bonus.',
  'Healthy work-life balance.',
  'Rich collaboration opportunities with frontier labs.',
];

export const roles = [
  {
    id: 'mllm-research',
    title: 'MLLM Research',
    module: 'multimodal',
    summary: 'Work on MLLM training, model architecture, and open-source training framework optimization for frontier multimodal systems.',
    type: 'Intern / Full-time', place: 'London', mode: 'On-site / Hybrid',
    focus: ['Research on ViT and MLLM models.', 'Reasoning multimodal models.', 'Large scale model training.'],
    requirements: [
      'Strong coding ability and practical engineering implementation skills.',
      'Long-term commitment to AGI and active exploration of frontier multimodal technologies.',
      'Large scale ViT, LLM, VLM, or MLLM training experience is a plus.',
    ],
    benefits,
  },
  {
    id: 'mllm-infra',
    title: 'MLLM Infra Engineering',
    module: 'multimodal',
    summary: 'Build the systems and frameworks that make MLLM training, serving, and model engineering easy to use and efficient at scale.',
    type: 'Intern / Full-time', place: 'London', mode: 'On-site / Hybrid',
    focus: [
      'Build scalable training infrastructure for multimodal models.',
      'Optimize GPU utilization, cluster scheduling, large scale cluster performance, and end-to-end training throughput across large-scale MLLM workloads.',
      'Develop reliable model engineering systems for evaluation, inference, deployment, and fast iteration from research prototypes to production services.',
    ],
    requirements: [
      'Strong coding ability, systems design, and reliable implementation.',
      'Deep understanding of large-model frameworks such as PyTorch and distributed training stacks.',
      'Experience optimizing model architecture, training pipelines, inference performance, or infrastructure is strongly preferred.',
      'Large-scale training, GPU systems, cluster scheduling, or online model serving experience is a plus.',
    ],
    benefits,
  },
];

export const fmtDate = (iso) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
