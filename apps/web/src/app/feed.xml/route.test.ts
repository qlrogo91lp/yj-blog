import { beforeEach, describe, expect, it, vi } from 'vitest';
import { selectPosts } from '@/db/queries/posts';
import { getBlogSettings } from '@/db/queries/settings';
import { GET } from './route';

vi.mock('@/db/queries/posts', () => ({ selectPosts: vi.fn() }));
vi.mock('@/db/queries/settings', () => ({ getBlogSettings: vi.fn() }));

const attack =
  ']]></description><x:script xmlns:x="http://www.w3.org/1999/xhtml">alert(1)</x:script><description><![CDATA[';

const post = {
  title: '제목',
  slug: 'post',
  excerpt: '요약',
  publishedAt: new Date('2026-01-01T00:00:00Z'),
  createdAt: new Date('2026-01-01T00:00:00Z'),
  category: { name: '개발' },
};

function mockFeed(override: object, settings: object | null = null) {
  vi.mocked(selectPosts).mockResolvedValue({
    items: [{ ...post, ...override }],
  } as never);
  vi.mocked(getBlogSettings).mockResolvedValue(settings as never);
}

async function readFeed() {
  const xml = await (await GET()).text();
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  expect(doc.querySelector('parsererror')).toBeNull();
  return doc;
}

describe('GET /feed.xml', () => {
  beforeEach(() => mockFeed({}));

  it('글 정보를 그대로 읽을 수 있다', async () => {
    mockFeed({ title: 'A & B <C> "D"' });
    const doc = await readFeed();

    expect(doc.querySelector('item > title')?.textContent).toBe(
      'A & B <C> "D"'
    );
    expect(doc.querySelector('item > description')?.textContent).toBe('요약');
    expect(doc.querySelector('item > link')?.textContent).toMatch(
      /\/posts\/post$/
    );
  });

  it.each([
    ['제목', { title: attack }, 'item > title'],
    ['요약', { excerpt: attack }, 'item > description'],
    ['카테고리', { category: { name: attack } }, 'item > category'],
  ])('%s에 있는 ]]>가 밖으로 빠져나오지 못한다', async (_n, override, path) => {
    mockFeed(override);
    const doc = await readFeed();

    expect(doc.getElementsByTagNameNS('*', 'script')).toHaveLength(0);
    expect(doc.querySelector(path)?.textContent).toBe(attack);
  });

  it('블로그 설정값도 빠져나오지 못한다', async () => {
    mockFeed({}, { blogName: attack, defaultMetaDescription: attack });
    const doc = await readFeed();

    expect(doc.getElementsByTagNameNS('*', 'script')).toHaveLength(0);
    expect(doc.querySelector('channel > title')?.textContent).toBe(attack);
  });

  it('XML에 쓸 수 없는 제어 문자를 지우고 이모지는 남긴다', async () => {
    mockFeed({ title: 'a\u0000\u0008\u001f\ufffe\ud800b 🎉' });

    expect((await readFeed()).querySelector('item > title')?.textContent).toBe(
      'ab 🎉'
    );
  });
});
