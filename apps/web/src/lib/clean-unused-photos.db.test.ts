import { revalidateTag } from 'next/cache';
import { after } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { editPostStatus } from '@/app/admin/posts/_services/edit-post-status';
import { editTranslationStatus } from '@/app/admin/posts/_services/edit-translation-status';
import { savePost } from '@/app/admin/posts/new/_services/save-post';
import { saveTranslation } from '@/app/admin/posts/new/_services/save-translation';
import { db } from '@/db';
import * as imageQueries from '@/db/queries/post-images';
import { postImages, postTranslations, posts } from '@/db/schema';
import { deleteR2Objects } from '@/lib/r2';
import { keysByAge, photoUses } from '@/test/photo-uses';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));
vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('@/lib/r2', () => ({ deleteR2Objects: vi.fn() }));
vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

const host = 'https://assets.example.com';
const makeKey = (name: string) =>
  `images/post-1/image1-1767312000000-${name}.png`;
const img = (key: string) => `<p><img src="${host}/${key}" alt=""></p>`;
const text = '<p>본문</p>';
const unused = makeKey('aaaa1111');
const used = makeKey('bbbb2222');

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

/** 일어난 차례. cache는 글 캐시 비우기, 나머지는 지워 달라고 보낸 key다 */
let events: (string | string[])[] = [];
let failingKeys: string[] = [];
let postId: number;

async function addPost(
  slug: string,
  fields: Partial<typeof posts.$inferInsert> = {}
) {
  const [post] = await db
    .insert(posts)
    .values({ title: slug, slug, content: text, ...fields })
    .returning({ id: posts.id });
  return post.id;
}

const addImage = (ownerId: number, key: string, createdAt = minutesAgo(61)) =>
  db
    .insert(postImages)
    .values({ postId: ownerId, key, type: 'content', index: 1, createdAt });

const readKeys = async () =>
  (
    await db
      .select({ key: postImages.key })
      .from(postImages)
      .orderBy(postImages.id)
  ).map(({ key }) => key);

const save = async (override: Partial<Parameters<typeof savePost>[0]> = {}) => {
  const result = await savePost({
    postId,
    title: '제목',
    slug: 'post',
    content: text,
    categoryId: null,
    seriesId: null,
    intent: 'save',
    ...override,
  });
  expect(result).toMatchObject({ success: true });
};

const saveEnglish = async (
  override: Partial<Parameters<typeof saveTranslation>[0]> = {}
) => {
  const result = await saveTranslation({
    postId,
    title: 'Title',
    content: '<p>Body</p>',
    tagIds: [],
    isSaved: false,
    seen: [],
    intent: 'save',
    ...override,
  });
  expect(result).toMatchObject({ success: true });
};

/** 응답을 보낸 뒤의 일을 모두 돌린다. whileWaiting은 안 쓰는 사진을 찾은 뒤 캐시를 다시 비우기 전에 돈다 */
async function runAfter(whileWaiting?: () => Promise<unknown>) {
  const tasks = vi.mocked(after).mock.calls.map(([task]) => {
    if (typeof task !== 'function') throw new Error('함수를 넘겨야 한다');
    return task;
  });
  vi.mocked(after).mockClear();
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  const done = Promise.all(tasks.map((task) => task()));
  while (vi.getTimerCount() < tasks.length) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  await whileWaiting?.();
  await vi.advanceTimersByTimeAsync(5_000);
  await done;
  vi.useRealTimers();
}

const deletedKeys = () => events.filter((event) => event !== 'cache').flat();

beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(after).mockClear();
  events = [];
  failingKeys = [];
  vi.mocked(revalidateTag).mockImplementation((tag) => {
    if (tag === 'posts') events.push('cache');
  });
  vi.mocked(deleteR2Objects).mockImplementation(async (keys) => {
    events.push(keys);
    return keys.filter((key) => failingKeys.includes(key));
  });
  await db.delete(posts);
  postId = await addPost('post', { status: 'published' });
  await addImage(postId, unused);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('지우는 때', () => {
  const addEnglish = (status: 'draft' | 'published') =>
    db
      .insert(postTranslations)
      .values({ postId, locale: 'en', title: 'Title', status });
  const draft = () => db.update(posts).set({ status: 'draft' });

  it.each<[string, () => Promise<unknown>]>([
    ['초안을 발행', () => draft().then(() => save({ intent: 'publish' }))],
    [
      '새 글을 바로 발행',
      () => save({ postId: null, slug: 'new', intent: 'publish' }),
    ],
    ['공개된 글을 직접 저장', () => save({ isManual: true })],
    [
      '목록에서 한국어판 공개',
      () => draft().then(() => editPostStatus(postId, 'published')),
    ],
    ['영어판을 바로 발행', () => saveEnglish({ intent: 'publish' })],
    [
      '목록에서 영어판 공개',
      () =>
        addEnglish('draft').then(() =>
          editTranslationStatus(postId, 'published')
        ),
    ],
  ])('%s하면 안 쓰는 사진의 파일과 기록을 지운다', async (_, act) => {
    await act();
    // 응답을 보내기 전에는 지우지 않는다
    expect(events).toEqual(['cache']);

    await runAfter();

    expect(deletedKeys()).toEqual([unused]);
    expect(await readKeys()).toEqual([]);
  });

  it('공개된 영어판을 직접 저장할 때만 지우고, 자동 저장할 때는 지우지 않는다', async () => {
    await saveEnglish({ intent: 'publish' });
    vi.mocked(after).mockClear();
    const [english] = await db.select().from(postTranslations);
    const seen = [(await readEnglishVersion())!];

    await saveEnglish({ isSaved: true, seen });
    expect(after).not.toHaveBeenCalled();
    expect(english.status).toBe('published');

    await saveEnglish({ isSaved: true, seen, isManual: true });
    await runAfter();
    expect(deletedKeys()).toEqual([unused]);
  });

  it.each<[string, () => Promise<unknown>]>([
    ['공개된 글을 자동 저장', () => save()],
    ['초안을 자동 저장', () => draft().then(() => save())],
    ['초안을 임시저장', () => draft().then(() => save({ isManual: true }))],
    [
      '새 글을 임시저장',
      () => save({ postId: null, slug: 'new', isManual: true }),
    ],
    ['영어판을 임시저장', () => saveEnglish({ isManual: true })],
    ['한국어판을 내림', () => editPostStatus(postId, 'draft')],
    [
      '영어판을 내림',
      () =>
        addEnglish('published').then(() =>
          editTranslationStatus(postId, 'draft')
        ),
    ],
  ])('%s할 때는 지우지 않는다', async (_, act) => {
    await act();
    await runAfter();

    expect(deletedKeys()).toEqual([]);
    expect(await readKeys()).toEqual([unused]);
  });
});

async function readEnglishVersion() {
  const { selectEnglishVersion } =
    await import('@/db/queries/post-translations');
  return (await selectEnglishVersion(postId))?.english?.version;
}

describe('지우는 사진', () => {
  const clean = async () => {
    await save({ isManual: true });
    await runAfter();
  };

  it.each<[string, () => Promise<unknown>]>([
    ['다른 글의 본문', () => addPost('b', { content: img(used) })],
    [
      '다른 글의 초안',
      () => addPost('b', { content: img(used), status: 'draft' }),
    ],
    [
      '다른 글의 대표 사진',
      () => addPost('b', { thumbnailUrl: `${host}/${used}` }),
    ],
    [
      '같은 글의 영어 초안',
      () =>
        db.insert(postTranslations).values({
          postId,
          locale: 'en',
          title: 'Title',
          content: img(used),
        }),
    ],
  ])('%s에서 쓰는 사진은 남긴다', async (_, use) => {
    await addImage(postId, used);
    await use();

    await clean();

    expect(deletedKeys()).toEqual([unused]);
    expect(await readKeys()).toEqual([used]);
  });

  it.each(photoUses)(
    '글에 저장되는 모양(%s)이면 언제 올린 사진이든 남긴다',
    async (_, toUse) => {
      const keys = Object.values(keysByAge);
      for (const key of keys) {
        await addImage(postId, key);
        await addPost(key, await toUse(key));
      }

      await clean();

      expect(deletedKeys()).toEqual([unused]);
      expect(await readKeys()).toEqual(keys);
    }
  );

  it.each(photoUses)(
    '올린 글이 쓰는 사진도 저장되는 모양(%s)과 관계없이 남긴다',
    async (_, toUse) => {
      const keys = Object.values(keysByAge);
      for (const key of keys) {
        await addImage(await addPost(key, await toUse(key)), key);
      }

      await clean();

      expect(deletedKeys()).toEqual([unused]);
    }
  );

  it('시각이 없는 옛 사진도 안 쓰면 지운다. 다른 사진의 번호나 시각에 걸리지 않는다', async () => {
    const old = ['images/post-3/image1.jpg', 'images/post-3/thumbnail.jpg'];
    for (const key of old) await addImage(postId, key);
    await addPost('b', {
      content: [
        'images/post-3/image10.jpg',
        'images/post-13/image1.jpg',
        'images/post-4/image3-1786300000000.jpg',
        'images/post-6/image1-1767312000003-3b12cd34.jpg',
      ]
        .map(img)
        .join(''),
      thumbnailUrl: `${host}/images/post-13/thumbnail.jpg`,
    });

    await clean();

    expect(deletedKeys()).toEqual([unused, ...old]);
  });

  it('다른 글에 올린 사진도 안 쓰면 지운다', async () => {
    const other = makeKey('cccc3333');
    await addImage(await addPost('b', { status: 'draft' }), other);

    await clean();

    expect(deletedKeys()).toEqual([unused, other]);
    expect(await readKeys()).toEqual([]);
  });

  it('올린 지 1시간이 안 된 사진은 남기고, 지나면 지운다', async () => {
    const recent = makeKey('dddd4444');
    await addImage(postId, recent, minutesAgo(58));
    await clean();
    expect(await readKeys()).toEqual([recent]);

    await db.update(postImages).set({ createdAt: minutesAgo(61) });
    await clean();
    expect(await readKeys()).toEqual([]);
  });

  it('한 번도 저장하지 않은 제목 없는 새 글에 올린 사진은 오래돼도 남기고, 저장한 뒤에는 지운다', async () => {
    const draftId = await addPost('draft-1', { title: '', content: '' });
    await addImage(draftId, used, minutesAgo(600));
    await clean();
    expect(await readKeys()).toEqual([used]);

    await save({ postId: draftId, slug: 'draft-1' });
    await clean();
    expect(await readKeys()).toEqual([]);
  });

  it('영문과 숫자가 없어 가릴 수 없는 사진은 남긴다', async () => {
    await addImage(postId, '사진/세이코');

    await clean();

    expect(await readKeys()).toEqual(['사진/세이코']);
  });
});

describe('지우는 차례와 실패', () => {
  it('캐시를 한 번 더 비운 다음에 파일을 지우고, 몇 장인지 로그에 남긴다', async () => {
    await addImage(postId, used);
    failingKeys = [used];
    await save({ isManual: true });
    await runAfter();

    expect(events).toEqual(['cache', 'cache', [unused, used]]);
    expect(console.info).toHaveBeenCalledWith(
      '[clean-photos]',
      '안 쓰는 사진 1장을 지웠고 1장은 지우지 못했습니다',
      { deleted: [unused], failed: [used] }
    );
  });

  it('지우지 못한 파일은 기록을 남겨 다음에 다시 지운다', async () => {
    failingKeys = [unused];
    await save({ isManual: true });
    await runAfter();
    expect(await readKeys()).toEqual([unused]);

    failingKeys = [];
    await save({ isManual: true });
    await runAfter();
    expect(deletedKeys()).toEqual([unused, unused]);
    expect(await readKeys()).toEqual([]);
  });

  it('기다리는 사이 어느 글이 다시 쓰면 지우지 않는다', async () => {
    await save({ isManual: true });
    await runAfter(() => addPost('b', { content: img(unused) }));

    expect(deletedKeys()).toEqual([]);
    expect(await readKeys()).toEqual([unused]);
  });

  it('기다리는 사이 안 쓰게 된 사진은 캐시에 남았을 수 있어 다음에 지운다', async () => {
    await addImage(postId, used);
    const otherId = await addPost('b', { content: img(used) });
    await save({ isManual: true });
    await runAfter(() =>
      db.update(posts).set({ content: text }).where(eq(posts.id, otherId))
    );

    expect(deletedKeys()).toEqual([unused]);
    expect(await readKeys()).toEqual([used]);
  });

  it('겹쳐 돌아도 모두 끝나고 기록이 남지 않는다', async () => {
    await save({ isManual: true });
    await save({ isManual: true });
    await runAfter();

    expect(new Set(deletedKeys())).toEqual(new Set([unused]));
    expect(await readKeys()).toEqual([]);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('처음 찾지 못하면 캐시만 다시 비우고 지우지 않는다', async () => {
    vi.spyOn(imageQueries, 'selectUnusedImages').mockRejectedValueOnce(
      new Error('DB 오류')
    );
    await save({ isManual: true });
    await runAfter();

    expect(events).toEqual(['cache', 'cache']);
    expect(console.error).toHaveBeenCalled();
  });

  it.each(['찾을 때', '지우기 직전에 확인할 때'])(
    '%s DB가 오류를 내면 하나도 지우지 않는다',
    async (when) => {
      await addImage(postId, used);
      await addPost('b', { content: img(used) });
      const rename = (from: string, to: string) =>
        db.execute(
          sql.raw(`alter table post_translations rename ${from} to ${to}`)
        );
      const breakDb = () => rename('content', 'broken');
      await save({ isManual: true });

      if (when === '찾을 때') {
        await breakDb();
        await runAfter();
      } else {
        await runAfter(breakDb);
      }
      await rename('broken', 'content');

      expect(deletedKeys()).toEqual([]);
      expect(await readKeys()).toEqual([unused, used]);
      expect(console.error).toHaveBeenCalledOnce();
    }
  );

  it('지우기 직전의 확인이 실패하면 지우지 않는다', async () => {
    await save({ isManual: true });
    await runAfter(async () => {
      vi.spyOn(imageQueries, 'selectUnusedImages').mockRejectedValueOnce(
        new Error('DB 오류')
      );
    });

    expect(deletedKeys()).toEqual([]);
    expect(await readKeys()).toEqual([unused]);
    expect(console.error).toHaveBeenCalled();
  });
});
