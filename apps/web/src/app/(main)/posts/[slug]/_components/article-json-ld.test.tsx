import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ArticleJsonLd } from './article-json-ld';

const attack = 'E</script><script>alert(document.domain)</script>';

const basePost = {
  title: '제목',
  slug: 'post',
  excerpt: '요약',
  metaTitle: null,
  thumbnailUrl: null,
  publishedAt: null,
  updatedAt: null,
};

function renderHtml(post: object) {
  return renderToStaticMarkup(
    <ArticleJsonLd
      post={{ ...basePost, ...post }}
      blogName="YJlogs"
      baseUrl="https://yjlogs.com"
      locale="ko"
    />
  );
}

describe('ArticleJsonLd', () => {
  it.each([
    ['title', 'headline'],
    ['metaTitle', 'headline'],
    ['excerpt', 'description'],
    ['thumbnailUrl', 'image'],
  ])('%s에 있는 </script>가 태그를 닫지 못한다', (field, key) => {
    const { body, head } = new DOMParser().parseFromString(
      renderHtml({ [field]: attack }),
      'text/html'
    );
    const scripts = [
      ...head.querySelectorAll('script'),
      ...body.querySelectorAll('script'),
    ];

    expect(scripts).toHaveLength(1);
    expect(JSON.parse(scripts[0].textContent ?? '')[key]).toBe(attack);
  });
});
