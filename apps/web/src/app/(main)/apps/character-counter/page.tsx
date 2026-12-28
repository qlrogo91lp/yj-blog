import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ContentContainer } from '@/components/layout/content-container';
import { SITE_NAME } from '@/lib/constants';
import { serializeJsonLd } from '@/lib/json-ld';
import { CharacterCounter } from './_components/character-counter';

const name = '글자 수 세기';
const title = `${name} – 이력서·자기소개서`;
const description =
  '이력서나 자기소개서를 붙여넣어 공백 포함·제외 글자 수를 실시간으로 확인하고, 입력한 내용을 한 번에 복사하세요.';
const path = '/apps/character-counter';
const image = '/og-default.png';
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://yjlogs.com';

export const metadata: Metadata = {
  title: `${title} | ${SITE_NAME}`,
  description,
  alternates: { canonical: path },
  openGraph: {
    title,
    description,
    url: path,
    siteName: SITE_NAME,
    locale: 'ko_KR',
    type: 'website',
    images: [{ url: image, width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: [image],
  },
};

const breadcrumbs = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Apps',
      item: new URL('/apps', siteUrl).href,
    },
    {
      '@type': 'ListItem',
      position: 2,
      name,
      item: new URL(path, siteUrl).href,
    },
  ],
};

export default function CharacterCounterPage() {
  return (
    <ContentContainer className="max-w-3xl py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(breadcrumbs),
        }}
      />

      <Link
        href="/apps"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Apps
      </Link>

      <h1
        id="character-counter"
        className="mt-5 text-3xl font-bold tracking-tight"
      >
        {name}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        줄바꿈과 탭은 공백으로 계산합니다. 입력한 내용은 저장되지 않습니다.
      </p>

      <div className="mt-6">
        <CharacterCounter />
      </div>
    </ContentContainer>
  );
}
