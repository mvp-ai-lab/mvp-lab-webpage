---
order: 3
title: Spatial AI
short: Turning the real world into digital worlds, building real-world simulators from captures at city scale.
thesis: From the real world to <em>digital worlds</em> you can simulate.
accent: spatial
status: ready
themes:
  - Large-scale 3D Gaussian splatting
  - Geometric foundation models
  - Stereo matching and metric depth
  - Novel view synthesis
  - Multi-sensor capture (RGB + LiDAR)
  - Real-to-sim digital twins
projects:
  - title: SpatialArena
    tagline: Where do geometric foundation models stand?
    venue: arXiv 2026
    summary: An open arena for geometric foundation models (monocular depth networks, feed-forward 3D/4D reconstruction models and vision–language models that predict geometry), all scored on the same data, with the same metrics, under the same rules, with robust and deterministic alignment.
    image: /images/projects/spatialarena.svg
    imageAlt: SpatialArena logo
    video: /media/projects/spatialarena-loop.mp4
    poster: /media/projects/spatialarena-loop.jpg
    mediaCaption: "One of our 30 LiDAR captures: the fused point cloud, the camera path, and each frame's image and LiDAR depth"
    featured: true
    stats:
      - { value: "5", label: "tasks, from monocular depth to SLAM" }
      - { value: "23 + 1", label: "public datasets + our own captures" }
      - { value: "418,929", label: "images" }
      - { value: "52", label: "models evaluated" }
    links:
      - { label: Leaderboard, href: "https://mvp-ai-lab.github.io/SpatialArena/" }
      - { label: arXiv, href: "https://arxiv.org/abs/2611.32816" }
      - { label: Code, href: "https://github.com/mvp-ai-lab/SpatialArena" }
      - { label: Dataset, href: "https://huggingface.co/datasets/mvp-lab/SpatialArena-Dataset" }
  - title: SGT
    tagline: Stereo Geometry Transformer, scaling full-resolution stereo matching.
    venue: arXiv 2026
    summary: A large transformer for full-resolution stereo matching with strong zero-shot generalization. Standard ViTs initialise and iteratively refine disparity at full image resolution, and a simplified mixture-of-Laplace loss keeps training stable as the model scales, turning a stereo pair into a metric point cloud.
    image: /images/projects/sgt-teaser.webp
    imageAlt: "SGT zero-shot results on real-world scenes: left image, predicted disparity and metric point cloud"
    imageFit: contain
    mediaCaption: "Zero-shot stereo reconstruction in real-world scenes: left image, disparity, metric point cloud"
    stats:
      - { value: "−42.3%", label: "zero-shot Bad-1 error on the ETH3D test leaderboard vs. the strongest baseline" }
    links:
      - { label: Project page, href: "https://tomtomtommi.github.io/SGT/" }
      - { label: arXiv, href: "https://arxiv.org/abs/2612.01501" }
      - { label: Code, href: "https://github.com/TomTomTommi/SGT" }
  - title: FreeScale
    tagline: Scaling 3D scenes via certainty-aware free-view generation.
    venue: CVPR 2026
    summary: An imperfect reconstruction is still a rich geometric proxy. FreeScale samples novel viewpoints that are both semantically meaningful and minimally affected by reconstruction error, turning sparse real captures into scalable training data for feed-forward novel-view synthesis and per-scene 3DGS.
    image: /images/projects/freescale-teaser.png
    imageAlt: FreeScale teaser figure
    imageFit: contain
    compare: { src: /media/projects/freescale-vs-difix.mp4, poster: /media/projects/freescale-poster.jpg, left: Difix3D+, right: FreeScale }
    mediaCaption: "Free-view rendering on DL3DV-10K scenes: move across the frame to compare Difix3D+ (left) with FreeScale (right)"
    featured: true
    stats:
      - { value: "+2.7 dB", label: "PSNR on out-of-distribution benchmarks" }
    links:
      - { label: Project page, href: "https://mvp-ai-lab.github.io/FreeScale" }
      - { label: arXiv, href: "https://arxiv.org/abs/2604.10512" }
      - { label: Code, href: "https://github.com/mvp-ai-lab/FreeScale" }
      - { label: Models, href: "https://huggingface.co/mvp-ai-lab/FreeScale" }
  - title: Large-scale reconstruction
    tagline: Distributed Gaussian splatting, from street to city.
    venue: In-house · builds on DOGS, NeurIPS 2024
    video: /media/projects/reconstruction-reel.mp4
    poster: /media/projects/reconstruction-reel.jpg
    mediaCaption: "Fly-throughs of our own reconstructions, rendered live with the 3DGS viewer on this site"
    summary: Every world on this page was captured with our handheld rig (three cameras and a LiDAR) and reconstructed with our in-house distributed 3DGS pipeline, building on DOGS, which splits large scenes across GPUs and reaches consensus between them.
    stats:
      - { value: "90", label: "scenes captured across London, Cambridge, Edinburgh and York" }
---

Spatial intelligence connects the real world to its digital counterpart. We capture real places,
reconstruct them as photoreal digital worlds, and turn those worlds into real-world simulators
where models can be trained, evaluated and acted in, with benchmarks that tell us how well a
model really understands geometry.
