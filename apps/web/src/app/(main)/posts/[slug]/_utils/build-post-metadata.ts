import type { Metadata } from 'next';
import { type PostLocale, getPostPath } from '@/lib/post-locale';

type Args = {
  post: {
    title: string;
    slug: string;
    excerpt: string | null;
    metaTitle: string | null;
    thumbnailUrl: string | null;
    publishedAt: Date | null;
    updatedAt: Date | null;
    tags: { name: string }[];
  };
  locale: PostLocale;
  /** 다른 언어판도 발행돼 있는지. 아니면 hreflang을 넣지 않는다 */
  hasOtherLocale: boolean;
  siteName: string;
};

/** 두 언어판이 모두 발행된 글의 hreflang. 언어가 맞지 않는 방문자는 한국어 주소로 간다. */
export function getPostLanguages(slug: string, baseUrl = '') {
  return {
    ko: `${baseUrl}${getPostPath(slug, 'ko')}`,
    en: `${baseUrl}${getPostPath(slug, 'en')}`,
    'x-default': `${baseUrl}${getPostPath(slug, 'ko')}`,
  };
}

/**
 * 글 화면의 메타데이터.
 *
 * Next.js는 alternates와 openGraph를 합치지 않고 루트 레이아웃의 값을 통째로 바꾼다.
 * RSS 링크와 사이트 이름이 빠지지 않도록 여기서 다시 넣는다.
 */
export function buildPostMetadata({
  post,
  locale,
  hasOtherLocale,
  siteName,
}: Args): Metadata {
  const title = post.metaTitle || post.title;
  const description = post.excerpt ?? undefined;
  const ogImage = post.thumbnailUrl ?? '/og-default.png';
  const url = getPostPath(post.slug, locale);

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: hasOtherLocale ? getPostLanguages(post.slug) : undefined,
      types: { 'application/rss+xml': '/feed.xml' },
    },
    openGraph: {
      type: 'article',
      siteName,
      locale: locale === 'en' ? 'en_US' : 'ko_KR',
      title,
      description,
      url,
      images: [ogImage],
      publishedTime: post.publishedAt
        ? new Date(post.publishedAt).toISOString()
        : undefined,
      modifiedTime: post.updatedAt
        ? new Date(post.updatedAt).toISOString()
        : undefined,
      tags: post.tags.map((tag) => tag.name),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}
