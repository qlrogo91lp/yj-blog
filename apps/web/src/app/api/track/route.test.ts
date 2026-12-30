// @vitest-environment node
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { dailyStats, postTranslations, posts, referrers } from '@/db/schema';
import { POST } from './route';

const state = vi.hoisted(() => ({
  userId: null as string | null,
  visitorCookie: undefined as string | undefined,
}));

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: state.userId })),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: () =>
      state.visitorCookie === undefined
        ? undefined
        : { value: state.visitorCookie },
  }),
}));

vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

let postId: number;

const track = (body: unknown) =>
  POST(
    new NextRequest('http://localhost/api/track', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  );

async function readViews() {
  const [ko] = await db.select({ views: posts.views }).from(posts);
  const [en] = await db
    .select({ views: postTranslations.views })
    .from(postTranslations);
  const [daily] = await db.select({ views: dailyStats.views }).from(dailyStats);
  return { ko: ko.views, en: en?.views, daily: daily?.views ?? 0 };
}

const readReferrers = () =>
  db
    .select({
      postId: referrers.postId,
      locale: referrers.locale,
      referrer: referrers.referrer,
    })
    .from(referrers);

beforeEach(async () => {
  state.userId = null;
  state.visitorCookie = undefined;
  await db.delete(referrers);
  await db.delete(dailyStats);
  await db.delete(posts);
  const [post] = await db
    .insert(posts)
    .values({ title: '제목', slug: 'post', status: 'published', views: 128 })
    .returning();
  postId = post.id;
  await db.insert(postTranslations).values({
    postId,
    locale: 'en',
    title: 'Title',
    status: 'published',
    views: 45,
  });
});

describe('언어판마다 조회수를 따로 센다', () => {
  it('지금 화면이 보내는 한국어 글 방문은 한국어판만 올린다', async () => {
    const response = await track({ referrer: 'https://a.com', slug: 'post' });

    expect(await response.json()).toEqual({ ok: true });
    expect(await readViews()).toEqual({ ko: 129, en: 45, daily: 1 });
    expect(await readReferrers()).toEqual([
      { postId, locale: 'ko', referrer: 'https://a.com' },
    ]);
  });

  it('영어 글 방문은 영어판만 올리고 유입 경로에 언어를 남긴다', async () => {
    await track({ referrer: 'https://a.com', slug: 'post', locale: 'en' });

    expect(await readViews()).toEqual({ ko: 128, en: 46, daily: 1 });
    expect(await readReferrers()).toEqual([
      { postId, locale: 'en', referrer: 'https://a.com' },
    ]);
  });

  it('하루 합계는 두 언어판을 합쳐 센다', async () => {
    await track({ slug: 'post' });
    await track({ slug: 'post', locale: 'en' });

    expect(await readViews()).toEqual({ ko: 129, en: 46, daily: 2 });
  });

  it('조회수가 올라도 수정 시각은 바뀌지 않는다', async () => {
    const readUpdatedAt = async () => [
      await db.select({ at: posts.updatedAt }).from(posts),
      await db
        .select({ at: postTranslations.updatedAt })
        .from(postTranslations),
    ];
    const before = await readUpdatedAt();

    await track({ slug: 'post' });
    await track({ slug: 'post', locale: 'en' });

    expect(await readUpdatedAt()).toEqual(before);
  });

  it.each([
    ['없으면', () => db.delete(postTranslations)],
    ['초안이면', () => db.update(postTranslations).set({ status: 'draft' })],
  ])(
    '영어판이 %s 영어 주소 방문은 하루 합계만 올린다',
    async (_name, change) => {
      await change();
      await track({ slug: 'post', locale: 'en' });

      const { ko, daily } = await readViews();
      expect({ ko, daily }).toEqual({ ko: 128, daily: 1 });
      expect(await readReferrers()).toEqual([
        { postId: null, locale: 'en', referrer: '' },
      ]);
    }
  );

  it('모르는 언어 값은 한국어판으로 센다', async () => {
    await track({ slug: 'post', locale: 'fr' });
    expect(await readViews()).toEqual({ ko: 129, en: 45, daily: 1 });
  });
});

describe('방문 기록', () => {
  it('글이 아닌 화면은 하루 합계와 유입 경로만 남긴다', async () => {
    await track({ referrer: '' });

    expect(await readViews()).toEqual({ ko: 128, en: 45, daily: 1 });
    expect(await readReferrers()).toEqual([
      { postId: null, locale: 'ko', referrer: '' },
    ]);
  });

  it('로그인한 관리자의 방문은 아무것도 남기지 않는다', async () => {
    state.userId = 'user_test';
    await track({ slug: 'post', locale: 'en' });

    expect(await readViews()).toEqual({ ko: 128, en: 45, daily: 0 });
    expect(await readReferrers()).toEqual([]);
  });

  it('하루에 처음 온 방문자만 방문자 수에 넣는다', async () => {
    const first = await track({});
    state.visitorCookie = first.cookies.get('_blog_vid')?.value;
    expect(state.visitorCookie).toBeTruthy();
    const second = await track({});

    expect(second.cookies.get('_blog_vid')).toBeUndefined();
    const [daily] = await db.select().from(dailyStats);
    expect(daily).toMatchObject({ views: 2, visitors: 1 });
  });
});
