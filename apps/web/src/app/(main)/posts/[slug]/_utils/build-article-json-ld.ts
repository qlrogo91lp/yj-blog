import { type PostLocale, getPostPath } from '@/lib/post-locale';

type PostInput = {
  title: string;
  slug: string;
  excerpt: string | null;
  metaTitle: string | null;
  thumbnailUrl: string | null;
  publishedAt: Date | null;
  updatedAt: Date | null;
};

type Args = {
  post: PostInput;
  blogName: string;
  baseUrl: string;
  locale: PostLocale;
};

export function buildArticleJsonLd({
  post,
  blogName,
  baseUrl,
  locale,
}: Args): Record<string, unknown> {
  const url = `${baseUrl}${getPostPath(post.slug, locale)}`;
  const image = post.thumbnailUrl ?? `${baseUrl}/og-default.png`;
  const headline = post.metaTitle || post.title;
  const description = post.excerpt ?? '';

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline,
    description,
    image,
    datePublished: post.publishedAt
      ? new Date(post.publishedAt).toISOString()
      : undefined,
    dateModified: post.updatedAt
      ? new Date(post.updatedAt).toISOString()
      : undefined,
    author: { '@type': 'Person', name: blogName },
    publisher: {
      '@type': 'Organization',
      name: blogName,
      logo: { '@type': 'ImageObject', url: `${baseUrl}/og-default.png` },
    },
    url,
    mainEntityOfPage: url,
    inLanguage: locale,
  };
}
