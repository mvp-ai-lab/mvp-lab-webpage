import { getPosts, groupPosts, postSlug } from './blog.js';

// Static paths for the post pages of one language: each post with its language versions and the newer / older
// posts in the same language (a post without that language falls back to its English version in the walk).
export async function postPaths(lang) {
  const posts = await getPosts();
  const groups = groupPosts(posts);
  const order = groups.map((g) => g.pick(lang));
  return posts
    .filter((p) => (p.data.lang === 'zh' ? 'zh' : 'en') === lang)
    .map((post) => {
      const g = groups.find((x) => x.versions.includes(post));
      const i = order.indexOf(g.pick(lang));
      return { params: { slug: postSlug(post) }, props: { post, versions: g.versions, newer: order[i - 1], older: order[i + 1] } };
    });
}
