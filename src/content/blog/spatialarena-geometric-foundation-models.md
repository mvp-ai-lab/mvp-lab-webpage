---
title: "SpatialArena: Where Do Geometric Foundation Models Stand?"
summary: "One open arena for monocular depth, feed-forward 3D/4D, video generative and geometry-predicting VLMs: 5 tasks, 23 public datasets plus 30 captured scenes, 52 models, one robust protocol, and what it tells us about where the field stands."
date: 2026-11-28
author: "Yu Chen"
category: "Research"
tags: ["3D Vision","Benchmark","Depth Estimation","SLAM","Foundation Models"]
lang: en
group: "ba625f7e88e"
cover: "/blog/spatialarena-geometric-foundation-models/assets/fig1_overview.jpg"
jayusId: "b99a85a2272"
---
> **TL;DR.** We built [SpatialArena](https://mvp-ai-lab.github.io/SpatialArena/), an open arena for *geometric foundation models*: monocular depth networks, feed-forward 3D/4D reconstruction models, video generative models, long-sequence SLAM systems and vision–language models that predict geometry. It spans **5 tasks** (MonoDepth, VideoDepth, MVRecon, SfM, SLAM) on **23 public datasets with 418,929 images**, plus **SpatialArena**, 30 large-scale scenes we captured with a handheld LiDAR and three-camera rig. That is **34 task–dataset pairs and 456 evaluation cases**. Every one of **52 models** is scored with the same inputs, metrics and robust, deterministic alignment. Three findings stand out:
>
> 1. **Single-image depth is close to saturation on public benchmarks, but not on large, uncontrolled scenes.** The best public MonoDepth AbsRel improved only from 5.5% to 4.9% in two years, while on our captures errors are 3–4× higher.
> 2. **General models are absorbing specialised ones.** Feed-forward 3D/4D models match monocular specialists on public data, surpass them once our captures are scored, and halve the error of the best dedicated video depth model.
> 3. **VLMs improve fastest on single-image depth but remain far behind**, lacking metric precision and consistency across frames.
>
> No model leads on every dataset, and no feed-forward model handles long recordings on its own. Our analysis traces the failures on uncontrolled scenes to three properties that public benchmarks lack: **rolled views, a wide depth range within one image, and large camera motion over long walks**.
>
> [Paper](https://arxiv.org/abs/2611.32816) · [Code](https://github.com/mvp-ai-lab/SpatialArena) · [Leaderboard](https://mvp-ai-lab.github.io/SpatialArena/) · [Dataset](https://huggingface.co/datasets/mvp-lab/SpatialArena-Dataset)

![SpatialArena at a glance](/blog/spatialarena-geometric-foundation-models/assets/fig1_overview.jpg "Overview of SpatialArena: (a) against existing geometry benchmarks along six axes, each normalised by its largest value (sequence length in log frames); (b) datasets, models and longest sequence of each benchmark; (c) score of eight leading models on each dataset (†: excluded from the ranking); no model leads on every dataset; (d) evaluated models by family; (e) scenes of our SpatialArena dataset, which feeds all five tasks.")

## Why geometric foundation models need an arena

Perceiving the 3D world from images is going through the shift that NLP went through a few years ago. Depth, camera pose and scene geometry used to come from separate hand-engineered pipelines (COLMAP, ORB-SLAM). They are now predicted by large networks trained on massive data:

- monocular depth models generalise to unseen scenes without finetuning;
- feed-forward 3D/4D models predict cameras, depth and point maps for thousands of frames in one pass;
- vision–language models begin to predict metric geometry.

These *geometric foundation models* raise questions beyond any single task. Will general models absorb the specialised ones, as LLMs did in NLP? Where do improvements actually come from? And is the field converging towards models that understand 3D geometry, or towards models that fit a few test sets?

Answering them requires measurement. ImageNet made progress in recognition visible and comparable, and holistic evaluations and open arenas track how LLMs evolve. Geometric foundation models have no such common ground, and three problems make their results hard to compare:

1. **Every work evaluates with its own tools.** Frame sampling, input resolution, test splits and evaluation code differ from paper to paper. Most reuse the Marigold, π³ or DA3-BENCH protocols with their own variations. A reported gap between two models may come from the evaluation rather than from the models.
2. **Metric computation is neither consistent nor robust.** Most models predict geometry up to scale, so every score passes through an alignment to the ground truth, and that alignment can matter more than the model (see below).
3. **Coverage is partial.** Few papers test dynamic scenes, aerial views, weakly textured objects or recordings of thousands of frames, and some "test" scenes are part of the evaluated models' training data.

Existing benchmarks each cover one slice: RobustMVD (multi-view depth), GeoBench (retrains monocular models under controlled settings), E3D-Bench (16 geometric foundation models), the concurrent SpatialBench (41 model variants on 19 datasets) and UAVFF3D (UAV imagery). SpatialArena is built on three principles:

- **Fairness.** One evaluation suite scores every model from its outputs, with the same inputs, alignment and metrics. Datasets that models were trained on are excluded from the ranking.
- **Robust measurement.** Depth is aligned by a robust fit in each model's native output space, on pixels chosen by the ground truth alone. Trajectories are aligned by a pose-aware, outlier-robust similarity estimator.
- **Breadth.** Five tasks, from monocular and video depth to multi-view reconstruction, SfM and SLAM on recordings of nearly 19k frames. They run on indoor, outdoor, aerial, object-centric, static and dynamic scenes, and on 30 new large-scale scenes with accurate poses and depth.

### Alignment can outweigh the gap between models

The second problem surprised us most. On **identical predictions**, the alignment alone moves the score by more than the gap between many neighbouring models:

- A **least-squares** depth fit raises the AbsRel of VGGT-Ω and DA3-G by **55–59%** over a robust fit (VGGT-Ω: 6.56% → 10.40%).
- Fitting a **disparity** model (Lotus-D) in **depth** space nearly **triples** its AbsRel (26.44% vs 9.55%).
- The closed-form **Umeyama** fit on camera centres, used by almost every SLAM table, **understates** the ATE of failing methods by up to **2.6×**.

Part 2 below gives the full studies.

## Part 1: Broad data

### Problem setting

A scene is a set of $N$ images $\mathcal{I}=\{I_i\}_{i=1}^{N}$. Depending on the task, a model $f$ predicts per-image depth $\hat D_i$, intrinsics $\hat K_i$ and world-to-camera extrinsics $\hat T_i=[\hat R_i\,|\,\hat{\mathbf t}_i]\in SE(3)$. These are compared with ground-truth $D_i$, $K_i$, $T_i$ and, where available, a reference surface $\mathcal S$.

### Five tasks

| Task | What is predicted | Datasets | Alignment | Metrics |
| --- | --- | --- | --- | --- |
| **MonoDepth** | per-image depth | NYUv2, KITTI (Eigen), ETH3D, DIODE, HAMMER, iBims-1, Spring†, Synth4K, AerialMetric, SpatialArena | affine, per image | AbsRel, δ<τ (τ ∈ {1.03, 1.25, 1.25², 1.25³}), normal angular error |
| **VideoDepth** | depth for a clip | Sintel, Bonn, KITTI, DyCheck, SpatialArena | affine, per sequence | AbsRel, δ<τ |
| **MVRecon** | fused reconstruction | 7-Scenes, ScanNet++†, HiRoom, NRGBD, ETH3D, Tanks&Temples, DTU, SpatialArena | Sim(3) on poses, then TSDF fusion (SpatialArena: back-projection) | Acc, Comp, Overall; precision, recall, F-score |
| **SfM** | cameras from unordered images | ETH3D, Tanks&Temples, IMC Phototourism, DTU, ScanNet++†, HiRoom, TexturePoorSfM, SpatialArena | none (pairwise); Sim(3) for ATE | RRA/RTA, AUC up to 30°, mAA@30°, ATE |
| **SLAM** | trajectory of one recording | 7-Scenes, TUM RGB-D, Oxford Spires, VBR, KITTI Odometry, SpatialArena | Sim(3) | ATE, RPE, pose AUC, drift, completeness |

† Kept in every per-dataset table as a diagnostic but excluded from the aggregate ranking (training-data overlap).

- **MonoDepth** reports the strict **δ<1.03** besides the usual δ<1.25, because δ<1.03 still separates models that saturate δ<1.25. Where intrinsics exist, it also scores the angular error of normals derived from the aligned depth.
- **VideoDepth** fits **one** affine transform per sequence, so per-frame scale drift is penalised.
- **MVRecon** builds a reconstruction exactly as a downstream user would. It aligns the poses with the Sim(3) estimator, rescales the depths with the recovered scale, and fuses all views into a TSDF volume (on SpatialArena, back-projects them into one point cloud). The result is compared with a laser scan, mesh or LiDAR map, with F-score at τ = 25 cm.
- **SfM** tests camera recovery from unordered images, including SpatialArena scenes that mix three rig cameras looking in different directions.
- **SLAM** feeds each complete recording in a single pass at a fixed stride. Because sequence length dominates both difficulty and memory, it is split into **short**, **long** and **large** range tracks (up to 364, 1,211 and 18,846 input frames). Within a track and dataset, methods are ranked by the mean of their ATE and drift ranks.

![Datasets](/blog/spatialarena-geometric-foundation-models/assets/fig2_datasets.jpg "Datasets of SpatialArena: (a) evaluation cases by environment, static/dynamic and scene type, and per dataset, stacked by task; (b) unique images per dataset; the 23 public datasets hold 418,929 images; (c) conditions each dataset tests and the tasks that use it. All five tasks test indoor and outdoor scenes, whereas aerial views, internet photos and recordings of more than 10k frames are tested by one task each. SpatialArena adds large-scale scenes with accurate poses and depth to all five tasks.")

### Protocol

**Tracks.** Geometric priors are an explicit axis of the protocol. In `rgb` the model sees only images, in `rgbc` it also gets the ground-truth COLMAP cameras, and in `rgbd` it also gets the ground-truth depth. A (task, track) pair is evaluated only if the prior does not trivially reveal the target:

| | `rgb` | `rgbc` | `rgbd` |
| --- | :---: | :---: | :---: |
| MonoDepth | ✓ | | |
| VideoDepth | ✓ | ✓ | |
| MVRecon | ✓ | ✓ | ✓ (only where GT depth is sparse: 7-Scenes, ETH3D, DTU) |
| SfM | ✓ | | ✓ |
| SLAM | ✓ | | ✓ |

**Only `rgb` enters the ranking.**

**Identical inputs.** VideoDepth, MVRecon and SfM scenes are capped at **100 frames** (following DA3-BENCH), drawn as a fixed-seed random subset in temporal order and processed in one forward pass, so all predictions of a scene share one coordinate frame. On SpatialArena, VideoDepth clips are fed whole, and MVRecon and SfM are capped at **300 frames**. Each method runs at its native input resolution, and our adapters invert every resize, pad and crop, so metrics are always computed at ground-truth resolution. For SLAM, every sequence is written once at a width of **504 px** (36 patches of 14 px), so all methods see identical pixels.

**Same hardware, honest failures.** All jobs run on one NVIDIA H200 (141 GB) with 512 GB host RAM per node. A method enters a SLAM range if its measured single-pass memory covers the longest input of that range. A failing sequence (out of memory, or longer than the model accepts) **scores 0**, and its cause is recorded.

| SLAM range | 7-Scenes, TUM | Oxford Spires | SpatialArena | Max input |
| --- | ---: | ---: | ---: | ---: |
| Short | stride 10 | stride 12 | stride 3 (1.7 Hz) | 364 frames |
| Long | stride 3 | – | stride 1 | 1,211 frames |
| Large | every frame of Oxford Spires, VBR, KITTI Odometry | | stride 1 | 18,846 frames |

### Data leakage audit

A benchmark rewards memorisation when its test scenes are in a model's training data. For every method we searched its paper's training-data list and, where released, its training configs and data loaders. We exclude a dataset from the ranking when several methods train on its test scenes, or on scenes not shown to be disjoint from them. Overlap only in domain is recorded but does not lead to exclusion.

| Dataset | Finding | Decision |
| --- | --- | --- |
| ScanNet++ | Most methods train on it without a split shown to be disjoint from our test scenes | Excluded from ranking |
| Spring | Six methods train on the split we evaluate | Excluded from ranking |
| TexturePoorSfM | Its 1,020 bags re-sample 17 object captures, and bags of one object share identical frames and poses, so a split by bag leaks | Re-split by object: 12 training objects, 5 held-out objects supply all 30 test bags |
| Others | No evidence of overlap (which does not prove there is none) | Kept |
| SpatialArena | Never released before | Kept |

### The SpatialArena dataset

Public benchmarks rarely provide metric ground truth for large, uncontrolled scenes captured by handheld devices, so we captured our own. A handheld scanner records LiDAR point clouds and **three synchronised cameras**. The front camera faces the walking direction, and the two side cameras look up and sideways.

- **30 scenes**, 13 indoor and 17 outdoor: museum halls, station concourses, a library, an office floor, a stairwell, streets, alleys, gardens, markets, plazas and monuments.
- Walks from **18 m to over 1 km**, and LiDAR depth from below 1 m to **over 100 m**.
- **32,655 unique images** (34,994 across tasks), feeding **all five tasks**.

![SpatialArena capture](/blog/spatialarena-geometric-foundation-models/assets/fig3_spatialarena.jpg "Overview of the SpatialArena dataset. Top left: RGB images with sparse LiDAR depth and dense depth rendered from the 3DGS reconstruction, for forward- and upward-looking cameras indoors and outdoors; masked regions such as the sky stay invalid. Right and bottom left: LiDAR maps with camera trajectories. Bottom right: a reconstructed 3DGS scene (RGB, depth, normal) with its trajectory.")

**Ground-truth pipeline.**

1. **Poses.** LiDAR SLAM, then **five rounds of global bundle adjustment** with track completion, track merging and outlier filtering. All cameras of a frame share one rig pose with fixed rig-to-camera transforms. The final Sim(3) fit to the scanner poses corrects the scale by 0.99–1.16 and leaves a median camera difference of **2.5 cm**.
2. **Sparse metric depth.** The LiDAR map is projected into every camera with a z-buffer (nearest point per pixel, no depth cutoff).
3. **Masks.** SAM 3.1 is prompted separately with *person*, *vehicle*, *license plate* and *sky*, and each mask is dilated by 8 px. Masked pixels are invalid.
4. **Dense depth.** Per-scene 3D Gaussian Splatting, initialised from the refined sparse points and trained for 30k iterations. Losses: LiDAR depth (log-ℓ1, weight 0.05), depth–normal consistency (0.05) and multi-view geometric consistency (1). The rendered depth serves as a dense pseudo-label, and the projected LiDAR stays the sparse metric reference.
5. **Validation.** Over all MonoDepth and VideoDepth frames, **98.3% / 98.2%** of LiDAR pixels agree with the rendered depth within ±25% (AbsRel **0.036 / 0.030**). LiDAR has no returns exactly where rendering fails most (near-camera floaters, reflections, weak texture). So MonoDepth keeps only images whose render PSNR exceeds the scene median, sampling 10% of each scene spread over time.
6. **Manual review.** Every MonoDepth and VideoDepth frame was checked by eye next to its LiDAR and dense depth, and every MVRecon, SfM and SLAM scene in a 3D viewer. This removed **203 MonoDepth images** and left **26 VideoDepth frames** unscored.

**Selection per task.** Scenes are rated **static** (< 1% of pixels are people or vehicles), **light** (1–3%) or **crowded**. Depth tasks use the 19 static or light scenes, and SfM and RGB-only SLAM also admit crowded ones.

| Task | SpatialArena data |
| --- | --- |
| MonoDepth | 1,688 images from all three cameras of 19 scenes |
| VideoDepth | 15 non-overlapping single-camera clips of 132–1,021 frames from seven walks |
| MVRecon | 6 compact scenes (extent ≤ 36 m), 300 of 363–1,806 images each, against the LiDAR map cropped to points some view sees |
| SfM | 7 scenes, all three cameras (321–1,947 images, up to 300 used) |
| SLAM | 8 walks of 794–4,145 frames, one camera at 5 Hz |

<table>
<tr><th>Image</th><th>LiDAR depth (sparse)</th><th>Dense depth (GT)</th></tr>
<tr><td><img src="/blog/spatialarena-geometric-foundation-models/assets/NationalScotlandMuseum5_rgb.jpg" alt="Museum, image"></td><td><img src="/blog/spatialarena-geometric-foundation-models/assets/NationalScotlandMuseum5_lidar.jpg" alt="Museum, LiDAR depth"></td><td><img src="/blog/spatialarena-geometric-foundation-models/assets/NationalScotlandMuseum5_dense.jpg" alt="Museum, dense depth"></td></tr>
<tr><td><img src="/blog/spatialarena-geometric-foundation-models/assets/KingsCrossIsleOfFlowers_rgb.jpg" alt="Flower market, image"></td><td><img src="/blog/spatialarena-geometric-foundation-models/assets/KingsCrossIsleOfFlowers_lidar.jpg" alt="Flower market, LiDAR depth"></td><td><img src="/blog/spatialarena-geometric-foundation-models/assets/KingsCrossIsleOfFlowers_dense.jpg" alt="Flower market, dense depth"></td></tr>
<tr><td><img src="/blog/spatialarena-geometric-foundation-models/assets/ChrispAlley1_rgb.jpg" alt="Alley, image"></td><td><img src="/blog/spatialarena-geometric-foundation-models/assets/ChrispAlley1_lidar.jpg" alt="Alley, LiDAR depth"></td><td><img src="/blog/spatialarena-geometric-foundation-models/assets/ChrispAlley1_dense.jpg" alt="Alley, dense depth"></td></tr>
</table>

*Three of our scenes (a museum, a flower market and an alley). The dense depth fills the gaps between LiDAR returns; people, vehicles and sky are masked (black). Turbo colormap, nearer is warmer.*

## Part 2: Robust alignment

Most methods predict geometry only up to an unknown scale, and depth also up to an unknown shift. So every metric is computed after alignment: one depth alignment for both depth tasks, and one trajectory alignment for all pose-based metrics.

### Depth alignment

Models predict in different spaces: affine-invariant disparity (MiDaS-style), affine-invariant depth (Marigold) or depth up to scale (VGGT, DA3). Existing protocols align them by least squares in depth (Marigold) or by ℓ1 with a fixed number of gradient steps (CUT3R, π³), sometimes only on pixels where the prediction is valid. We align every model with the same robust, deterministic estimator:

$$
(a^\ast, b^\ast) = \arg\min_{a,b} \sum_{i=1}^{N} \sum_{p\in\Omega_i} \rho_\delta\!\left( \frac{a\,\hat{x}_i(p) + b - x_i(p)}{m} \right)
$$

- **Ground-truth-only pixel domain.** $\Omega_i$ holds pixels whose GT depth is finite, inside the valid range and inside the mask. The prediction plays no role. A non-finite prediction on $\Omega_i$ fails the case instead of silently shrinking the set, so every method is fitted and scored on the same pixels.
- **Native space.** $\hat x=\hat D,\ x=D$ for depth outputs; $\hat x=\hat q,\ x=1/D$ for disparity outputs. A relative-depth model is affine-invariant only in the space it was trained in. The space is declared once per model in the registry, not tuned per dataset.
- **Huber loss**, $\delta = 0.05$, with $m$ the median of $x$ over all $\Omega_i$, so $\delta$ is a relative tolerance independent of units and depth range. $N=1$ in MonoDepth; in VideoDepth the sum runs over the whole clip.
- **Solver.** IRLS from the least-squares solution, with weights $w=\min(1,\delta/|r|)$ and closed-form weighted fits. It stops when $a,b$ change by less than $10^{-7}$ relative, or after 100 iterations. Unlike fixed-step ℓ1, the result depends neither on a learning rate nor on the prediction's scale. A constant prediction (e.g. a VLM that answers one depth everywhere) has no defined scale, so it is scored with the best single value ($a=0$).
- **Back to depth.** $\tilde D=a^\ast\hat D+b^\ast$, or $\tilde D=1/\max(a^\ast\hat q+b^\ast,\epsilon)$ for disparity, clipped to the valid range. Following MoGe, $\epsilon=1/\max_{\Omega}D$ in MonoDepth, and $10^{-3}$ in VideoDepth.

**Six alignments on the same predictions** (15 MonoDepth subsets, 5,205 images; AbsRel ×100, δ<1.25 in %; ★ = our default):

| Space | Estimator | VGGT-Ω | DA3-G | Lotus-D (disparity) | Marigold v1.1 (depth) |
| --- | --- | ---: | ---: | ---: | ---: |
| Depth | ℓ1 + Adam | 7.15 / 94.0 | 8.69 / 91.1 | 81.58 / 56.9 | 31.61 / 55.0 |
| Depth | Least squares | 10.40 / 90.2 | 12.49 / 87.8 | 45.67 / 51.8 | 19.28 / 78.4 |
| Depth | Huber IRLS | ★ 6.56 / 94.9 | ★ 8.04 / 92.6 | 26.44 / 64.4 | ★ **12.67 / 86.8** |
| Inv. depth | ℓ1 + Adam | 6.45 / 94.8 | 7.79 / 92.0 | 19.29 / 75.7 | 34.10 / 62.2 |
| Inv. depth | Least squares | 6.81 / 93.5 | 8.21 / 91.3 | 10.32 / 88.8 | 27.62 / 56.5 |
| Inv. depth | Huber IRLS | **6.42** / 94.8 | **7.51 / 92.6** | ★ **9.55 / 90.0** | 25.82 / 66.5 |

Three observations:

1. **Huber IRLS is the best estimator in all eight (model, space) combinations.** Least squares is pulled by outlier pixels. Fixed-step ℓ1 is unreliable when the prediction is far from the GT scale (AbsRel 0.82 for Lotus-D in depth space).
2. **For multi-view models, the space hardly matters** once the estimator is robust (AbsRel within 0.006).
3. **For relative-depth models, the space decides the result.** Lotus-D nearly triples in depth space, and Marigold v1.1 behaves the opposite way, with AbsRel twice as high in inverse depth.

### Trajectory alignment

SfM, SLAM and MVRecon need a similarity $S=(s,R,\mathbf t)$ that maps a predicted camera centre $\hat{\mathbf c}$ to $sR\hat{\mathbf c}+\mathbf t$. The closed-form Umeyama fit on camera centres (as in `evo`) has two weaknesses:

1. It is **least squares over all frames**, so one tracking-loss jump or a few wrong frames drag the whole alignment. This *hides* error: the reported ATE falls below the true one.
2. Rotation about a **straight path** cannot be observed from camera centres. The fit is ill-conditioned on near-collinear trajectories and singular on exactly straight ones, and driving and walking recordings are often nearly straight.

Every prediction contains full poses, so, following GTSAM's trajectory aligner, we also use orientations:

$$
E(S) = \sum_i w_i \left( \frac{\lVert \mathbf{r}^R_i \rVert^2}{\sigma_R^2} + \frac{\lVert \mathbf{r}^t_i \rVert^2}{\sigma_t^2} \right),\quad \mathbf{r}^R_i = \mathrm{Log}\big(R\,\hat R_i^\top R_i\big),\quad \mathbf{r}^t_i = sR\,\hat{\mathbf{c}}_i + \mathbf{t} - \mathbf{c}_i
$$

It is minimised with Levenberg–Marquardt in three stages:

1. **LMedS RANSAC** over two-frame minimal samples (25 iterations, fixed seed), keeping the hypothesis with the smallest median squared centre residual. It then refits on the frames within $2.5\hat\sigma$, which escapes jumps and gross outliers.
2. **Cauchy IRLS on all frames.** No subset of frames is exactly right under smooth drift, so a minimal-sample fit still depends on which sample wins. We refit on all frames, with robust scales $\sigma_R,\sigma_t$ set to 1.4826·MAD and Cauchy weights $w_i=1/(1+(e_i/c)^2)$, $c=2.3849$, for up to 20 iterations. Gross errors keep near-zero weight, the result no longer depends on the seed, and on clean data it is as precise as least squares.
3. **Scale-collapse guard.** If the fitted scale falls below 1% of a centre-only fit's scale (this happens only for trajectories that fail outright), we use the centre-only fit and flag the case.

**Validation.** On real predictions the true alignment is unknown, so we simulate corruptions with a known answer: 3,450 trials on four trajectory shapes plus a near-collinear family. We then repeat them on the real TUM RGB-D and 7-Scenes ground truth (54 sequences, 540 trials per row). Median ATE ratio on real trajectories (reported ÷ true; 1 is exact, < 1 hides error, > 1 inflates it):

| Corruption | evo (Umeyama) | R-DAGSfM | R-GTSAM | **Ours** (R-GTSAM + refit) |
| --- | ---: | ---: | ---: | ---: |
| Outliers 45% | 0.38 | 1.00 | 1.00 | **1.00** |
| Tracking jump 45% | 0.51 | 1.00 | 1.00 | **1.00** |
| Tracking jump 5% | 0.90 | 1.00 | 1.00 | **1.00** |
| Position noise 5% | 0.97 | 0.98 | 0.98 | **0.98** |
| Rotation noise 30° | 0.99 | 2.89 | 2.17 | **0.99** |
| Drift 10% | 0.43 | 0.52 | 0.50 | 0.45 |
| Scale drift 60% | 0.32 | 0.37 | 0.36 | 0.33 |
| Seed CV, rot. noise 30° | – | 0.12 | 0.12 | **1.5×10⁻⁹** |

On near-collinear paths (100 m long, lateral deviation $\epsilon$), evo **crashes** on exactly straight paths (rank-deficient centre covariance). It returns rotations off by 57° ($\epsilon=10^{-4}$, 1% noise) to 131° ($10^{-4}$, 30% jump), while ours stays at 0–0.09°.

The conclusions:

- **evo is not robust.** It understates the error under jumps and outliers, and fails on straight paths.
- **R-DAGSfM**, the estimator of an earlier version of the benchmark, is robust but noisy. Orientation noise inflates its ATE 2.6–2.9×, and under drift its answer varies by 10–35% across RANSAC seeds.
- **The robust refit** removes the seed dependence: the largest seed CV over all 10,800 real trials is 0.004, against 0.37 for R-DAGSfM.
- **RANSAC is still needed** before the refit: started from the plain all-frame fit, it stays in the wrong basin under 45% jumps.
- **Under smooth drift**, no Sim(3) can recover the true alignment. Ours absorbs slightly more than evo, which keeps our ATE close to evo-based published numbers on well-behaved runs.

## Part 3: Evaluating 52 models

| Family (#) | Enters | Models |
| --- | --- | --- |
| Feed-forward 3D/4D (20) | depth, MVRecon, SfM, most also SLAM | DUSt3R, MASt3R, Pow3R, CUT3R, Fast3R, VGGT, FastVGGT, VGGT-Ω, RobustVGGT, OmniVGGT\*, π³-X\*, DA3-L, DA3-G, DA3-NGL\*, AMB3R, MapAnything\*, Déjà View, Co-Me, IGGT, IGGT4D |
| Monocular depth (10) | MonoDepth | Marigold v1.0, v1.1, V2, Lotus-D, MoGe, MoGe-2, MoGe-3, Depth Pro, UniDepthV2, InfiniDepth |
| Video generative (6) | depth and/or poses | DVD, DepthCrafter, ChronoDepth, GenCeption (depth), GenCeption (pose), GeoNeXt |
| Long-sequence and SLAM (9) | SLAM | VGGT-Long, Pi-Long, VGGT-SLAM, LoGeR, ZipMap, LingBot-Map, R3, Scal3R, ABot-Recon |
| Vision–language (7) | MonoDepth, VideoDepth | Qwen3-VL, SenseNova-Vision, DepthVLM, DepthLM, Claude Opus 5.5§, GPT-6 Astra§, Gemini 4 Argon§ |

\* also accepts geometric priors. § commercial, queried through APIs on MonoDepth only.

**How we query commercial VLMs.** They return depth only as text, and every request re-sends the whole image, so asking per pixel would be prohibitively expensive. Instead, one request per image goes through OpenRouter with two copies of the image (long side 1,024 px): the clean photo, and a copy with a **16×16 grid of numbered red dots**. The model is asked for the metric depth along the optical axis under each dot, or "sky", as one JSON object. Settings: temperature 0, low reasoning effort, at most 8,192 output tokens, and only providers that do not store or train on prompts. Incomplete answers get up to two follow-ups for exactly the missing dots. Answers are clamped to the scene's depth range, gaps are filled from neighbours in log depth, and the grid is upsampled bilinearly and scored with the same per-image alignment. A 14-image pilot chose this protocol: adding the clean photo and the "sky" answer lowered AbsRel by about 9% over a single marked 8×8 image. Because of the 16×16 grid, their scores bound only their **coarse** accuracy.

### Score

Each (task, dataset, metric) cell min–max normalises the models that report it to [0, 100]. A task score is the mean over its cells, and the overall Score is the mean over the five tasks, with an unsupported task counted as 0:

$$
\text{Score}=\frac15\sum_{t}\bar S_t,\qquad \bar S_t=\frac{1}{|C_t|}\sum_{c\in C_t}\tilde s_c
$$

AR is the average of the five task ranks (a missing task takes last rank plus one). Only `rgb` is ranked, † datasets are excluded, and SpatialArena is scored like a public dataset. The paper's appendix gives the public-only leaderboard.

### Leaderboard

| # | Method | Score | AR | Mono | Video | MVR | SfM | SLAM |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | **VGGT-Ω** | **87.4** | **2.6** | **96.7** | **96.5** | 83.8 | **94.2** | 65.8 |
| 2 | π³-X | 84.3 | 5.0 | 91.4 | 91.9 | 87.7 | 87.9 | 62.7 |
| 3 | Déjà View | 81.7 | 6.2 | 81.6 | 86.7 | 81.9 | 93.3 | 64.8 |
| 4 | IGGT4D | 79.0 | 8.0 | 81.8 | 84.1 | 82.4 | 88.4 | 58.3 |
| 5 | DA3-G | 77.2 | 7.2 | 86.2 | 85.6 | **89.8** | 90.6 | 33.6 |
| 6 | DA3-NGL | 76.8 | 7.0 | 85.0 | 86.3 | 88.1 | 90.9 | 33.8 |
| 7 | DA3-L | 76.2 | 10.4 | 78.3 | 82.2 | 82.9 | 84.8 | 52.8 |
| 8 | OmniVGGT | 67.6 | 13.6 | 80.1 | 75.3 | 74.4 | 80.1 | 28.1 |
| 9 | RobustVGGT | 66.5 | 12.8 | 79.2 | 74.6 | 61.0 | 88.4 | 29.1 |
| 10 | VGGT | 66.4 | 13.0 | 79.2 | 74.6 | 60.7 | 88.4 | 29.1 |
| 11 | FastVGGT | 64.9 | 15.2 | 61.8 | 74.6 | 70.5 | 88.3 | 29.1 |
| 12 | MapAnything | 62.8 | 16.4 | 70.5 | 59.5 | 61.5 | 72.9 | 49.5 |
| 13 | AMB3R | 62.4 | 14.2 | 91.3 | 72.0 | 70.9 | 49.6 | 28.2 |
| 14 | Co-Me | 60.9 | 17.4 | 58.8 | 50.7 | 64.4 | 80.7 | 50.1 |
| 15 | IGGT | 59.2 | 18.0 | 49.6 | 71.8 | 64.3 | 80.4 | 29.7 |

*Top 15 of 52. Because an unsupported task scores 0, the feed-forward 3D/4D models, which enter four or five tasks, take the first 20 places. The full table, every per-dataset score and an artifact viewer for every prediction are on the [leaderboard](https://mvp-ai-lab.github.io/SpatialArena/).*

**VGGT-Ω ranks first overall, and first in MonoDepth, VideoDepth and SfM.** The other task leaders differ. DA3-G leads MVRecon, and MoGe-3, the best depth specialist, ranks second in MonoDepth (92.0). In SLAM, VGGT-Ω leads the short and long ranges, while the large range, which only long-sequence systems enter, is led by Pi-Long. Pi-Long also has the highest SLAM task score (89.9), ahead of LingBot-Map (85.3) and VGGT-Long (78.9).

![Per-dataset scores](/blog/spatialarena-geometric-foundation-models/assets/fig1c_per_dataset.jpg "Score of eight leading models on each dataset (†: excluded from the ranking). No model leads on every dataset.")

### Headline results per task

**MonoDepth** (`rgb`, averaged over all datasets including SpatialArena; AbsRel and δ in %, normals in degrees):

| Method | Family | Score | AbsRel ↓ | δ<1.03 ↑ | δ<1.25 ↑ | Normal ↓ |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| VGGT-Ω | 3D/4D | **96.7** | **10.76** | **49.85** | **89.79** | 26.49 |
| MoGe-3 | mono | 92.0 | 11.57 | 46.21 | 87.34 | **24.39** |
| π³-X | 3D/4D | 91.4 | 11.38 | 45.02 | 87.45 | 26.16 |
| AMB3R | 3D/4D | 91.3 | 11.93 | 44.32 | 87.43 | 25.68 |
| UniDepthV2 | mono | 91.0 | 12.73 | 45.97 | 88.26 | 28.07 |
| MoGe | mono | 90.7 | 12.31 | 45.19 | 86.66 | 24.43 |
| MoGe-2 | mono | 90.4 | 12.01 | 45.30 | 86.93 | 25.69 |
| DA3-G | 3D/4D | 86.2 | 14.88 | 44.63 | 84.56 | 26.67 |
| Marigold V2 | mono | 82.8 | 12.93 | 39.02 | 86.78 | 38.41 |
| Gemini 4 Argon | VLM | 56.6 | 22.95 | 20.16 | 73.65 | 40.21 |
| Claude Opus 5.5 | VLM | 44.4 | 26.66 | 16.10 | 66.48 | 41.60 |
| GPT-6 Astra | VLM | 41.3 | 28.97 | 17.39 | 65.92 | 41.88 |
| SenseNova-Vision | VLM | 37.0 | 27.76 | 18.41 | 63.86 | 43.76 |
| DepthLM | VLM | 25.6 | 32.59 | 15.65 | 62.78 | 50.87 |

**VideoDepth.** 3D/4D models take the first seven places: VGGT-Ω (AbsRel **6.49%**, δ<1.03 55.3%), π³-X (7.98%), Déjà View (9.73%), DA3-NGL (10.36%), DA3-G (10.30%), IGGT4D (11.98%) and DA3-L (12.12%). The best video generative model, GenCeption-Depth, is 8th (14.04%), DVD 13th (15.39%), DepthCrafter 16th (20.58%) and ChronoDepth 19th (23.18%). The best VLM is SenseNova-Vision (27.10%).

**MVRecon** (Acc/Comp/Overall in m, F-score at 25 cm):

| Method | Score | Acc ↓ | Comp ↓ | Overall ↓ | F-score ↑ |
| --- | ---: | ---: | ---: | ---: | ---: |
| DA3-G | **89.8** | 0.728 | 0.801 | 0.765 | 0.630 |
| DA3-NGL | 88.1 | 0.932 | 0.710 | 0.821 | 0.642 |
| π³-X | 87.7 | 0.822 | 0.787 | 0.804 | 0.621 |
| VGGT-Ω | 83.8 | 1.208 | 1.212 | 1.210 | 0.614 |
| DA3-L | 82.9 | 0.830 | 0.788 | 0.809 | 0.561 |
| IGGT4D | 82.4 | 1.145 | 1.013 | 1.079 | 0.606 |
| Déjà View | 81.9 | 0.641 | 0.725 | 0.683 | 0.635 |
| MapAnything | 61.5 | 9.918 | 1.397 | 5.657 | 0.292 |

**SfM** (ATE in m after Sim(3)):

| Method | Score | ATE ↓ | RRA@30 ↑ | RTA@30 ↑ | mAA@30 ↑ | AUC@30 ↑ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| VGGT-Ω | **94.2** | 0.854 | **0.995** | **0.983** | **0.885** | **0.873** |
| Déjà View | 93.3 | 1.071 | 0.994 | 0.979 | 0.874 | 0.861 |
| DA3-NGL | 90.9 | **0.807** | 0.976 | 0.962 | 0.848 | 0.837 |
| DA3-G | 90.6 | 0.810 | 0.971 | 0.958 | 0.844 | 0.832 |
| VGGT | 88.4 | 1.101 | 0.986 | 0.955 | 0.828 | 0.815 |
| π³-X | 87.9 | 1.276 | 0.992 | 0.964 | 0.828 | 0.816 |

**SLAM** (`rgb`; ATE in m / drift in %; score per range = mean over sequences of normalised ATE and drift, failed sequences score 0):

| Short range | Score | 7-Scenes | Oxford Spires | SpatialArena | TUM Dynamics |
| --- | ---: | --- | --- | --- | --- |
| VGGT-Ω | **92.7** | **0.040 / 11.9** | 13.10 / 129.7 | 1.76 / 66.2 | **0.010 / 13.5** |
| Déjà View | 92.0 | 0.056 / 12.9 | 8.18 / 49.8 | 1.69 / 43.6 | 0.013 / 17.3 |
| Pi-Long | 88.8 | 0.067 / 14.1 | **6.07** / 15.1 | **1.20** / 13.8 | 0.035 / 28.8 |
| π³-X | 88.1 | 0.060 / 13.9 | 13.31 / 71.5 | 1.45 / 42.1 | 0.019 / 20.9 |
| ABot-Recon | 70.8 | 0.133 / 19.8 | 6.62 / **13.3** | 4.33 / **13.4** | 0.105 / 34.9 |

| Long range | Score | 7-Scenes | SpatialArena | TUM Dynamics |
| --- | ---: | --- | --- | --- |
| VGGT-Ω | **97.9** | **0.040 / 11.7** | 6.68 / 168.0 | **0.011 / 12.3** |
| Déjà View | 95.6 | 0.055 / 12.5 | 7.79 / 95.7 | 0.013 / 16.4 |
| π³-X | 93.6 | 0.060 / 13.5 | 7.03 / 144.0 | 0.019 / 19.6 |
| LingBot-Map | 89.0 | 0.072 / 16.7 | **5.05** / 81.3 | 0.031 / 30.1 |
| Pi-Long | 85.3 | 0.078 / 15.1 | 5.50 / **17.9** | 0.070 / 35.0 |

| Large range | Score | KITTI Odometry | Oxford Spires | SpatialArena | VBR |
| --- | ---: | --- | --- | --- | --- |
| Pi-Long | **94.6** | 30.6 / 13.5 | **5.45 / 18.3** | **13.1 / 27.0** | 31.4 / 37.1 |
| ABot-Recon | 85.6 | 48.7 / **9.8** | 16.0 / 20.0 | 36.8 / 48.1 | **16.5 / 13.7** |
| LingBot-Map | 81.4 | 32.1 / 44.1 | 6.05 / 42.1 | 18.8 / 154.7 | 30.0 / 164.2 |
| VGGT-Long | 80.3 | **26.6** / 15.5 | 8.05 / 27.1 | 31.7 / 67.1 | 71.0 / 82.2 |
| LoGeR | 51.6 | 161.1 / 104.1 | 15.1 / 55.1 | 40.6 / 113.8 | 101.4 / 116.0 |
| ZipMap | 3.1 | 189.2 / 334.6 | OOM | OOM | OOM |

## What we found

### Finding 1: single-image depth is close to saturation, on public data

![MonoDepth score over time](/blog/spatialarena-geometric-foundation-models/assets/fig4_mono_curve.jpg "MonoDepth score vs. paper date. Lines: per-family least-squares fits; legend: slope and score.")

Do newer models perform better? On MonoDepth, the **depth specialists have nearly stalled**: their fitted trend rises by only **1.1 points per year**. The best of them improved its all-dataset AbsRel only from 12.3% (MoGe, 2024) to 11.6% (MoGe-3, 2026), and on the public datasets only from 5.5% to 4.9%.

Coarse accuracy is saturated there, but fine accuracy is not. The best δ<1.25 is 98.2–99.5% on the Marigold suite, HAMMER, iBims-1 and AerialMetric, and the best SfM AUC@30° is 0.89–0.98 on DTU, ETH3D, HiRoom, IMC and Tanks&Temples. Yet the best δ<1.03 is only 70.7–82.1%, and the median AUC@5° is 0.36–0.74. Fine thresholds also separate models better: on HAMMER and iBims-1, the median model is within 2.1 points of the best δ<1.25 but 14–23 points behind the best δ<1.03. The best depth model reaches δ<1.25 of 96% on public data, gaining under a point a year, but δ<1.03 of only 62%. With SpatialArena scored, the two fall to **87% and 46%** (MoGe-3). We see two limits on fine accuracy: models predict at a fraction of the input resolution, and their training objectives are dominated by coarse scene structure, which a δ<1.25-level prediction already captures.

### Finding 2: general models are absorbing specialised ones

- **MonoDepth.** 3D/4D models rise by **8.4 points per year**. Since mid-2025 the best of them has been more accurate than every depth specialist evaluated on all datasets (π³-X 11.4%, VGGT-Ω 10.8%). This advantage comes from SpatialArena, the only MonoDepth dataset on which the 3D/4D models are clearly more accurate than the specialists. On the public datasets alone, the two families rise by only 1.9–2.8 points per year and remain on par.
- **VideoDepth**, which needs depth consistent across frames: 3D/4D models improve by **28.4 points per year**. Their best AbsRel fell from 45% (DUSt3R) to 6.5% (VGGT-Ω) in two and a half years, and has been below the best video depth model (GenCeption-Depth, 14.0%) since mid-2025. Video depth models improve by 8.7 points per year.
- **MVRecon, SfM and SLAM** show the same rise for 3D/4D models (**+24.7** points per year on MVRecon, **+25.5** on SLAM).

**Progress comes mainly from multi-view consistency rather than from single-image accuracy.** The task scores agree. They are strongly correlated among VideoDepth and the multi-view tasks (Spearman ρ = 0.88 VideoDepth–MVRecon, 0.77 VideoDepth–SLAM, 0.74 MVRecon–SLAM), but only weakly between MonoDepth and the pose-dependent tasks (0.52 with SfM, 0.47 with SLAM). DA3-G, for instance, leads MVRecon but ranks 8th in MonoDepth. A single image can only be resolved through learned priors about scene layout, whereas consistent depth and poses across views require correspondence, which the multi-view models learn and the monocular ones do not.

### Finding 3: VLMs improve fastest, but remain far behind

VLMs improve fastest on MonoDepth (**31.5 points per year**) from a low base, but more slowly than the 3D/4D models on VideoDepth (14.3), and they still trail both other families on both tasks. For VLMs, accuracy is the main bottleneck:

- Their best MonoDepth AbsRel fell from **33% to 23% within one year** (DepthLM, 2025 → Gemini 4 Argon, 2026), a factor of 1.4. If this rate holds, VLMs would reach the best depth specialist (11.6%) only in the **second half of 2028**.
- On VideoDepth their error barely fell, from 30% to 27% in ten months (DepthLM → SenseNova-Vision), against 6.5% for VGGT-Ω, so **parity is not in sight** at this rate.
- Their MonoDepth δ<1.03 is at most **20%**. On SpatialArena their AbsRel is 28.2% (Gemini 4 Argon) to 45.4% (Qwen3-VL), with δ<1.03 at most 13.9%.

They do recover the coarse metric layout: Gemini 4 Argon is close to the median model on AerialMetric (6.0% vs 4.9%). But in a library corridor, Claude Opus 5.5 and GPT-6 Astra return nearly planar depth (AbsRel 0.399 and 0.392). **Metric precision and consistency across frames are what VLMs most need to become geometric foundation models.**

![MonoDepth predictions on AerialMetric](/blog/spatialarena-geometric-foundation-models/assets/fig5_mono_preds.jpg "MonoDepth predictions on AerialMetric, aligned and coloured on the ground-truth scale (black: masked); tags give each frame's AbsRel. MoGe-3, 2nd in MonoDepth, has the lowest AbsRel (2.1%, against 3.5% for VGGT-Ω, 1st).")

### Along three axes: generalisability, robustness, accuracy

**Generalisability.** No model generalises across all data. The dataset leaders differ even among the top-ranked models, and on the seven ranked MVRecon datasets, **six different models** have the best F-score. All models degrade sharply on SpatialArena. The best MonoDepth AbsRel there is **14.2%**, against 2.4–8.0% on the public datasets and well above the 3.6% agreement of our GT with the LiDAR. The best MVRecon F-score of a model that reconstructs all six scenes is **0.20** (IGGT), against 0.29–0.95 on public data. **Large, uncontrolled scenes, rather than more of the existing test sets, are where generalisation still has to be won.**

**Robustness.** No feed-forward model runs the large SLAM range on its own, and the long-sequence systems often fail. ZipMap runs out of GPU memory on every Oxford Spires and VBR sequence, and Scal3R on six of the seven VBR sequences. The range is led by Pi-Long, which chunks the input of a feed-forward model. **Bounded-memory inference and failure detection, more than further gains on short clips, are what long-sequence models need next.**

**Accuracy.** Coarse accuracy is saturated on public data, fine accuracy is not (Finding 1), and for VLMs accuracy is the main bottleneck (Finding 3).

**The per-frame errors do not always follow the leaderboard.**
- On the Spring and SpatialArena frames, VGGT-Ω is best (8.3% and 13.2%), and most models smooth away thin structures such as the trees in Spring. On the SpatialArena frame, VGGT, 15th in MonoDepth, has the highest error (35.6%).
- In MVRecon, DA3-NGL (2nd) has the highest F-score on both scenes below (0.848 and 0.910), FastVGGT is far more accurate than VGGT on the courtyard (0.791 vs 0.173), and VGGT-Ω (4th) places a fragment of the Barn above the scene, raising its Acc to 2.89 m.
- On the large SLAM range, LingBot-Map stays closest to the GT on the sequences shown (ATE 6.9 m on Oxford Spires vs 13.3 m for Pi-Long), though Pi-Long has the lower ATE on every dataset but VBR.

![MVRecon qualitative results](/blog/spatialarena-geometric-foundation-models/assets/fig6_mvrecon.jpg "MVRecon reconstructions on ETH3D (courtyard) and Tanks&Temples (Barn), aligned to the ground truth as in evaluation. GT cameras black, predicted purple; tags give F-score (τ = 25 cm), Acc and Comp (m).")

## Why models fail on large, uncontrolled scenes

The central finding of our analysis is that **models which are accurate on public benchmarks fail in systematic ways on large, uncontrolled scenes**. We analysed the stored predictions per image, per pixel and per image pair, without re-running any model.

### What makes SpatialArena different

1. **Unusual viewpoints.** The front camera looks along the walking direction, pitched down by a median of 25°. The two side cameras look up and sideways and are **rolled by a median of 50°** (10th–90th percentile 26–65°), so the horizon runs diagonally and facades, ceilings and sky fill large parts of the view. Public datasets consist almost entirely of upright images taken by a person, a robot or a car.
2. **A wide depth range within one image.** The median ratio between the 95th and 5th percentile of GT depth is **10×** (29× at the 90th percentile), against 2.1–4.4× on HAMMER, iBims-1, the Marigold suite and AerialMetric. A typical side view has a wall or floor within a metre and a facade tens of metres away.
3. **Fast camera motion.** On the short SLAM range the camera moves **0.55 m** between input frames, against 0.05–0.10 m on TUM RGB-D and 7-Scenes.
4. **Varied content**: dim museum halls with specular floors and glass cases, a tiled underground platform, graffiti and foliage, stairs and crowded markets, all with a 90° horizontal field of view.

| Task | Metric | Public best | Public median | SA best | SA median | SA / public | ρ | Leader (public → SA) |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: | --- |
| MonoDepth | AbsRel (%) ↓ | 4.03 | 6.80 | 14.18 | 22.96 | 3.28× (1.29–4.23) | 0.82 | MoGe-3 → VGGT-Ω |
| MonoDepth | δ<1.03 (%) ↑ | 67.6 | 51.7 | 35.9 | 25.3 | 0.45× | 0.89 | VGGT-Ω → VGGT-Ω |
| VideoDepth | AbsRel (%) ↓ | 5.29 | 12.65 | 10.96 | 21.69 | 1.84× | 0.73 | VGGT-Ω → VGGT-Ω |
| MVRecon | F-score ↑ | 0.628 | 0.471 | 0.197 | 0.122 | 0.25× | 0.40 | DA3-G → IGGT |
| SfM | AUC@5° ↑ | 0.610 | 0.500 | 0.270 | 0.043 | 0.11× | 0.88 | DA3-NGL → Déjà View |
| SfM | AUC@30° ↑ | 0.901 | 0.832 | 0.743 | 0.404 | 0.48× | 0.87 | VGGT-Ω → Déjà View |
| SLAM, short | Drift (%) ↓ | 12.7 | 21.3 | 13.4 | 121.7 | 5.08× | 0.07 | VGGT-Ω → ABot-Recon |
| SLAM, large | Drift (%) ↓ | 14.5 | 83.4 | 27.0 | 80.1 | 1.24× | 0.64 | ABot-Recon → Pi-Long |

### MonoDepth: a gravity prior and a compressed far range

Ten models were analysed (VGGT-Ω, π³-X, AMB3R, MoGe-3, UniDepthV2, Depth Pro, DA3-G, VGGT, DUSt3R, SenseNova-Vision). The clearest evidence is **camera roll**. Within the same scenes, the models are about twice as accurate on the upright front camera as on the rolled side cameras. The side-to-front AbsRel ratio has a median of 2.14 for VGGT-Ω, 2.16 for MoGe-3 and 2.28 for UniDepthV2, and it exceeds one in 18 or 19 of the 19 scenes. Error grows steadily with roll: for MoGe-3, from 9.8% below 15° to 22.1% at 45–60° and 23.5% at 60–90°. On the upright front camera VGGT-Ω reaches 8.4%, within 1.8× of its public error, but 16.2–18.0% on the side cameras. VGGT-Ω degrades least at large roll (16.8% at 60–90°, against 23.5–31.6% for MoGe-3, UniDepthV2 and DA3-G), which suggests that more diverse camera orientations in training reduce this dependence.

> 💡 **Key finding.** Current models rely on a gravity-aligned prior, with the ground at the bottom and the sky at the top of the image, that they acquire from upright training images. They have not learned to predict depth independently of in-plane rotation.

The **wide depth range** is the second cause. Binning the pixels of all 1,688 images by GT depth shows the error is lowest at 1–5 m (11–19% for the six best models). It rises both below 1 m (25–35%) and beyond 20 m (20–26%; 31–38% for Depth Pro and VGGT). Beyond 20 m, **all ten models underestimate depth**, by a mean log error of −0.18 (UniDepthV2) to −0.62 (DUSt3R) and −1.03 (SenseNova-Vision). They compress distant structure towards the camera, and since our alignment fits one scale and shift per image, it cannot undo such a non-linear compression. This is consistent with training sets whose dense depth is either indoor (a few metres) or capped at the range of a driving LiDAR, so near and far structure rarely appear in one training image.

> 💡 **Key finding.** Depth models are calibrated to the narrow depth range of their training images: they are accurate at 1–5 m but compress distant structure towards the camera, an error that no per-image scale and shift can remove.

### VideoDepth: temporal context does not fix either failure

A video gives temporal context and, to multi-view models, parallax, which could in principle resolve both failures. On the 15 SpatialArena clips, it does not. The depth profile reproduces MonoDepth: VGGT-Ω is at 8.5% at 2–5 m, 25.1% below 1 m and 17.0% beyond 20 m, and beyond 20 m all five analysed models underestimate depth (log error −0.14 for VGGT-Ω to −0.59 for ChronoDepth). ChronoDepth also overestimates below 1 m (+0.47). It flattens the whole depth range, hence its 88.6% close-range error and its miss of a corridor's far opening.

The camera dependence persists too: all 15 models that cover every clip are 1.1–2.7× (median 1.7×) less accurate on side-camera clips. The gap is smallest for DVD (1.1×) and SenseNova-Vision (1.3×), but only because they are inaccurate already on front clips (35.0% and 40.2%, against 8.3% for VGGT-Ω). Multi-view models suffer less compression than the video diffusion model (−0.14 to −0.45 vs −0.59), so parallax helps, but not enough.

> 💡 **Key finding.** Temporal context does not remove either failure. Video models inherit the gravity prior and the depth compression of single-image models; parallax from multi-view models reduces the compression but does not remove it, and diffusion-based video depth flattens the whole depth range.

### SfM: feed-forward poses need upright, overlapping views

Splitting the image pairs of the seven scenes by camera shows a consistent pattern. For every model, front–front pairs are the most accurate and pairs from the two different side cameras the least, by **1.6–7.4×** in AUC@5° (VGGT-Ω 0.250 vs 0.124; MapAnything 0.071 vs 0.010). Same-side-camera pairs lie in between. So roll lowers accuracy even when views overlap, and small overlap between differently oriented cameras lowers it further.

A third factor limits all pairs: models process the 1600×1296 images at a width of 504–518 px, so one 14-px patch spans about **2.5°** of the 90° field of view, half the 5° threshold. The coarse loop is recovered (median AUC@30° 0.404) but fine accuracy is not (median AUC@5° 0.043). And because the models regress poses directly from image tokens, without the geometric verification by which COLMAP rejects matches between similar-looking but distinct places, repeated structure produces **spurious jumps**. Around the St Giles' statue, whose sides look alike, DA3-NGL and VGGT jump across the loop.

> 💡 **Key finding.** Feed-forward pose estimation is reliable only for upright views that overlap strongly. Rolled views, small overlap between differently oriented cameras, a working resolution of about 2.5° per token, and the absence of geometric verification together explain the scattered cameras and spurious jumps on SpatialArena.

### SLAM: drift follows motion and path length, not frame count

**Short range.** The 14 feed-forward models that drift by at most 18.2% on 7-Scenes drift by **42–221%** on SpatialArena, with a similar number of input frames (325 median). The difference is camera motion. The short SpatialArena sequences cover 179 m, so the camera moves 0.55 m between input frames, against 0.10 m on 7-Scenes and 0.05 m on TUM. Over all short-range sequences of all datasets, every model's drift except Pi-Long's and ABot-Recon's grows with this motion (median ρ = 0.48). Below 0.1 m per frame median drift is 11–21%, and at 0.3 m or more it is 33–268%. Large motion reduces the overlap between consecutive frames and produces baselines outside the video clips these models are trained on. Only Pi-Long and ABot-Recon drift *less* on such sequences (10.4% and 11.0%). Roll plays no role here, since five of the eight SpatialArena SLAM sequences use the front camera.

**Long range.** On public data, the long range has only indoor 6–10 m paths, and it re-feeds the 7-Scenes recordings at a smaller stride, about three times the frames over the same path. **The extra frames change nothing**: for seven of nine feed-forward models, long-range drift is within 0.95–1.02× of short-range drift (VGGT-Ω 11.7% vs 12.2%). The two long SpatialArena walks cover 254 and 294 m in 1,001 and 1,148 frames. Although the camera moves *less* per frame than on the short SpatialArena range (0.25 vs 0.55 m), feed-forward drift doubles (median 1.98×) to 96–466% (VGGT-Ω 168%, π³-X 144%), against 7–123% on the public long range. Errors accumulate along the path once the walk extends beyond the model's local context. Among long-sequence systems, Pi-Long (17.9%), ABot-Recon (36.1%), LoGeR (43.6%) and VGGT-Long (53.0%) keep drift low, while ZipMap (352%) and R3 (246%) drift like feed-forward models.

**Large range.** The same split appears within systems. The drift of LoGeR and LingBot-Map grows with path length (ρ = 0.67 and 0.51), whereas Pi-Long's and ABot-Recon's does not (ρ = −0.04 and −0.42). Pi-Long drifts by 19.7% on SpatialArena and 16.9% on the public large range.

> 💡 **Key finding.** Drift grows with the camera motion between frames and, once the walk leaves the local context of the model, with the length of the walk; the number of frames alone does not matter. Feed-forward models track well only on short, slow, indoor paths. Only long-sequence systems that bound the error per chunk, most consistently Pi-Long, keep the drift low on long outdoor walks.

### MVRecon: both mechanisms combined

MVRecon aligns the cameras, recovers the scale from camera centres and fuses depth with it. Depth compressed at long range places distant surfaces too close, and pose errors among rolled side views misplace whole depth maps. Both move points beyond the 25 cm threshold, consistent with reconstructions whose shapes are recognisable but whose scale and placement are wrong. (We did not measure fused-point error per distance, so this rests on the depth and pose analyses.)

> 💡 **Key finding across tasks.** The failures on SpatialArena trace to three properties that the public benchmarks lack: rolled views, which break the gravity prior of depth and pose models; a wide depth range within one image, which every model compresses at long range; and large camera motion between frames over long walks, along which feed-forward models accumulate drift. None of these properties depends on the scale of a scene alone.

### Rankings change, and priors can hurt

**Public rankings transfer only partly.** Rank correlation between public and SpatialArena results is high for depth (ρ = 0.73–0.91) and SfM (0.87–0.88), low for MVRecon (0.40) and absent for short-range SLAM (0.07), and the leader changes in every task except VideoDepth.
- In MonoDepth, the three most accurate public models are specialists (MoGe-3, MoGe-2, MoGe); on SpatialArena they are 3D/4D models (VGGT-Ω, AMB3R, π³-X).
- IGGT ranks 13th of 16 on public MVRecon (F-score 0.348) but first on SpatialArena (0.197), while the public leader DA3-G falls to 8th (0.122).
- In SfM, DA3-G falls from 2nd to 9th in AUC@5°.
- VGGT-Ω has the lowest public short-range drift (12.7%) but drifts 66.2% on SpatialArena.

**A model selected on public benchmarks is not necessarily the best choice for large, uncontrolled scenes.**

**Additional inputs should not degrade a model, but they sometimes do.** Ground-truth cameras help weaker reconstructions: MapAnything's ETH3D F-score rises from 0.264 to 0.746. But DA3-NGL degrades severely when conditioned on cameras (mean F-score 0.667 → 0.222; 0.870 → 0.086 on HiRoom). Depth priors halve π³-X's DTU SfM AUC@5° (0.743 → 0.336) and raise its 7-Scenes MVRecon Acc from 0.24 m to 20.5 m. A prior that conflicts with the image evidence, in convention, scale or density, is evidently not reconciled with it but *followed*. This points to conditioning trained on clean, consistent priors.

### Robustness: failures the models do not report

- **Depth failure cases.** VGGT-Ω and VGGT differ by only 1.4 points on public data, but on one SpatialArena frame they score 13.2% vs 35.6%. On a close-up of a nearly planar museum surface every model fails to some degree (0.117–0.375), and VGGT-Ω and DA3-NGL, 1st and 3rd on public VideoDepth, are among the least accurate. Such a view has no horizon, ground plane or familiar object to anchor a layout prior.
- **Reconstruction and poses.** No MVRecon model exceeds F-score 0.35 on the failure scenes shown in the paper. In SfM all models recover the loop around the Dugald Stewart Monument, but their cameras scatter (best AUC@5° 0.230, Déjà View; MapAnything 0.005).
- **Input length and memory.** On public data, most failures stem from input length rather than prediction error. Global attention over all frames needs memory quadratic in tokens, and pairwise models process pairs quadratic in frames. DUSt3R and Pow3R exhaust memory on all but two short-range 7-Scenes sequences and on every other short- and long-range sequence. GenCeption (pose) accepts at most 81 frames, so it can be scored on only 2 of 18 short 7-Scenes and 3 of 9 TUM sequences.
- **Unreported failures.** VGGT-SLAM returns poses for only part of the input (completeness 0.02 on the large Oxford Spires range, 10% of frames on large SpatialArena), and a few distant points raise MapAnything's ETH3D Acc to 66.6 m. **None of these models estimates its own reliability**, so a downstream system cannot tell such outputs from valid ones.
- **Content.** Thin structures are smoothed away, foliage and railings raise every depth specialist's error on iBims-1 by 2.5–4.6×, and weak texture limits poses (best AUC@5° on TexturePoorSfM: 0.10).
- **Robustness of the measurement itself.** Results obtained with a non-robust alignment or on leaked test data are not directly comparable with ours.

| Failure mode | Example | What to do about it |
| --- | --- | --- |
| Out of memory | DUSt3R, Pow3R on all short/long SLAM but two; ZipMap on all large Oxford Spires and VBR; Scal3R on 6/7 VBR | Bounded-memory inference (streaming, chunking) |
| Input-length limit | GenCeption (pose): ≤ 81 frames | Declare limits; chunk longer inputs |
| Incomplete output | VGGT-SLAM completeness 0.28 → 0.02 | Report completeness next to ATE |
| Degenerate output | Qwen3-VL: constant depth on an AerialMetric scene | Self-assessed confidence; refuse rather than guess |
| Far outliers | MapAnything MVRecon Acc 10.4 m (66.6 m on ETH3D) | Outlier-sensitive metrics; confidence filtering |
| Large outdoor scenes | Median MonoDepth AbsRel ×3.3, MVRecon F-score ×0.25 | Train and test on large, uncontrolled scenes |
| Compressed far range | All analysed models underestimate beyond 20 m | Near and far structure in one training image |
| Drift over long paths | Short-range median drift 21.3% public vs 121.7% SA | Loop closure or global optimisation |
| Harmful priors | DA3-NGL with cameras: 0.667 → 0.222 | Train conditioning on noisy, sparse priors |
| Unusual viewpoints | Rolled cameras: AbsRel ×2.1–2.3 | Rotation-robust training; gravity conditioning |
| Thin structures / texture-poor objects | iBims-1 foliage ×2.5–4.6; TexturePoorSfM AUC@5° 0.10 | Higher output resolution; priors beyond appearance matching |
| Coarse VLM depth | Nearly flat depth (AbsRel 0.39–0.40) | Dense, metric output heads for VLMs |

### Accuracy: drift is not global consistency

Errors grow fast with trajectory length. The best short-range ATE is **1.0 cm** on TUM and **4.0 cm** on 7-Scenes, whereas the best large-range drift is 9.8–27% of the path length. Low drift does not imply global consistency, nor does a low ATE imply small local errors. ABot-Recon has the lowest drift on KITTI, VBR and the short SpatialArena range, but on the large range about three times Pi-Long's ATE on Oxford Spires and SpatialArena (16.0 and 36.8 m vs 5.5 and 13.1 m), although it has the lowest ATE on VBR (16.5 m). LingBot-Map shows the opposite pattern. **Locally accurate tracking and globally consistent maps are different capabilities, and only Pi-Long ranks among the three best systems in both drift and ATE on every large-range dataset.**

### Strengths and weaknesses by family

| Family | Strengths | Weaknesses | Use for |
| --- | --- | --- | --- |
| Monocular depth (MoGe-3, MoGe-2, UniDepthV2, Marigold V2, Depth Pro) | Lowest AbsRel on every ranked public MonoDepth dataset; MoGe-3 is 2nd in MonoDepth (1st without SpatialArena; 4.0% public) and best δ<1.03 on iBims-1 (82.1%) | Little progress once SpatialArena is scored (+1.1 pts/yr; +1.9 without); four of the five largest increases on SpatialArena (×4.1–4.2; MoGe-3 17.0%, 4th) where three 3D/4D models are more accurate (14.2–16.0%); error more than doubles under roll; smooths thin structures | Single images of indoor and object-scale scenes |
| Video depth (DVD, DepthCrafter, ChronoDepth) | Temporally consistent depth without cameras; DVD best video model on public data (11%) | Behind the best 3D/4D model on every VideoDepth dataset; collapses on SpatialArena (DVD 37.3%, ChronoDepth 41.6%, DepthCrafter 50.7% vs 11.0% for VGGT-Ω); misses distant regions | Short clips where cameras are not needed |
| Pairwise 3D (DUSt3R, MASt3R, Pow3R) | Enter all five tasks with a simple pairwise design on which most later models build | Memory grows with pairs; OOM on every SpatialArena SLAM sequence; SpatialArena MonoDepth 33.7–33.8% (8.1–8.7% public) | Few-view reconstruction |
| Multi-view 3D/4D (VGGT-Ω, π³-X, Déjà View, DA3, IGGT4D, VGGT) | First 20 overall; lead MonoDepth, VideoDepth, MVRecon, SfM; on SpatialArena lead MonoDepth (14.2%), VideoDepth (11.0%), SfM (Déjà View AUC@5° 0.270); fastest progress on multi-view tasks | Cannot run the large SLAM range; short SpatialArena drift 42–221%; MVRecon F-score ≤ 0.20 and median SfM AUC@5° 0.062 on SpatialArena; fragments and far outliers; inconsistent use of priors; DA3 transfers least (DA3-G SfM AUC@5° rank 2 → 9, MVRecon 1 → 8; DA3-NGL VideoDepth 3 → 12) | Depth, reconstruction and poses for up to a few hundred images |
| Long-sequence (Pi-Long, LingBot-Map, VGGT-Long, ABot-Recon, LoGeR) | Only models that run the large SLAM range; lead the short and large SpatialArena ranges (Pi-Long ATE 1.20 m and 13.1 m, drift 13.8% and 27.0%) | Memory failures; incomplete trajectories; large-range SpatialArena drift above 50% for all but Pi-Long (27.0%) and ABot-Recon (48.1%); low drift and low ATE do not coincide | Long recordings, city-scale paths |
| VLMs (Gemini 4 Argon, GPT-6 Astra, Claude Opus 5.5, SenseNova-Vision, DepthLM) | Fastest MonoDepth progress (31.5 pts/yr); near the median model on AerialMetric; commercial VLMs answer metric queries in text without a depth head | Least accurate family; SpatialArena AbsRel 28.2–45.4%, δ<1.03 ≤ 13.9%; nearly planar depth on a SpatialArena frame; VideoDepth 27–36% (46.2–55.1% on SpatialArena) | Coarse metric layout from language queries |

Five conclusions follow:

1. **Multi-view 3D/4D models are the strongest general-purpose geometric models today, but not yet reliable.** VGGT-Ω is also the least sensitive to roll. Their weaknesses are long inputs, fine pose accuracy (low working resolution, no geometric verification), and priors that they follow even when the priors conflict with the image.
2. **Monocular specialists remain the most accurate single-image models on upright views of controlled scenes, but depend on that setting.** Their error rises 2.7–4.2× on SpatialArena and more than doubles under roll, which indicates a learned gravity prior rather than an orientation-independent understanding of geometry.
3. **Dedicated video depth models have been overtaken.** On SpatialArena they have 3.4–4.6× the error of VGGT-Ω, and temporal smoothness without multi-view geometry does not resolve the depth of distant structure.
4. **Long recordings need dedicated long-sequence machinery, and its robustness is the bottleneck.** Chunking a strong feed-forward model with overlapping alignment, as Pi-Long does, is currently the most reliable design.
5. **VLMs recover the coarse metric layout but are not yet geometric models.**

Overall, **no family combines breadth, fine accuracy and robustness to viewpoint, depth range and input length.** The public benchmarks share the upright viewpoints, narrow depth ranges and short inputs of the training data, and therefore do not expose these weaknesses. SpatialArena does.

### Implications for future work

1. **Remove the dependence on upright views.** Error more than doubles under roll. Train with in-plane rotation and with views that look up or down, or condition on gravity where a device provides it, and include such views in evaluation.
2. **Cover near and far structure in one image.** Use training data where both appear together, and losses that weight relative error uniformly over depth, to fix the failure that a single scale and shift cannot correct.
3. **Verify geometry and raise working resolution.** Spurious jumps on repeated structure and the gap between AUC@30° and AUC@5° call for geometric consistency checks inside or after the network, and for pose estimation at higher resolution.
4. **Handle large motion, bound memory and correct drift.** Add training sequences with large camera motion between frames, run within bounded memory (streaming, chunking, compressed state), and correct accumulated scale drift through loop closure or global optimisation.
5. **Detect failures and handle priors.** Per-frame and per-point confidence is needed to expose incomplete trajectories, constant predictions and far outliers. Train prior conditioning on noisy, sparse and inconsistently scaled inputs, so that a model given cameras or depth is never less accurate than without them.
6. **Evaluate fine accuracy on uncontrolled data.** δ<1.25 and AUC@30° are saturated on most public datasets, whereas δ<1.03 and AUC@5° on SpatialArena still separate models, under a common robust alignment on audited test data.

## Evaluate your own model

SpatialArena is **artifact-only**. A method reads the canonical benchmark images and writes standard prediction artifacts (depth maps, COLMAP cameras, point clouds). The evaluators read only those artifacts and the ground truth, and never import a model. To add your model, wrap it as one command:

```python
from spatialarena import BenchmarkEvaluator

bench = BenchmarkEvaluator(
    benchmark_root="/data/spatialarena/benchmarks",
    experiment_name="my_model",
    job_system="native",  # or "slurm"
)
bench.select_datasets([
    {"task": "MonoDepth", "dataset": "spatialarena"},
    {"task": "SLAM", "dataset": "spatialarena"},
])
# The model is one command that writes depths/ and sparse/0 (COLMAP).
bench.select_models([{
    "name": "MyModel",
    "track": "rgb",
    "command": "python infer.py --data {data_path} --output {output_path}",
}])
plan = bench.plan()
result = bench.evaluate()  # inference, alignment and scoring
bench.export_report("./report")
```

The same pipeline runs locally or on SLURM, every dataset is on Hugging Face with one archive per scene, and the report plugs straight into the dashboard. The leaderboard also has a submission form.

## Limitations

- We measure the effect of camera roll by **comparing images, not by rotating them**, so content that differs between front and side views (more sky and facades in the side views) contributes to the gap. The same-scene comparison and the monotonic trend with roll make roll the most likely main factor, but not the only one.
- The trends rest on **one to three years of releases** per family and are indicative rather than forecasts.
- Several comparisons involve **few models**: four accept auxiliary inputs, and eight run the large SLAM range. Some models cover SpatialArena only partially.
- The **commercial VLMs** are evaluated only on MonoDepth and through a 16×16 query grid.
- We will keep the leaderboard **open** to new models and datasets.

## Citation

```bibtex
@article{chen2026spatialarena,
  title   = {SpatialArena: Where Do Geometric Foundation Models Stand?},
  author  = {Chen, Yu and Yang, Haosen and Tan, Su Ee and Zhang, Zhensong and Song, Jifei and Deng, Jiankang},
  journal = {arXiv preprint arXiv:2611.32816},
  year    = {2026}
}
```


## References

- SpatialArena paper: <https://arxiv.org/abs/2611.32816>
- Code: <https://github.com/mvp-ai-lab/SpatialArena>
- Leaderboard: <https://mvp-ai-lab.github.io/SpatialArena/>
- Dataset: <https://huggingface.co/datasets/mvp-lab/SpatialArena-Dataset>
