import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// One Markdown file per research module (src/content/modules/*.md). Teams edit their own file:
// frontmatter holds the structured parts (thesis, projects, numbers), the body is free prose.
const link = z.object({ label: z.string(), href: z.string() });

const project = z.object({
  title: z.string(),
  tagline: z.string(),
  venue: z.string().optional(),
  summary: z.string(),
  image: z.string().optional(),       // path under /public
  imageAlt: z.string().optional(),
  imageFit: z.enum(['cover', 'contain']).default('cover'),   // contain: figures / diagrams shown whole
  video: z.string().optional(),        // short muted loop (MP4, under /public), shown instead of the image
  poster: z.string().optional(),       // still for the video (loading, reduced motion)
  // a live particle animation instead of the image (src/scripts/card-scenes.js); the image stays as its poster
  scene: z.enum(['tunnel', 'balance', 'engine', 'codec']).optional(),
  mediaCaption: z.string().optional(), // one line under the media, e.g. what a comparison shows
  // a before/after slider: ONE video with the baseline stacked above ours (same frames); see CompareVideo.astro
  compare: z.object({ src: z.string(), poster: z.string().optional(), left: z.string(), right: z.string() }).optional(),
  stats: z.array(z.object({ value: z.string(), label: z.string() })).default([]),
  links: z.array(link).default([]),
  featured: z.boolean().default(false),
});

const modules = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/modules' }),
  schema: z.object({
    order: z.number(),
    title: z.string(),            // "Spatial AI"
    short: z.string(),            // one-line for cards
    thesis: z.string(),           // headline on the module page (may contain <em>)
    accent: z.enum(['multimodal', 'generative', 'spatial', 'physical']),
    status: z.enum(['ready', 'draft']).default('draft'),
    themes: z.array(z.string()).default([]),
    projects: z.array(project).default([]),
  }),
});

// Blog posts (src/content/blog/*.md), imported from JaYus with scripts/import-jayus.mjs or written by hand.
// Language versions of one post share `group`; figures live in public/blog/<slug>/.
const blog = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    date: z.coerce.date(),
    category: z.string().default('Research'),
    tags: z.array(z.string()).default([]),
    lang: z.string().default('en'),
    group: z.string().optional(),
    cover: z.string().optional(),
    author: z.string().optional(),
    jayusId: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { modules, blog };
