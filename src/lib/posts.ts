import { getCollection, type CollectionEntry } from 'astro:content';

export type BlogPost = CollectionEntry<'blog'>;

export interface TagInfo {
  name: string;
  slug: string;
  count: number;
}

export async function getPublishedPosts(): Promise<BlogPost[]> {
  const posts = await getCollection('blog', ({ data }) => import.meta.env.DEV || !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function getPostSlug(post: BlogPost): string {
  return (post.data.slug?.trim() || post.id).replace(/^\/+|\/+$/g, '');
}

export function getPostHref(post: BlogPost): string {
  const path = getPostSlug(post)
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  return `/logs/${path}/`;
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function getReadingMinutes(body = ''): number {
  const text = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');

  const cjkCount = (text.match(/[\u3400-\u9fff]/g) ?? []).length;
  const latinCount = (
    text.replace(/[\u3400-\u9fff]/g, ' ').match(/[A-Za-z0-9]+/g) ?? []
  ).length;

  return Math.max(1, Math.ceil(cjkCount / 400 + latinCount / 200));
}

export function slugifyTag(name: string): string {
  const slug = name
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || 'tag';
}

export function collectTags(posts: BlogPost[]): TagInfo[] {
  const tags = new Map<string, TagInfo>();

  for (const post of posts) {
    const seen = new Set<string>();

    for (const rawTag of post.data.tags) {
      const name = rawTag.trim();
      if (!name) continue;

      const slug = slugifyTag(name);
      if (seen.has(slug)) continue;
      seen.add(slug);

      const existing = tags.get(slug);
      if (existing) {
        existing.count += 1;
      } else {
        tags.set(slug, { name, slug, count: 1 });
      }
    }
  }

  return [...tags.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'),
  );
}

export function getTagHref(slug: string): string {
  return `/tags/${encodeURIComponent(slug)}/`;
}
