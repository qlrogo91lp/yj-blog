import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { removePost } from '@/app/admin/posts/_services/remove-post';
import { uploadImage } from '@/app/admin/posts/images/upload-image';
import { db } from '@/db';
import { postImages, posts } from '@/db/schema';
import { savePost } from './save-post';

/** 가짜 저장소에 있는 파일. 올리면 늘고 지우면 준다 */
const files = vi.hoisted(() => {
  // r2.ts가 불러올 때 읽으므로 import보다 먼저 채운다
  process.env.R2_BUCKET_NAME = 'test-bucket';
  process.env.R2_PUBLIC_URL = 'https://assets.example.com';
  return new Set<string>();
});

vi.mock('@aws-sdk/client-s3', () => {
  class PutObjectCommand {
    constructor(private input: { Key: string }) {}
    run = () => {
      files.add(this.input.Key);
      return {};
    };
  }
  class DeleteObjectsCommand {
    constructor(private input: { Delete: { Objects: { Key: string }[] } }) {}
    run = () => {
      this.input.Delete.Objects.forEach(({ Key }) => files.delete(Key));
      return {};
    };
  }
  class S3Client {
    send = async (command: PutObjectCommand | DeleteObjectsCommand) =>
      command.run();
  }
  return { S3Client, PutObjectCommand, DeleteObjectsCommand };
});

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

const img = (url: string) => `<p><img src="${url}" alt=""></p>`;
const emptied = '<p></p>';

async function upload(postId: number | null) {
  const formData = new FormData();
  formData.append('file', new File(['photo'], 'a.png', { type: 'image/png' }));
  const result = await uploadImage(formData, postId);
  if (result.error !== undefined) throw new Error(result.error);
  // 올린 지 오래된 사진도 저장할 때 지우지 않는지 본다
  await db.update(postImages).set({ createdAt: new Date('2026-01-01') });
  return { ...result, key: new URL(result.url).pathname.slice(1) };
}

/** 초안을 만든다. 새 글 두 개를 업로드로 만들면 같은 순간에 slug가 겹칠 수 있다 */
async function addDraft(slug: string) {
  const [post] = await db
    .insert(posts)
    .values({ title: slug, slug })
    .returning({ id: posts.id });
  return post.id;
}

async function save(
  postId: number,
  content: string,
  override: { thumbnailUrl?: string; intent?: 'save' | 'publish' } = {}
) {
  const result = await savePost({
    postId,
    title: '제목',
    slug: `post-${postId}`,
    content,
    categoryId: null,
    seriesId: null,
    intent: 'save',
    ...override,
  });
  expect(result).toMatchObject({ success: true });
}

const readRecords = async (postId: number) =>
  (
    await db
      .select({ key: postImages.key })
      .from(postImages)
      .where(eq(postImages.postId, postId))
      .orderBy(postImages.id)
  ).map(({ key }) => key);

beforeEach(async () => {
  files.clear();
  await db.delete(posts);
});

describe.each(['새 글', '초안', '공개 글'])('%s을 저장할 때', (kind) => {
  /** 사진 한 장을 올린 글. 새 글은 한 번도 저장하지 않았고, 나머지는 사진을 넣어 저장했다 */
  async function addPostWithPhoto() {
    const photo = await upload(null);
    if (kind !== '새 글') {
      await save(photo.postId, img(photo.url), {
        intent: kind === '공개 글' ? 'publish' : 'save',
      });
    }
    return photo;
  }

  it('본문을 비우거나 사진을 잘라낸 채 저장해도 파일과 기록이 남는다', async () => {
    const { postId, key, url } = await addPostWithPhoto();

    await save(postId, emptied);
    expect([...files]).toEqual([key]);
    expect(await readRecords(postId)).toEqual([key]);

    await save(postId, img(url));
    expect([...files]).toEqual([key]);
    expect(await readRecords(postId)).toEqual([key]);
  });

  it('사진을 바꿔 저장하고 되돌려 저장해도 두 사진이 모두 남는다', async () => {
    const old = await addPostWithPhoto();
    const { postId } = old;
    const next = await upload(postId);

    await save(postId, img(next.url));
    await save(postId, img(old.url));

    expect([...files]).toEqual([old.key, next.key]);
    expect(await readRecords(postId)).toEqual([old.key, next.key]);
  });

  it('대표 사진을 빼고 저장해도 파일과 기록이 남는다', async () => {
    const { postId, key, url } = await addPostWithPhoto();
    const thumbnail = await upload(postId);
    await save(postId, img(url), { thumbnailUrl: thumbnail.url });

    await save(postId, img(url));

    expect([...files]).toEqual([key, thumbnail.key]);
    expect(await readRecords(postId)).toEqual([key, thumbnail.key]);
  });

  it('사진을 빼고 발행해도 파일과 기록이 남는다', async () => {
    const { postId, key } = await addPostWithPhoto();

    await save(postId, emptied, { intent: 'publish' });

    expect([...files]).toEqual([key]);
    expect(await readRecords(postId)).toEqual([key]);
  });
});

it('다른 글이 함께 쓰는 사진은 어느 글에서 빼고 저장해도 남는다', async () => {
  const shared = await upload(await addDraft('shared'));
  const other = await upload(await addDraft('other'));
  await save(shared.postId, img(shared.url));
  await save(other.postId, img(shared.url) + img(other.url));

  await save(other.postId, img(other.url));
  await save(other.postId, img(shared.url));
  await save(shared.postId, emptied);

  expect([...files]).toEqual([shared.key, other.key]);
});

it('글을 지우면 전에 뺀 사진까지 지우고 다른 글의 사진은 남긴다', async () => {
  const other = await upload(await addDraft('other'));
  const postId = await addDraft('removed');
  const removed = await upload(postId);
  const current = await upload(postId);
  const thumbnail = await upload(postId);
  await save(postId, img(removed.url), { thumbnailUrl: thumbnail.url });
  await save(postId, img(current.url));
  expect(files.size).toBe(4);

  expect(await removePost(postId)).toEqual({ success: true });

  expect([...files]).toEqual([other.key]);
  expect(await readRecords(postId)).toEqual([]);
  expect(await readRecords(other.postId)).toEqual([other.key]);
});

it('올린 글을 지워도 다른 글이 쓰는 사진은 남고, 그 글까지 지우면 지워진다', async () => {
  const uploaderId = await addDraft('uploader');
  const shared = await upload(uploaderId);
  const own = await upload(uploaderId);
  await save(uploaderId, img(shared.url) + img(own.url));
  const userId = await addDraft('user');
  await save(userId, emptied, { thumbnailUrl: shared.url });

  expect(await removePost(uploaderId)).toEqual({ success: true });
  expect([...files]).toEqual([shared.key]);
  expect(await readRecords(userId)).toEqual([shared.key]);

  expect(await removePost(userId)).toEqual({ success: true });
  expect(files.size).toBe(0);
});
