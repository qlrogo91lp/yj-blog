import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { savePost } from '@/app/admin/posts/new/_services/save-post';
import { db } from '@/db';
import { postImages, postTranslations, posts } from '@/db/schema';
import { cleanupOrphanImages } from './cleanup-post-images';
import { deleteR2Objects } from './r2';

const publicUrl = 'https://assets.example.com';
const r2State = vi.hoisted(() => ({ publicUrl: '' }));

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/r2', () => ({
  deleteR2Objects: vi.fn(async () => undefined),
  get r2PublicUrl() {
    return r2State.publicUrl;
  },
}));

vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

const img = (key: string) => `<p><img src="${publicUrl}/${key}" alt=""></p>`;

let postId: number;

/** 사진 기록을 남긴다. 따로 주지 않으면 올린 지 이틀 된 사진이다. */
async function addImage(key: string, uploadedAgo = '2 days') {
  await db.execute(sql`
    insert into post_images (post_id, key, type, index, created_at)
    values (${postId}, ${key}, 'content', 1, now() - ${uploadedAgo}::interval)
  `);
}

const saveKorean = (content: string, thumbnailUrl: string | null = null) =>
  savePost({
    postId,
    title: '제목',
    slug: 'post',
    content,
    thumbnailUrl,
    categoryId: null,
    seriesId: null,
    status: 'published',
  });

/** 영어판을 저장하고 정리한다. 영어판 편집 화면이 생기면 이 순서로 부른다. */
async function saveEnglish(content: string) {
  await db
    .insert(postTranslations)
    .values({ postId, locale: 'en', title: 'Title', content })
    .onConflictDoUpdate({
      target: [postTranslations.postId, postTranslations.locale],
      set: { content },
    });
  await cleanupOrphanImages(postId);
}

const readKeys = async () =>
  (await db.select().from(postImages)).map((row) => row.key).sort();

beforeEach(async () => {
  r2State.publicUrl = publicUrl;
  vi.mocked(deleteR2Objects).mockReset();
  await db.delete(posts);
  const [post] = await db
    .insert(posts)
    .values({ title: '제목', slug: 'post', status: 'published' })
    .returning();
  postId = post.id;
});

describe('쓰는 사진은 지우지 않는다', () => {
  afterEach(() => {
    expect(deleteR2Objects).not.toHaveBeenCalled();
  });

  it('영어판 본문에만 있는 사진은 한국어판을 저장해도 남는다', async () => {
    await saveEnglish(img('images/en.png'));
    await addImage('images/en.png');

    expect((await saveKorean('<p>본문</p>')).success).toBe(true);

    expect(await readKeys()).toEqual(['images/en.png']);
  });

  it('한국어판 본문에만 있는 사진은 영어판을 저장해도 남는다', async () => {
    await saveKorean(img('images/ko.png'));
    await addImage('images/ko.png');

    await saveEnglish('<p>body</p>');

    expect(await readKeys()).toEqual(['images/ko.png']);
  });

  it('썸네일로만 쓰는 사진은 어느 언어판을 저장해도 남는다', async () => {
    await addImage('images/thumb.png');

    await saveKorean('<p>본문</p>', `${publicUrl}/images/thumb.png`);
    await saveEnglish('<p>body</p>');

    expect(await readKeys()).toEqual(['images/thumb.png']);
  });

  it('올린 지 얼마 안 된 사진은 아직 쓰지 않아도 남는다', async () => {
    await addImage('images/just-now.png', '0 seconds');
    await addImage('images/today.png', '23 hours');

    await saveKorean('<p>본문</p>');
    await saveEnglish('<p>body</p>');

    expect(await readKeys()).toEqual([
      'images/just-now.png',
      'images/today.png',
    ]);
  });

  it('img가 아닌 링크나 Markdown으로 쓴 사진도 쓰는 사진으로 본다', async () => {
    await addImage('images/link.png');
    await addImage('images/markdown.png');

    await saveEnglish(
      `<a href="${publicUrl}/images/link.png">photo</a> ![](${publicUrl}/images/markdown.png)`
    );

    expect(await readKeys()).toEqual([
      'images/link.png',
      'images/markdown.png',
    ]);
  });

  it('다른 글이 쓰는 사진도 남는다', async () => {
    await addImage('images/shared.png');
    await db.insert(posts).values({
      title: '다른 글',
      slug: 'other',
      content: img('images/shared.png'),
    });

    await saveKorean('<p>본문</p>');

    expect(await readKeys()).toEqual(['images/shared.png']);
  });

  it('다른 글의 영어판만 쓰는 사진도 남는다', async () => {
    await addImage('images/shared.png');
    const [other] = await db
      .insert(posts)
      .values({ title: '다른 글', slug: 'other', content: '<p>본문</p>' })
      .returning();
    await db.insert(postTranslations).values({
      postId: other.id,
      locale: 'en',
      title: 'Other',
      content: img('images/shared.png'),
    });

    await saveKorean('<p>본문</p>');
    await saveEnglish('<p>body</p>');

    expect(await readKeys()).toEqual(['images/shared.png']);
  });

  it('영어판을 읽지 못하면 아무것도 지우지 않고 저장은 성공한다', async () => {
    await addImage('images/unused.png');
    await db.execute(sql`alter table post_translations rename to hidden`);

    const result = await saveKorean('<p>본문</p>');
    await db.execute(sql`alter table hidden rename to post_translations`);

    expect(result.success).toBe(true);
    expect(await readKeys()).toEqual(['images/unused.png']);
  });

  it('R2 주소 설정이 없으면 정리를 건너뛴다', async () => {
    r2State.publicUrl = '';
    await addImage('images/unused.png');

    await saveKorean('<p>본문</p>');

    expect(await readKeys()).toEqual(['images/unused.png']);
  });

  it('다른 글의 안 쓰는 사진은 이 글을 저장할 때 건드리지 않는다', async () => {
    await addImage('images/unused.png');
    const [other] = await db
      .insert(posts)
      .values({ title: '다른 글', slug: 'other' })
      .returning();

    await cleanupOrphanImages(other.id);

    expect(await readKeys()).toEqual(['images/unused.png']);
  });
});

describe('안 쓰는 사진을 지운다', () => {
  it('어느 언어판에서도 쓰지 않는 오래된 사진만 R2와 DB에서 지운다', async () => {
    await saveEnglish(img('images/en.png'));
    await addImage('images/en.png');
    await addImage('images/ko.png');
    await addImage('images/unused.png');

    await saveKorean(img('images/ko.png'));

    expect(deleteR2Objects).toHaveBeenCalledExactlyOnceWith([
      'images/unused.png',
    ]);
    expect(await readKeys()).toEqual(['images/en.png', 'images/ko.png']);
  });

  it('썸네일이 없는 글에서도 지운다', async () => {
    await addImage('images/unused.png');

    await saveEnglish('<p>body</p>');

    expect(await readKeys()).toEqual([]);
  });

  it('새 글을 처음 저장할 때도 다른 글의 사진은 건드리지 않는다', async () => {
    await addImage('images/unused.png');

    const result = await savePost({
      title: '새 글',
      slug: 'new',
      content: '<p>본문</p>',
      categoryId: null,
      seriesId: null,
      status: 'draft',
    });

    expect(result.success).toBe(true);
    expect(await readKeys()).toEqual(['images/unused.png']);
  });

  it('R2에서 지우지 못하면 기록을 남겨 다음 저장 때 다시 지운다', async () => {
    await addImage('images/unused.png');
    vi.mocked(deleteR2Objects).mockRejectedValueOnce(new Error('R2 오류'));

    expect((await saveKorean('<p>본문</p>')).success).toBe(true);
    expect(await readKeys()).toEqual(['images/unused.png']);

    await saveKorean('<p>본문</p>');
    expect(await readKeys()).toEqual([]);
    expect(
      await db.select().from(posts).where(eq(posts.id, postId))
    ).toHaveLength(1);
  });
});
