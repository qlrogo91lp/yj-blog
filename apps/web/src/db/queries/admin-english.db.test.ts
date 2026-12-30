import { beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { categories, comments, postTranslations, posts } from '@/db/schema';
import { getAllCommentsForAdmin } from './comments';
import {
  getAllPostsForAdmin,
  selectDraftCount,
  selectDraftQueue,
} from './posts';
import { selectPopularPosts } from './statistics';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

type Side = { status: 'draft' | 'published'; views: number; day: number };
const at = (day: number) => new Date(Date.UTC(2026, 0, day));

/** 글 하나를 만든다. 제목은 slug와 `slug-en`이다 */
async function addPost(slug: string, korean: Side, english?: Side) {
  const [{ id }] = await db
    .insert(posts)
    .values({
      title: slug,
      slug,
      status: korean.status,
      views: korean.views,
      updatedAt: at(korean.day),
    })
    .returning();
  if (english) {
    await db.insert(postTranslations).values({
      postId: id,
      locale: 'en',
      title: `${slug}-en`,
      content: 'x',
      status: english.status,
      views: english.views,
      updatedAt: at(english.day),
    });
  }
  await db.insert(comments).values({
    postId: id,
    authorName: 'a',
    passwordHash: 'x',
    content: slug,
  });
  return id;
}

let ids: Record<
  'both' | 'onlyEnglish' | 'englishDraft' | 'none' | 'bothDraft',
  number
>;

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(categories);
  ids = {
    both: await addPost(
      'both',
      { status: 'published', views: 128, day: 1 },
      { status: 'published', views: 45, day: 2 }
    ),
    onlyEnglish: await addPost(
      'only-english',
      { status: 'draft', views: 500, day: 3 },
      { status: 'published', views: 60, day: 1 }
    ),
    englishDraft: await addPost(
      'english-draft',
      { status: 'published', views: 90, day: 1 },
      { status: 'draft', views: 300, day: 9 }
    ),
    none: await addPost('none', { status: 'published', views: 733, day: 5 }),
    bothDraft: await addPost(
      'both-draft',
      { status: 'draft', views: 0, day: 4 },
      { status: 'draft', views: 0, day: 1 }
    ),
  };
});

it('글 목록은 영어판의 상태와 조회수를 함께 주고, 어느 쪽이든 최근에 고친 글부터 보여 준다', async () => {
  const rows = await getAllPostsForAdmin();

  expect(
    rows.map(({ id, status, views, english, commentCount }) => ({
      id,
      status,
      views,
      english,
      commentCount,
    }))
  ).toEqual([
    {
      id: ids.englishDraft,
      status: 'published',
      views: 90,
      english: { status: 'draft', views: 300 },
      commentCount: 1,
    },
    {
      id: ids.none,
      status: 'published',
      views: 733,
      english: null,
      commentCount: 1,
    },
    {
      id: ids.bothDraft,
      status: 'draft',
      views: 0,
      english: { status: 'draft', views: 0 },
      commentCount: 1,
    },
    {
      id: ids.onlyEnglish,
      status: 'draft',
      views: 500,
      english: { status: 'published', views: 60 },
      commentCount: 1,
    },
    {
      id: ids.both,
      status: 'published',
      views: 128,
      english: { status: 'published', views: 45 },
      commentCount: 1,
    },
  ]);
});

it('이어 쓸 글에 영어 초안이 나오고 개수에 든다', async () => {
  const draft = (id: number, locale: 'ko' | 'en', title: string) =>
    expect.objectContaining({ id, locale, title });

  expect(await selectDraftQueue(10)).toEqual([
    draft(ids.englishDraft, 'en', 'english-draft-en'),
    draft(ids.bothDraft, 'ko', 'both-draft'),
    draft(ids.onlyEnglish, 'ko', 'only-english'),
    draft(ids.bothDraft, 'en', 'both-draft-en'),
  ]);
  expect(await selectDraftQueue(1)).toHaveLength(1);
  expect(await selectDraftCount()).toBe(4);
});

it('인기 글은 공개된 언어판마다 한 줄이다', async () => {
  expect(
    (await selectPopularPosts(10)).map(({ id, locale, title, views }) => [
      id,
      locale,
      title,
      views,
    ])
  ).toEqual([
    [ids.none, 'ko', 'none', 733],
    [ids.both, 'ko', 'both', 128],
    [ids.englishDraft, 'ko', 'english-draft', 90],
    [ids.onlyEnglish, 'en', 'only-english-en', 60],
    [ids.both, 'en', 'both-en', 45],
  ]);
  expect(await selectPopularPosts(2)).toHaveLength(2);
});

it('영어판만 공개된 글의 댓글만 영어판을 가리킨다', async () => {
  const { comments: threads } = await getAllCommentsForAdmin();

  expect(
    Object.fromEntries(
      threads.map(({ postSlug, postLocale }) => [postSlug, postLocale])
    )
  ).toEqual({
    both: 'ko',
    'only-english': 'en',
    'english-draft': 'ko',
    none: 'ko',
    'both-draft': 'ko',
  });
});
