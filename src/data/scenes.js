// Captured worlds shown with the live splat viewer. Assets live under SPLAT_BASE/<id>/:
//   lod-meta.json + chunk folders   Streamed SOG (scripts/build_scene.sh in mvp-lab-assets)
//   path.json                        smoothed capture trajectory (camera tour)
//   poster.webp                      still frame for loading / no-WebGL / reduced data
// Set PUBLIC_SPLAT_BASE to a CDN (e.g. Cloudflare R2) for production; it defaults to /splats in public/.
export const SPLAT_BASE = (import.meta.env.PUBLIC_SPLAT_BASE || '/splats').replace(/\/$/, '');

// place/city are what the caption shows; range limits the tour to the part of the capture that renders cleanly
// (fractions of the path), start is where it opens. asset: the converted folder (default: id), e.g. a cropped,
// SH-free build for fast first load (CROP=… SH=0 scripts/build_scene.sh).
export const scenes = [
  { id: 'natural-history-museum', asset: 'natural-history-museum-hero', place: 'Natural History Museum', city: 'London', range: [0.86, 0.99], start: 0.87 },
  { id: 'st-giles-cathedral', place: "St Giles' Cathedral", city: 'Edinburgh', range: [0.26, 0.4], start: 0.28 },
  { id: 'york-minster', place: 'York Minster', city: 'York', range: [0.64, 0.86], start: 0.66 },
  { id: 'natural-history-museum-2', place: 'Natural History Museum, mineral gallery', city: 'London', range: [0.14, 0.56], start: 0.2 },
  { id: 'national-scotland-museum-5', place: 'National Museum of Scotland', city: 'Edinburgh', range: [0.18, 0.25], start: 0.2 },
].map((s) => ({
  ...s,
  title: s.place,
  url: `${SPLAT_BASE}/${s.asset || s.id}/lod-meta.json`,
  pathUrl: `${SPLAT_BASE}/${s.asset || s.id}/path.json`,
  poster: `${SPLAT_BASE}/${s.asset || s.id}/poster.webp`,
}));

export const sceneById = Object.fromEntries(scenes.map((s) => [s.id, s]));
