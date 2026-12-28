import { NextResponse } from 'next/server';
import { selectPosts } from '@/db/queries/posts';
import { getBlogSettings } from '@/db/queries/settings';
import { SITE_DESCRIPTION, SITE_NAME } from '@/lib/constants';
import { escapeXml } from '@/lib/escape-xml';

export async function GET() {
  const [{ items }, settings] = await Promise.all([
    selectPosts({ limit: 20 }),
    getBlogSettings(),
  ]);

  const siteUrl =
    settings?.siteUrl ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    'https://yjlogs.com';
  const title = settings?.blogName ?? SITE_NAME;
  const description = settings?.defaultMetaDescription ?? SITE_DESCRIPTION;

  const items_xml = items
    .map((post) => {
      const link = escapeXml(`${siteUrl}/posts/${post.slug}`);
      const pubDate = post.publishedAt
        ? new Date(post.publishedAt).toUTCString()
        : new Date(post.createdAt).toUTCString();

      return `
    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${pubDate}</pubDate>
      ${post.excerpt ? `<description>${escapeXml(post.excerpt)}</description>` : ''}
      ${post.category ? `<category>${escapeXml(post.category.name)}</category>` : ''}
    </item>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${escapeXml(description)}</description>
    <language>ko</language>
    <atom:link href="${escapeXml(siteUrl)}/feed.xml" rel="self" type="application/rss+xml" />
    ${items_xml}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 's-maxage=3600, stale-while-revalidate',
    },
  });
}
