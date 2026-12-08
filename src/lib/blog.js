import { getCollection } from 'astro:content';
import { director, people } from '../data/site.js';

// The blog is bilingual (the rest of the site is English): an English index at /blog/ and a Chinese one at
// /blog/zh/. A post's language versions share `group`; English posts live at /blog/<slug>/ and Chinese ones at
// /blog/zh/<slug>/ (the file's "-zh" suffix dropped), so switching language only swaps the prefix.

export const BLOG_LANGS = ['en', 'zh'];
export const LANG_LABEL = { en: 'English', zh: '中文' };
export const HTML_LANG = { en: 'en', zh: 'zh-Hans' };

export const BLOG_UI = {
  en: {
    eyebrow: 'Blog', title: 'Notes from the <em>lab</em>.', desc: 'Research notes and long-form posts from MVP Lab.',
    sub: 'Long-form write-ups of our research: what we built, what we measured, and what it tells us.',
    readMore: 'Read more', allPosts: '← All posts', contents: 'Contents', newer: 'Newer', older: 'Older',
    morePosts: 'More posts', toTop: 'Back to top', language: 'Language', empty: 'No posts yet.', by: 'By',
  },
  zh: {
    eyebrow: '博客', title: '来自<em>实验室</em>的笔记。', desc: 'MVP Lab 的研究笔记与长文。',
    sub: '我们研究工作的长文记录：构建了什么、测量了什么，以及这些结果说明了什么。',
    readMore: '阅读全文', allPosts: '← 全部文章', contents: '目录', newer: '较新', older: '较早',
    morePosts: '更多文章', toTop: '回到顶部', language: '语言', empty: '暂无文章。', by: '作者',
  },
};

// category names on the Chinese pages (add more as posts need them)
const CATEGORY_ZH = { Research: '研究', Engineering: '工程', News: '新闻', Tutorial: '教程', 'Open Source': '开源' };
export const categoryLabel = (c, lang) => (lang === 'zh' ? CATEGORY_ZH[c] || c : c);

// An author's photo and homepage, when they are on the team page (src/data/site.js).
export function authorInfo(name) {
  if (!name) return null;
  const p = [director, ...people].find((x) => x.name.toLowerCase() === name.toLowerCase());
  return { name, photo: p?.photo, href: p?.href || p?.links?.[0]?.href };
}

export const indexUrl = (lang) => (lang === 'zh' ? '/blog/zh/' : '/blog/');
export const postSlug = (post) => (post.data.lang === 'zh' ? post.id.replace(/-zh$/, '') : post.id);
export const postUrl = (post) => `${indexUrl(post.data.lang)}${postSlug(post)}/`;

// All posts, newest first; drafts only in dev.
export async function getPosts() {
  const posts = await getCollection('blog', (p) => import.meta.env.DEV || !p.data.draft);
  return posts.sort((a, b) => b.data.date - a.data.date || a.id.localeCompare(b.id));
}

// One entry per post (its language versions grouped), newest first.
export function groupPosts(posts) {
  const groups = new Map();
  for (const p of posts) {
    const g = p.data.group || p.id;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(p);
  }
  return [...groups.values()].map((versions) => ({
    versions,
    // the version to show for a language: that language, else English, else whatever exists
    pick: (lang) => versions.find((v) => v.data.lang === lang) || versions.find((v) => v.data.lang === 'en') || versions[0],
  }));
}

export const fmtPostDate = (d, lang = 'en') =>
  lang === 'zh'
    ? `${d.getUTCFullYear()} 年 ${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日`
    : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
