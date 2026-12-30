import { appPath, buildAppMetadata } from './app-metadata';

const metadata = buildAppMetadata({
  slug: 'sample',
  title: 'Sample – Workout Grid',
  description: 'One square for every workout day.',
  ogImage: { src: '/sample/og.png', alt: 'Sample', width: 1200, height: 630 },
});

describe('buildAppMetadata', () => {
  it('소개페이지 주소를 만든다', () => {
    expect(appPath('sample')).toBe('/apps/sample');
  });

  it('제목 뒤에 사이트 이름을 붙이지 않는다', () => {
    expect(metadata.title).toBe('Sample – Workout Grid');
  });

  it('대표 주소와 RSS 링크를 함께 넣는다', () => {
    expect(metadata.alternates).toEqual({
      canonical: '/apps/sample',
      types: { 'application/rss+xml': '/feed.xml' },
    });
  });

  it('공유 정보에 사이트 이름과 전용 이미지를 넣는다', () => {
    expect(metadata.openGraph).toMatchObject({
      siteName: 'YJlogs',
      url: '/apps/sample',
      images: [{ url: '/sample/og.png', width: 1200, height: 630 }],
    });
    expect(metadata.twitter).toMatchObject({
      card: 'summary_large_image',
      images: ['/sample/og.png'],
    });
  });

  it('본문 언어를 따로 주지 않으면 영어로 알린다', () => {
    expect(metadata.openGraph).toMatchObject({ locale: 'en_US' });
  });
});
