import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeBlog from './src/lib/rehype-blog.mjs';

export default defineConfig({
  site: 'https://www.mvp-lab.ai',
  trailingSlash: 'always',
  devToolbar: { enabled: false },   // keeps renders from /tools/frame/ clean
  integrations: [sitemap({ filter: (page) => !page.includes('/tools/') })],
  markdown: {
    remarkPlugins: [remarkMath],
    // rehype-raw parses the posts' raw HTML (figure grids written as <table>) so the touch-ups reach it too
    rehypePlugins: [rehypeRaw, rehypeKatex, rehypeBlog],
    shikiConfig: { theme: 'github-light-high-contrast' },
  },
  vite: {
    build: { chunkSizeWarningLimit: 2500 },   // PlayCanvas is one large, lazily loaded chunk
  },
});
