import { serializeJsonLd } from '@/lib/json-ld';
import type { PostLocale } from '@/lib/post-locale';
import { buildArticleJsonLd } from '../_utils/build-article-json-ld';

type Props = {
  post: {
    title: string;
    slug: string;
    excerpt: string | null;
    metaTitle: string | null;
    thumbnailUrl: string | null;
    publishedAt: Date | null;
    updatedAt: Date | null;
  };
  blogName: string;
  baseUrl: string;
  locale: PostLocale;
};

export function ArticleJsonLd({ post, blogName, baseUrl, locale }: Props) {
  const json = buildArticleJsonLd({ post, blogName, baseUrl, locale });

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(json) }}
    />
  );
}
