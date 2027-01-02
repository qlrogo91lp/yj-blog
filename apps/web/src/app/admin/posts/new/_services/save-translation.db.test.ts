import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import {
  insertTranslationDraft,
  updateTranslationDraft,
} from '@/db/queries/bot-translations';
import {
  deleteTranslation,
  selectEnglishVersion,
  updateTranslationStatus,
} from '@/db/queries/post-translations';
import { deleteTag } from '@/db/queries/tags';
import { postTranslations, posts, tags } from '@/db/schema';
import { getContentKey } from '@/lib/content-key';
import { editTranslationStatus } from '../../_services/edit-translation-status';
import { saveTranslation } from './save-translation';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));
vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

let postId: number;
let tagIds: number[];

type Input = Parameters<typeof saveTranslation>[0];
const content = {
  title: 'Title',
  content: '<p>Body</p>',
  excerpt: '',
  metaTitle: '',
};
const save = (override: Partial<Input> = {}) =>
  saveTranslation({
    postId,
    ...content,
    tagIds: [],
    isSaved: false,
    seen: [],
    intent: 'save',
    ...override,
  });

/** 처음 저장하고, 화면이 다음 저장에 함께 보낼 값을 돌려준다 */
const create = async (override: Partial<Input> = {}) => {
  const result = await save(override);
  if (!result.success) throw new Error(result.error);
  return { isSaved: true, seen: result.seen };
};

const readEnglish = async () => (await selectEnglishVersion(postId))?.english;
const readPost = async () =>
  (await db.select().from(posts).where(eq(posts.id, postId)))[0];

/** Writer가 API로 읽고 고친다 */
const writeByBot = async (
  values: Parameters<typeof updateTranslationDraft>[2],
  tagNames?: string[]
) => {
  const saved = await updateTranslationDraft(
    postId,
    (await readEnglish())!.version,
    values,
    tagNames
  );
  if (!saved) throw new Error('봇 저장 실패');
};

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(tags);
  [{ id: postId }] = await db
    .insert(posts)
    .values({ title: '제목', slug: 'post', content: '본문' })
    .returning();
  tagIds = (
    await db
      .insert(tags)
      .values(['a', 'b'].map((name) => ({ name, slug: name })))
      .returning()
  ).map(({ id }) => id);
});

describe('saveTranslation', () => {
  it('처음 저장하면 초안을 만들고 한국어판은 그대로 둔다', async () => {
    const before = await readPost();

    expect(await save({ tagIds })).toMatchObject({
      success: true,
      postId,
      slug: 'post',
      status: 'draft',
      publishedAt: null,
    });

    const english = await readEnglish();
    expect(english).toMatchObject({
      title: 'Title',
      content: '<p>Body</p>',
      contentFormat: 'html',
      excerpt: null,
      metaTitle: null,
    });
    expect(english?.tagIds.sort()).toEqual(tagIds);
    expect(await readPost()).toEqual(before);
  });

  it('이어서 저장하면 같은 영어판을 고치고 한국어판은 그대로 둔다', async () => {
    const known = await create({ tagIds });
    const before = await readPost();

    const result = await save({ ...known, title: 'New', tagIds: [tagIds[1]] });

    expect(result.success).toBe(true);
    expect(await readEnglish()).toMatchObject({
      title: 'New',
      tagIds: [tagIds[1]],
    });
    expect(await db.select().from(postTranslations)).toHaveLength(1);
    expect(await readPost()).toEqual(before);
  });

  it('저장은 지금 발행 상태를 유지하고, 다시 발행해도 처음 날짜를 쓴다', async () => {
    let known = await create();
    const published = await save({ ...known, intent: 'publish' });
    if (!published.success) throw new Error(published.error);
    expect(published.status).toBe('published');
    expect(published.publishedAt).toBeInstanceOf(Date);
    known = { isSaved: true, seen: published.seen };

    expect(await save({ ...known, title: 'Edit' })).toMatchObject({
      status: 'published',
      publishedAt: published.publishedAt,
    });

    // 다른 탭에서 내려도 저장만으로 다시 공개하지 않는다
    await updateTranslationStatus(postId, 'draft');
    known = { isSaved: true, seen: [getContentKey((await readEnglish())!)] };
    expect(await save(known)).toMatchObject({
      status: 'draft',
      publishedAt: published.publishedAt,
    });
    known = { isSaved: true, seen: [getContentKey((await readEnglish())!)] };
    expect(await save({ ...known, intent: 'publish' })).toMatchObject({
      status: 'published',
      publishedAt: published.publishedAt,
    });
  });

  it('처음부터 바로 발행할 수 있다', async () => {
    expect(await save({ intent: 'publish' })).toMatchObject({
      status: 'published',
      publishedAt: expect.any(Date),
    });
    expect(await readEnglish()).toMatchObject({ status: 'published' });
  });

  it('Writer가 고친 뒤에는 덮어쓰지 않고 Writer의 글을 돌려준다', async () => {
    const known = await create({ tagIds });
    await writeByBot({ content: '<p>By Writer</p>' }, ['a', 'c']);
    const before = await readEnglish();

    const result = await save({ ...known, content: '<p>Mine</p>' });

    expect(result).toMatchObject({
      success: false,
      error: '영어판이 다른 곳에서 바뀌어 저장하지 않았습니다',
      conflict: {
        title: 'Title',
        content: '<p>By Writer</p>',
        tagIds: before?.tagIds,
        status: 'draft',
      },
    });
    expect(await readEnglish()).toEqual(before);

    // 그 글을 보고 "내 글로 저장"을 고른 경우
    if (result.success || !result.conflict) throw new Error('겹치지 않음');
    const kept = await save({
      ...known,
      content: '<p>Mine</p>',
      seen: [...known.seen, ...result.conflict.seen],
    });
    expect(kept.success).toBe(true);
    expect((await readEnglish())?.content).toBe('<p>Mine</p>');
  });

  it('Writer가 태그만 바꿔도 덮어쓰지 않는다', async () => {
    const known = await create({ tagIds });
    await writeByBot({}, ['c']);

    expect(await save({ ...known, tagIds })).toMatchObject({
      success: false,
      conflict: { title: 'Title' },
    });
  });

  it('상태만 바뀌었거나 태그가 지워진 것은 겹친 것으로 보지 않는다', async () => {
    let known = await create({ tagIds });
    await updateTranslationStatus(postId, 'published');
    const saved = await save({ ...known, title: 'Edit', tagIds });
    expect(saved).toMatchObject({ success: true, status: 'published' });
    if (!saved.success) return;

    known = { isSaved: true, seen: saved.seen };
    await deleteTag(tagIds[0]);
    expect(await save({ ...known, tagIds: [tagIds[1]] })).toMatchObject({
      success: true,
    });
  });

  it('다른 곳에서 바뀐 뒤 상태를 바꿔도 그 내용을 아는 것으로 보지 않는다', async () => {
    const known = await create();
    await writeByBot({ content: '<p>By Writer</p>' });
    await editTranslationStatus(postId, 'published');

    expect(await save(known)).toMatchObject({
      success: false,
      conflict: { content: '<p>By Writer</p>', status: 'published' },
    });
  });

  it('답이 끊긴 저장을 다시 보내거나 이어 써서 보내도 저장한다', async () => {
    // 첫 저장이 서버에는 됐지만 화면은 답을 받지 못했다
    await save();
    expect(await save()).toMatchObject({ success: true });

    const sentKey = getContentKey({ ...content, tagIds: [] });
    expect(await save({ title: 'More', seen: [sentKey] })).toMatchObject({
      success: true,
    });
    expect((await readEnglish())?.title).toBe('More');
    expect(await db.select().from(postTranslations)).toHaveLength(1);
  });

  it('아직 저장하지 않은 화면도 그 사이 Writer가 만든 영어판을 덮어쓰지 않는다', async () => {
    await insertTranslationDraft(
      postId,
      { title: 'By Writer', content: '<p>W</p>', contentFormat: 'html' },
      []
    );

    expect(await save()).toMatchObject({
      success: false,
      conflict: { title: 'By Writer' },
    });
    expect((await readEnglish())?.title).toBe('By Writer');
  });

  it('다른 곳에서 지운 영어판을 다시 만들지 않는다', async () => {
    const known = await create();
    await deleteTranslation(postId, (await readEnglish())!.version);

    expect(await save(known)).toEqual({
      success: false,
      error: '영어판을 찾을 수 없습니다. 다른 곳에서 지웠을 수 있습니다',
    });
    expect(await readEnglish()).toBeNull();
  });

  it('저장하는 사이 Writer가 고치면 덮어쓰지 않는다', async () => {
    const known = await create();
    const execute = db.execute.bind(db);
    const spy = vi
      .spyOn(db, 'execute')
      .mockImplementationOnce(((query: Parameters<typeof execute>[0]) =>
        writeByBot({ title: 'By Writer' }).then(() =>
          execute(query)
        )) as typeof db.execute);

    // 읽은 뒤 저장하기 직전에 끼어든다
    const result = await save({ ...known, title: 'Mine' });
    spy.mockRestore();

    expect(result).toMatchObject({
      success: false,
      conflict: { title: 'By Writer' },
    });
    expect((await readEnglish())?.title).toBe('By Writer');
  });

  it('제목이나 본문이 비었거나 너무 길면, 또는 글이 없으면 저장하지 않는다', async () => {
    expect(await save({ title: '' })).toEqual({
      success: false,
      error: '제목을 입력해주세요',
    });
    expect(await save({ content: '' })).toEqual({
      success: false,
      error: '내용을 입력해주세요',
    });
    expect((await save({ title: 'a'.repeat(201) })).success).toBe(false);
    expect(await readEnglish()).toBeNull();
    expect(await save({ postId: postId + 1 })).toEqual({
      success: false,
      error: '글을 찾을 수 없습니다',
    });
  });

  it('없는 태그가 있으면 아무것도 바꾸지 않는다', async () => {
    const known = await create();
    expect(await save({ ...known, title: 'New', tagIds: [999999] })).toEqual({
      success: false,
      error: '저장에 실패했습니다',
    });
    expect((await readEnglish())?.title).toBe('Title');
  });
});
