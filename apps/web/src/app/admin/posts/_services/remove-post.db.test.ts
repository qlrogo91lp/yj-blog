import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import {
  comments,
  postImages,
  postTags,
  postTranslationTags,
  postTranslations,
  posts,
  referrers,
  tags,
} from '@/db/schema';
import { deleteR2Objects } from '@/lib/r2';
import { keysByAge, photoUses } from '@/test/photo-uses';
import { removePost } from './remove-post';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/r2', () => ({ deleteR2Objects: vi.fn(async () => []) }));

vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

/** 두 언어판, 태그, 댓글, 사진, 유입 경로가 모두 있는 글을 만든다. */
async function addPost(slug: string, tagId: number) {
  const [post] = await db
    .insert(posts)
    .values({ title: slug, slug })
    .returning();
  const [translation] = await db
    .insert(postTranslations)
    .values({ postId: post.id, locale: 'en', title: slug, status: 'published' })
    .returning();
  await db.insert(postTags).values({ postId: post.id, tagId });
  await db
    .insert(postTranslationTags)
    .values({ translationId: translation.id, tagId });
  await db.insert(comments).values({
    postId: post.id,
    authorName: 'Alex',
    passwordHash: 'hash',
    content: 'Hi',
  });
  await db.insert(postImages).values(
    ['ko', 'en'].map((name, index) => ({
      postId: post.id,
      key: `images/${slug}-${name}.png`,
      type: 'content',
      index,
    }))
  );
  await db.insert(referrers).values({ postId: post.id, locale: 'en' });
  return post.id;
}

beforeEach(async () => {
  vi.mocked(deleteR2Objects).mockClear();
  await db.delete(posts);
  await db.delete(tags);
});

it('글을 지우면 두 언어판, 태그 연결, 댓글, 사진이 함께 지워지고 다른 글은 남는다', async () => {
  const [tag] = await db
    .insert(tags)
    .values({ name: 'Seiko', slug: 'seiko' })
    .returning();
  const postId = await addPost('removed', tag.id);
  const otherId = await addPost('kept', tag.id);

  expect(await removePost(postId)).toEqual({ success: true });

  expect(deleteR2Objects).toHaveBeenCalledExactlyOnceWith([
    'images/removed-ko.png',
    'images/removed-en.png',
  ]);
  for (const table of [
    postTranslations,
    postTags,
    comments,
    postImages,
    referrers,
  ]) {
    const rows = await db.select({ postId: table.postId }).from(table);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.postId === otherId)).toBe(true);
  }
  expect(await db.select().from(postTranslationTags)).toHaveLength(1);
  // 태그 자체는 남는다
  expect(await db.select().from(tags)).toHaveLength(1);
});

describe('다른 글이 쓰는 사진', () => {
  const host = 'https://assets.example.com';
  const photoKey = 'images/post-1/image1-1767312000000-ab12cd34.png';
  const img = (src: string) => `<p><img src="${src}" alt=""></p>`;

  type PostFields = Partial<typeof posts.$inferInsert>;

  async function addPlainPost(slug: string, fields: PostFields = {}) {
    const [post] = await db
      .insert(posts)
      .values({ title: slug, slug, ...fields })
      .returning({ id: posts.id });
    return post.id;
  }

  const addImages = (postId: number, keys: string[]) =>
    db
      .insert(postImages)
      .values(
        keys.map((key, index) => ({ postId, key, type: 'content', index }))
      );

  /** 사진을 올린 글을 만들고 지운다. 지운 파일의 key를 돌려준다 */
  async function removeUploader(keys = [photoKey]) {
    const postId = await addPlainPost('uploader', {
      content: keys.map((key) => img(`${host}/${key}`)).join(''),
    });
    await addImages(postId, keys);
    expect(await removePost(postId)).toEqual({ success: true });
    expect(deleteR2Objects).toHaveBeenCalledOnce();
    return vi.mocked(deleteR2Objects).mock.calls[0][0];
  }

  const readRecords = () =>
    db
      .select({ postId: postImages.postId, key: postImages.key })
      .from(postImages)
      .orderBy(postImages.id);

  it.each<[string, PostFields]>([
    [
      '공개 글 본문',
      { content: img(`${host}/${photoKey}`), status: 'published' },
    ],
    ['초안 본문', { content: img(`${host}/${photoKey}`), status: 'draft' }],
    ['마크다운 본문', { content: `![](${host}/${photoKey})` }],
    ['대표 사진', { thumbnailUrl: `${host}/${photoKey}` }],
  ])('%s에서 쓰면 파일을 남기고 기록을 그 글로 옮긴다', async (_, fields) => {
    const userId = await addPlainPost('user', fields);

    expect(await removeUploader()).toEqual([]);

    expect(await readRecords()).toEqual([{ postId: userId, key: photoKey }]);
  });

  it.each(['draft', 'published'] as const)(
    '영어판(%s)에서만 써도 파일을 남기고 기록을 그 글로 옮긴다',
    async (status) => {
      const userId = await addPlainPost('user');
      await db.insert(postTranslations).values({
        postId: userId,
        locale: 'en',
        title: 'User',
        content: img(`${host}/${photoKey}`),
        status,
      });

      expect(await removeUploader()).toEqual([]);

      expect(await readRecords()).toEqual([{ postId: userId, key: photoKey }]);
    }
  );

  // 옛 사진은 올린 파일 이름이 key에 그대로 들어 있다
  const oldKey = 'images/1767312000000-세이코 (1)_50%&앞.png';
  const url = `${host}/${oldKey}`;
  it.each([
    ['그대로', url],
    ['encodeURI', encodeURI(url)],
    [
      '조각마다 encodeURIComponent',
      `${host}/images/${encodeURIComponent(oldKey.slice(7))}`,
    ],
    [
      '소문자 인코딩',
      encodeURI(url).replace(/%[0-9A-F]{2}/g, (c) => c.toLowerCase()),
    ],
    ['HTML 엔티티', url.replace('&', '&amp;')],
    [
      '크기 변환 주소',
      `/_next/image?url=${encodeURIComponent(url)}&amp;w=828&amp;q=75`,
    ],
    [
      '두 번 인코딩한 크기 변환 주소',
      `/_next/image?url=${encodeURIComponent(encodeURI(url))}&w=828&q=75`,
    ],
    [
      'Cloudflare 변환 주소',
      `${host}/cdn-cgi/image/width=800/${encodeURI(oldKey)}`,
    ],
    [
      '다른 도메인과 쿼리',
      `https://old.example.com/${encodeURI(oldKey)}?v=2#a`,
    ],
  ])('주소 모양이 달라도(%s) 쓰는 사진으로 본다', async (_, src) => {
    await addPlainPost('user', { content: img(src) });

    expect(await removeUploader([oldKey])).toEqual([]);
  });

  it.each(photoUses)(
    '글에 저장되는 모양(%s)이면 언제 올린 사진이든 남긴다',
    async (_, toUse) => {
      for (const key of Object.values(keysByAge)) {
        await addPlainPost(key, await toUse(key));
      }

      expect(await removeUploader(Object.values(keysByAge))).toEqual([]);
    }
  );

  it.each(['<p>사진 없음</p>', ''])(
    '영문과 숫자가 없어 가릴 수 없는 사진은 남긴다(본문 "%s")',
    async (content) => {
      await addPlainPost('user', { content });

      expect(await removeUploader(['사진/세이코'])).toEqual([]);
    }
  );

  it('함께 쓰지 않는 사진만 지운다. 이름이 비슷해도 다른 사진이면 지운다', async () => {
    const similar = 'images/post-1/image1-1767312000000-ab12cd35.png';
    const userId = await addPlainPost('user', {
      content: img(`${host}/${photoKey}`),
    });
    await addImages(userId, ['images/post-2/own.png']);

    expect(await removeUploader([similar, photoKey])).toEqual([similar]);

    expect(await readRecords()).toEqual([
      { postId: userId, key: 'images/post-2/own.png' },
      { postId: userId, key: photoKey },
    ]);
  });

  // 2026-08 전에 올린 사진은 key에 시각이 없다. 조각이 짧아 다른 글의 글자에 걸리기 쉽다
  const shortKeys = ['images/post-3/image1.png', 'images/post-3/thumbnail.png'];
  const otherKeys = [
    'images/post-4/image1.png',
    'images/post-4/image3.png',
    'images/post-4/image10.png',
    'images/post-13/image1.png',
    'images/post-30/image1.png',
    'images/post-3/image11.png',
    'images/post-5/image1-1786300000000.png',
    'images/post-5/thumbnail-1786300000000.png',
    'images/post-6/image1-1767312000003-3b12cd34.png',
  ];

  it('시각이 없는 옛 key도 다른 글의 번호나 시각에 걸리지 않고 지워진다', async () => {
    await addPlainPost('other', {
      content: otherKeys.map((key) => img(`${host}/${key}`)).join(''),
      thumbnailUrl: `${host}/images/post-13/thumbnail.png`,
    });

    expect(await removeUploader(shortKeys)).toEqual(shortKeys);
  });

  it.each([
    ['그대로', `${host}/${shortKeys[0]}`],
    [
      '크기 변환 주소',
      `/_next/image?url=${encodeURIComponent(`${host}/${shortKeys[0]}`)}&amp;w=828`,
    ],
  ])('시각이 없는 옛 key도 쓰면(%s) 남긴다', async (_, src) => {
    await addPlainPost('user', { content: img(src) });

    expect(await removeUploader(shortKeys)).toEqual([shortKeys[1]]);
  });

  it('그 글의 영어판에서만 쓰던 사진은 지운다', async () => {
    await addPlainPost('other', { content: '<p>images png</p>' });
    const postId = await addPlainPost('removed');
    await db.insert(postTranslations).values({
      postId,
      locale: 'en',
      title: 'Removed',
      content: img(`${host}/${photoKey}`),
    });
    await addImages(postId, [photoKey]);

    await removePost(postId);

    expect(deleteR2Objects).toHaveBeenCalledExactlyOnceWith([photoKey]);
  });

  it('여러 글이 쓰면 가장 먼저 쓴 글로 옮기고, 마지막 글을 지울 때 파일을 지운다', async () => {
    const content = img(`${host}/${photoKey}`);
    const firstId = await addPlainPost('first', { content });
    const lastId = await addPlainPost('last', { content });

    expect(await removeUploader()).toEqual([]);
    expect(await readRecords()).toEqual([{ postId: firstId, key: photoKey }]);

    await removePost(firstId);
    expect(deleteR2Objects).toHaveBeenLastCalledWith([]);
    expect(await readRecords()).toEqual([{ postId: lastId, key: photoKey }]);

    await removePost(lastId);
    expect(deleteR2Objects).toHaveBeenLastCalledWith([photoKey]);
    expect(await readRecords()).toEqual([]);
  });

  it('사진이 1000장을 넘어도 쓰지 않는 사진을 모두 지운다', async () => {
    const keys = Array.from(
      { length: 1002 },
      (_, i) => `images/post-1/image${i}-1767312000000-${i + 10_000_000}.png`
    );
    await addPlainPost('user', { content: img(`${host}/${keys[500]}`) });

    expect(await removeUploader(keys)).toEqual(
      keys.filter((key) => key !== keys[500])
    );
  });

  it('비교하다 DB가 오류를 내면 글, 기록, 파일을 모두 그대로 둔다', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const postId = await addPlainPost('uploader');
    await addPlainPost('user', { content: img(`${host}/${photoKey}`) });
    await addImages(postId, [photoKey]);

    await db.execute(
      sql`alter table post_translations rename content to broken`
    );
    const result = await removePost(postId);
    await db.execute(
      sql`alter table post_translations rename broken to content`
    );

    expect(result.success).toBe(false);
    expect(deleteR2Objects).not.toHaveBeenCalled();
    expect(await readRecords()).toEqual([{ postId, key: photoKey }]);
    expect(await db.select().from(posts)).toHaveLength(2);
    logged.mockRestore();
  });

  it('없는 글을 지우려 하면 아무것도 바꾸지 않는다', async () => {
    const userId = await addPlainPost('user');
    await addImages(userId, [photoKey]);

    expect((await removePost(userId + 1)).success).toBe(false);

    expect(await readRecords()).toEqual([{ postId: userId, key: photoKey }]);
    expect(
      await db.select({ id: posts.id }).from(posts).where(eq(posts.id, userId))
    ).toHaveLength(1);
  });
});
