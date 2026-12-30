import { describe, expect, it } from 'vitest';
import { buildPostMetadata } from './build-post-metadata';

const post = {
  title: 'Seiko SNE597 Review',
  slug: 'seiko-sne597',
  excerpt: 'A solar dive watch.',
  metaTitle: null,
  thumbnailUrl: null,
  publishedAt: new Date('2026-12-28T00:00:00Z'),
  updatedAt: new Date('2026-12-29T00:00:00Z'),
  tags: [{ name: 'Seiko' }],
};

const languages = {
  ko: '/posts/seiko-sne597',
  en: '/en/posts/seiko-sne597',
  'x-default': '/posts/seiko-sne597',
};

const build = (override: Partial<Parameters<typeof buildPostMetadata>[0]>) =>
  buildPostMetadata({
    post,
    locale: 'en',
    hasOtherLocale: true,
    siteName: 'YJlogs',
    ...override,
  });

describe('buildPostMetadata', () => {
  it('canonical은 자기 주소이고 hreflang은 두 언어판이 서로 같다', () => {
    const en = build({});
    const ko = build({ locale: 'ko' });

    expect(en.alternates?.canonical).toBe('/en/posts/seiko-sne597');
    expect(ko.alternates?.canonical).toBe('/posts/seiko-sne597');
    expect(en.alternates?.languages).toEqual(languages);
    expect(ko.alternates?.languages).toEqual(languages);
  });

  it('다른 언어판이 발행되지 않았으면 hreflang이 없다', () => {
    for (const locale of ['ko', 'en'] as const) {
      const { alternates } = build({ locale, hasOtherLocale: false });
      expect(alternates?.languages).toBeUndefined();
    }
  });

  it('루트에서 정한 RSS 링크와 사이트 이름이 빠지지 않는다', () => {
    for (const locale of ['ko', 'en'] as const) {
      const metadata = build({ locale });
      expect(metadata.alternates?.types).toEqual({
        'application/rss+xml': '/feed.xml',
      });
      expect(metadata.openGraph?.siteName).toBe('YJlogs');
    }
  });

  it('SEO 제목이 있으면 쓰고, 없거나 비어 있으면 글 제목을 쓴다', () => {
    expect(build({ post: { ...post, metaTitle: 'SEO' } }).title).toBe('SEO');
    for (const metaTitle of [null, '']) {
      expect(build({ post: { ...post, metaTitle } }).title).toBe(post.title);
    }
  });

  it('설명, 공유 정보, 발행일이 글의 값이다', () => {
    const metadata = build({});
    expect(metadata.description).toBe('A solar dive watch.');
    expect(metadata.openGraph).toMatchObject({
      type: 'article',
      locale: 'en_US',
      title: post.title,
      url: '/en/posts/seiko-sne597',
      images: ['/og-default.png'],
      publishedTime: '2026-12-28T00:00:00.000Z',
      modifiedTime: '2026-12-29T00:00:00.000Z',
      tags: ['Seiko'],
    });
    expect(metadata.twitter).toMatchObject({ title: post.title });
  });
});
