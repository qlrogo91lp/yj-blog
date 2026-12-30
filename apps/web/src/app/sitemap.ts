import type { MetadataRoute } from 'next';
import { apps } from '@/app/(main)/apps/_utils/apps-data';
import { getPostLanguages } from '@/app/(main)/posts/[slug]/_utils/build-post-metadata';
import { selectPublishedEnglishPosts } from '@/db/queries/post-translations';
import { selectPosts } from '@/db/queries/posts';
import { selectSeriesList } from '@/db/queries/series';
import { type PostLocale, getPostPath } from '@/lib/post-locale';

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://yjlogs.com';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ items: posts }, englishPosts, seriesList] = await Promise.all([
    selectPosts({ limit: 1000 }),
    selectPublishedEnglishPosts(),
    selectSeriesList(),
  ]);

  const toPostEntry = (
    post: { slug: string; updatedAt: Date },
    locale: PostLocale,
    hasOtherLocale: boolean
  ): MetadataRoute.Sitemap[number] => ({
    url: `${BASE_URL}${getPostPath(post.slug, locale)}`,
    lastModified: post.updatedAt,
    changeFrequency: 'weekly',
    priority: 0.8,
    ...(hasOtherLocale && {
      alternates: { languages: getPostLanguages(post.slug, BASE_URL) },
    }),
  });

  const englishSlugs = new Set(englishPosts.map(({ slug }) => slug));
  const postEntries = [
    ...posts.map((post) =>
      toPostEntry(post, 'ko', englishSlugs.has(post.slug))
    ),
    ...englishPosts.map((post) =>
      toPostEntry(post, 'en', post.isKoreanPublished)
    ),
  ];

  const appEntries: MetadataRoute.Sitemap = apps.map((app) => ({
    url: `${BASE_URL}/apps/${app.slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: 0.6,
  }));

  const seriesEntries: MetadataRoute.Sitemap = seriesList
    .filter((s) => s.postCount > 0)
    .map((s) => ({
      url: `${BASE_URL}/series/${s.slug}`,
      lastModified: s.lastPublishedAt ?? s.createdAt,
      changeFrequency: 'weekly',
      priority: 0.7,
    }));

  return [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${BASE_URL}/posts`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/apps`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    ...appEntries,
    {
      url: `${BASE_URL}/series`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    ...seriesEntries,
    ...postEntries,
  ];
}
