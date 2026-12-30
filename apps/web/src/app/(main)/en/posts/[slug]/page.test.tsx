import { type ReactElement, isValidElement } from 'react';
import { render, screen } from '@testing-library/react';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommentSection } from '@/app/(main)/posts/[slug]/_components/comment-section';
import KoreanPostPage, {
  generateMetadata as generateKoreanMetadata,
} from '@/app/(main)/posts/[slug]/page';
import sitemap from '@/app/sitemap';
import { db } from '@/db';
import {
  blogSettings,
  categories,
  comments,
  postTranslations,
  posts,
} from '@/db/schema';
import EnglishPostPage, {
  generateMetadata,
  generateStaticParams,
} from './page';

vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));

vi.mock('@/lib/email', () => ({ sendReplyNotification: vi.fn() }));

vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

const slug = 'seiko-sne597';
const props = { params: Promise.resolve({ slug }) };
// 사이트맵이 불러올 때 한 번만 읽으므로 import보다 먼저 정한다
const site = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SITE_URL = 'https://yjlogs.com';
  return process.env.NEXT_PUBLIC_SITE_URL;
});

let postId: number;

type Status = 'draft' | 'published';
async function setStatus(korean: Status, english: Status) {
  await db.update(posts).set({ status: korean }).where(eq(posts.id, postId));
  await db.update(postTranslations).set({ status: english });
}

async function readSitemap() {
  const entries = await sitemap();
  return entries.filter(({ url }) => url.includes(slug));
}

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(categories);
  await db.delete(blogSettings);
  await db.insert(blogSettings).values({ blogName: 'YJlogs' });
  const [category] = await db
    .insert(categories)
    .values({ name: '리뷰', nameEn: 'Reviews', slug: 'review' })
    .returning();
  const [post] = await db
    .insert(posts)
    .values({
      title: '세이코 SNE597 리뷰',
      slug,
      content: '<h2>주요 사양</h2>',
      contentFormat: 'html',
      excerpt: '한국어 요약',
      status: 'published',
      categoryId: category.id,
      publishedAt: new Date('2026-12-28T00:00:00Z'),
    })
    .returning();
  postId = post.id;
  await db.insert(postTranslations).values({
    postId,
    locale: 'en',
    title: 'Seiko SNE597 Review',
    content: '<h2>Key specs</h2>',
    excerpt: 'A solar dive watch.',
    status: 'published',
    views: 45,
    publishedAt: new Date('2026-12-29T00:00:00Z'),
  });
  await db.insert(comments).values({
    postId,
    authorName: 'Alex',
    email: 'reader@example.com',
    passwordHash: 'test-hash',
    locale: 'en',
    content: 'Nice watch',
  });
});

describe('두 언어판이 모두 발행됐을 때', () => {
  it('영어 글이 영어로 보이고 한국어 고정 글자가 없다', async () => {
    const { container } = render(await EnglishPostPage(props));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Seiko SNE597 Review' })
    ).toBeInTheDocument();
    expect(screen.getByText('45 views')).toBeInTheDocument();
    expect(screen.getByText('Reviews')).toBeInTheDocument();
    expect(screen.getByText('Contents')).toBeInTheDocument();
    expect(screen.getByText('Nice watch')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('lang', 'en');

    const switchLink = screen.getByRole('link', { name: '한국어' });
    expect(switchLink).toHaveAttribute('href', `/posts/${slug}`);
    switchLink.remove();
    expect(container.innerHTML).not.toMatch(/[가-힣]/);
  });

  it('JSON-LD가 영어판의 값이다', async () => {
    const { container } = render(await EnglishPostPage(props));
    const script = container.querySelector('script');

    expect(JSON.parse(script?.textContent ?? '')).toMatchObject({
      headline: 'Seiko SNE597 Review',
      description: 'A solar dive watch.',
      url: `${site}/en/posts/${slug}`,
      inLanguage: 'en',
      datePublished: '2026-12-29T00:00:00.000Z',
    });
  });

  it('한국어 글에도 전환 버튼이 있고 같은 댓글이 보인다', async () => {
    render(await KoreanPostPage(props));

    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute(
      'href',
      `/en/posts/${slug}`
    );
    expect(screen.getByText('Nice watch')).toBeInTheDocument();
  });

  it.each([
    ['영어 글', EnglishPostPage],
    ['한국어 글', KoreanPostPage],
  ])('%s의 댓글 영역에는 화면에서 쓰는 값만 넘긴다', async (_name, Page) => {
    const { children } = (await Page(props)).props as { children: unknown };
    const section = [children]
      .flat()
      .find((child) => isValidElement(child) && child.type === CommentSection);

    expect(section).toMatchObject({ props: { postId } });
    expect(
      (section as ReactElement<{ comments: unknown }>).props.comments
    ).toStrictEqual([
      {
        id: expect.any(Number),
        postId,
        authorName: 'Alex',
        content: 'Nice watch',
        isDeleted: false,
        isAuthor: false,
        createdAt: expect.any(Date),
        replies: [],
      },
    ]);
  });

  it('두 화면의 hreflang이 서로 같고 canonical은 자기 주소다', async () => {
    const en = await generateMetadata(props);
    const ko = await generateKoreanMetadata(props);

    expect(en).toMatchObject({
      title: 'Seiko SNE597 Review',
      description: 'A solar dive watch.',
      alternates: { canonical: `/en/posts/${slug}` },
      openGraph: { siteName: 'YJlogs' },
    });
    expect(ko.alternates?.canonical).toBe(`/posts/${slug}`);
    expect(Object.keys(en.alternates?.languages ?? {})).toEqual([
      'ko',
      'en',
      'x-default',
    ]);
    expect(ko.alternates?.languages).toEqual(en.alternates?.languages);
  });

  it('사이트맵에 두 주소와 언어 정보가 들어간다', async () => {
    const languages = {
      ko: `${site}/posts/${slug}`,
      en: `${site}/en/posts/${slug}`,
      'x-default': `${site}/posts/${slug}`,
    };
    expect(await readSitemap()).toEqual([
      expect.objectContaining({
        url: languages.ko,
        alternates: { languages },
      }),
      expect.objectContaining({
        url: languages.en,
        alternates: { languages },
      }),
    ]);
    expect(await generateStaticParams()).toEqual([{ slug }]);
  });
});

describe('영어판이 발행되지 않았을 때', () => {
  async function expectNoEnglish() {
    await expect(EnglishPostPage(props)).rejects.toThrow('NOT_FOUND');
    expect(await generateMetadata(props)).toEqual({});

    render(await KoreanPostPage(props));
    expect(screen.queryByText('English')).not.toBeInTheDocument();
    const { alternates } = await generateKoreanMetadata(props);
    expect(alternates?.languages).toBeUndefined();

    const entries = await readSitemap();
    expect(entries.map(({ url }) => url)).toEqual([`${site}/posts/${slug}`]);
    expect(entries[0].alternates).toBeUndefined();
    expect(await generateStaticParams()).toEqual([]);
  }

  it('초안이면 404이고 전환 버튼, hreflang, 사이트맵 어디에도 나오지 않는다', async () => {
    await setStatus('published', 'draft');
    await expectNoEnglish();
  });

  it('영어판이 없어도 같다', async () => {
    await db.delete(postTranslations);
    await expectNoEnglish();
  });
});

describe('한국어판만 초안일 때', () => {
  it('영어판은 그대로 열리고 한국어 주소로 이어지는 것이 없다', async () => {
    await setStatus('draft', 'published');

    await expect(KoreanPostPage(props)).rejects.toThrow('NOT_FOUND');
    const page = await EnglishPostPage(props);
    render(page);
    expect(screen.getByText('Seiko SNE597 Review')).toBeInTheDocument();
    expect(screen.queryByText('한국어')).not.toBeInTheDocument();
    const { alternates } = await generateMetadata(props);
    expect(alternates?.canonical).toBe(`/en/posts/${slug}`);
    expect(alternates?.languages).toBeUndefined();

    // 화면 조각에 넘기는 값과 메타데이터에도 한국어 초안의 제목, 요약, 주소가 없다
    const data = JSON.stringify([page, await generateMetadata(props)]);
    expect(data).toContain('Seiko SNE597 Review');
    expect(data).not.toMatch(/세이코|한국어 요약|주요 사양/);
    expect(data).not.toMatch(new RegExp(`(?<!/en)/posts/${slug}`));

    const entries = await readSitemap();
    expect(entries.map(({ url }) => url)).toEqual([`${site}/en/posts/${slug}`]);
    expect(entries[0].alternates).toBeUndefined();
  });
});
