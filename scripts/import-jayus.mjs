// Import blog posts from the JaYus studio into the site.
//   node scripts/import-jayus.mjs [--author "Name"] <post-id> [<post-id> ...]   (language versions come along)
// The author defaults to blogAuthor in the JaYus config.json.
// Writes src/content/blog/<slug>.md (front matter + Markdown) and copies the figures the post uses to
// public/blog/<slug>/assets/, rewriting `assets/…` paths (Markdown and raw HTML) to /blog/<slug>/assets/….
// Set JAYUS_DIR to the JaYus checkout (default ~/Projects/JaYus).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const JAYUS = process.env.JAYUS_DIR || path.join(os.homedir(), 'Projects/JaYus');
const SITE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const all = JSON.parse(fs.readFileSync(path.join(JAYUS, 'data/blogs.json'), 'utf8'));
const groupOf = (b) => b.group || b.id;

const argv = process.argv.slice(2);
const ai = argv.indexOf('--author');
let author = ai >= 0 ? argv.splice(ai, 2)[1] : null;
if (!author) { try { author = JSON.parse(fs.readFileSync(path.join(JAYUS, 'config.json'), 'utf8')).blogAuthor || null; } catch {} }
const ids = argv;
if (!ids.length) { console.error('usage: import-jayus.mjs <post-id> ...'); process.exit(1); }
const wanted = new Set();
for (const id of ids) {
  const b = all.find((x) => x.id === id);
  if (!b) { console.error(`no post ${id}`); process.exit(1); }
  for (const x of all) if (groupOf(x) === groupOf(b)) wanted.add(x);
}

const yaml = (v) => JSON.stringify(v ?? '');
for (const b of wanted) {
  const slug = b.slug;
  const assetsSrc = path.join(JAYUS, 'data/blog-assets', b.id);
  const assetsDst = path.join(SITE, 'public/blog', slug, 'assets');
  let body = b.content || '';
  // figures the post actually uses
  const used = new Set([...body.matchAll(/assets\/([\w.\-%]+\.(?:png|jpe?g|webp|gif|svg|mp4|webm))/gi)].map((m) => decodeURIComponent(m[1])));
  if (b.cover?.startsWith('assets/')) used.add(b.cover.slice(7));
  fs.rmSync(path.join(SITE, 'public/blog', slug), { recursive: true, force: true });
  fs.mkdirSync(assetsDst, { recursive: true });
  for (const f of used) {
    const src = path.join(assetsSrc, f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(assetsDst, f));
    else console.warn(`  missing asset ${f}`);
  }
  const base = `/blog/${slug}/assets/`;
  body = body.replace(/(\(|src=["'])assets\//g, `$1${base}`);
  // the post's references become a closing section
  if (b.references?.trim()) {
    const heading = b.lang === 'zh' ? '参考资料' : 'References';
    const items = b.references.trim().split('\n').filter(Boolean).map((l) => {
      const m = l.match(/^(.*?):\s*(https?:\S+)$/);
      return m ? `- ${m[1]}: <${m[2]}>` : `- ${l}`;
    });
    body += `\n\n## ${heading}\n\n${items.join('\n')}\n`;
  }
  const siblings = [...wanted].filter((x) => groupOf(x) === groupOf(b));
  const fm = [
    '---',
    `title: ${yaml(b.title)}`,
    `summary: ${yaml(b.summary)}`,
    `date: ${b.date}`,
    author ? `author: ${yaml(author)}` : null,
    `category: ${yaml(b.category || 'Research')}`,
    `tags: ${JSON.stringify(b.tags || [])}`,
    `lang: ${b.lang || 'en'}`,
    `group: ${yaml(groupOf(b))}`,
    b.cover ? `cover: ${yaml(b.cover.replace(/^assets\//, base))}` : null,
    `jayusId: ${yaml(b.id)}`,
    '---',
    '',
  ].filter((l) => l !== null).join('\n');
  const out = path.join(SITE, 'src/content/blog', `${slug}.md`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, fm + body.trim() + '\n');
  console.log(`${b.lang}  ${out.replace(SITE + '/', '')}  (${used.size} assets, ${siblings.length} language version${siblings.length > 1 ? 's' : ''})`);
}
