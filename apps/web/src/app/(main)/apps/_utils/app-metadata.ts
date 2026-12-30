import type { Metadata } from 'next';
import { SITE_NAME } from '@/lib/constants';
import type { AppImage } from './app-image';

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://yjlogs.com';

/** 소개페이지 주소는 이 함수로만 만든다. 언어별 주소가 생기면 여기만 고친다. */
export function appPath(slug: string): string {
  return `/apps/${slug}`;
}

export function appUrl(slug: string): string {
  return new URL(appPath(slug), BASE_URL).href;
}

export function assetUrl(path: string): string {
  return new URL(path, BASE_URL).href;
}

type AppMetadataInput = {
  slug: string;
  /** `앱 이름 – 검색어 문구`. 사이트 이름은 붙이지 않는다. */
  title: string;
  description: string;
  ogImage: AppImage;
  /** 페이지 본문의 언어 */
  locale?: 'en_US' | 'ko_KR';
};

/**
 * 앱 소개페이지의 메타데이터를 만든다.
 *
 * 페이지에서 `openGraph`·`alternates`를 쓰면 최상위 레이아웃 값이 합쳐지지 않고
 * 통째로 바뀐다. 그래서 `og:site_name`과 RSS 링크를 여기서 다시 넣는다.
 */
export function buildAppMetadata({
  slug,
  title,
  description,
  ogImage,
  locale = 'en_US',
}: AppMetadataInput): Metadata {
  const path = appPath(slug);

  return {
    title,
    description,
    alternates: {
      canonical: path,
      types: { 'application/rss+xml': '/feed.xml' },
    },
    openGraph: {
      title,
      description,
      url: path,
      siteName: SITE_NAME,
      locale,
      type: 'website',
      images: [
        {
          url: ogImage.src,
          width: ogImage.width,
          height: ogImage.height,
          alt: ogImage.alt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage.src],
    },
  };
}
