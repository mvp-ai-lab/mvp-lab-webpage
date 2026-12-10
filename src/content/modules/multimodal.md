---
order: 1
title: Multimodal AI
short: Open foundation models that see, read and listen, with long-video understanding and reproducible training.
thesis: Models that <em>perceive</em> across every modality, trained in the open.
accent: multimodal
status: ready
themes:
  - Open MLLM training recipes
  - Long-video perception
  - Codec-aligned video modeling
  - Training infrastructure
projects:
  - title: LLaVA-OneVision-2
    tagline: Open long-video multimodal training.
    venue: "2026"
    summary: Extends fully open 8B-class vision-language training from 30-second clips to videos up to 15 minutes, using codec-aligned sparsity (dense I-frames, motion-rich P-frame patches) and a length-stratified caption corpus of roughly 8M clips.
    image: /images/posts/llava-onevision-2.png
    scene: tunnel
    imageAlt: LLaVA-OneVision-2 thumbnail
    featured: true
    stats:
      - { value: "15 min", label: "video length, up from 30 s" }
      - { value: "~8M", label: "captioned clips" }
    links:
      - { label: Project page, href: "https://evolvinglmms-lab.github.io/LLaVA-OneVision-2/" }
      - { label: Code, href: "https://github.com/EvolvingLMMs-Lab/LLaVA-OneVision-2" }
  - title: LLaVA-OneVision-1.5
    tagline: Reproducible multimodal training at scale.
    summary: Turns a multimodal model release into a reproducible training system, with data, training stages, evaluation and deployment artifacts that others can inspect and rerun.
    image: /images/posts/llava-onevision-1-5.png
    scene: balance
    imageAlt: LLaVA-OneVision-1.5 thumbnail
  - title: MVP Engine
    tagline: Agentic training recipes for multimodal models.
    summary: A lightweight training engine that avoids over-abstraction. A small, stable core, concrete experiment recipes, and coding-agent skills that write parallelism, packing and freeze policies directly into the recipe.
    image: /images/posts/mvp-engine-agentic-training.png
    scene: engine
    imageAlt: MVP Engine thumbnail
    links:
      - { label: Website, href: "https://mvp-ai-lab.github.io/mvp-engine/" }
      - { label: Code, href: "https://github.com/mvp-ai-lab/mvp-engine" }
---

Placeholder text drawn from our existing posts. The Multimodal team will supply the final
thesis, projects and media.
