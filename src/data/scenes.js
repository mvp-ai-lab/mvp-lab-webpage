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
  { id: 'st-pancras-statue', place: 'St Pancras International', city: 'London', range: [0.02, 0.99], start: 0.6 },
  { id: 'edinburgh-castle', place: 'Edinburgh Castle', city: 'Edinburgh', range: [0.3, 0.41], start: 0.33 },
  { id: 'york-minster-chapter-house', place: 'York Minster, Chapter House', city: 'York', range: [0.8, 0.99], start: 0.88 },
  { id: 'kings-cross-isle-of-flowers', place: "King's Cross, Isle of Flowers", city: 'London', range: [0.03, 0.97], start: 0.5 },
  { id: 'national-scotland-museum-2', place: 'National Museum of Scotland', city: 'Edinburgh', range: [0.79, 0.87], start: 0.82 },
  { id: 'greenwich-park', place: 'Greenwich Park', city: 'London', range: [0.9, 0.99], start: 0.92 },
].map((s) => ({
  ...s,
  title: s.place,
  url: `${SPLAT_BASE}/${s.asset || s.id}/lod-meta.json`,
  pathUrl: `${SPLAT_BASE}/${s.asset || s.id}/path.json`,
  poster: `${SPLAT_BASE}/${s.asset || s.id}/poster.webp`,
}));

export const sceneById = Object.fromEntries(scenes.map((s) => [s.id, s]));
