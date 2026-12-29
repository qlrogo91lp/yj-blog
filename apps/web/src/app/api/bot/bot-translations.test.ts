// @vitest-environment node
import { revalidateTag } from 'next/cache';
import { NextRequest } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { savePost } from '@/app/admin/posts/new/_services/save-post';
import { db } from '@/db';
import {
  postImages,
  postTags,
  postTranslations,
  posts,
  tags,
} from '@/db/schema';
import { deleteR2Objects } from '@/lib/r2';
import { GET as getPost } from './posts/[id]/route';
import { GET, PATCH, POST } from './posts/[id]/translations/en/route';
import { GET as getPosts } from './posts/route';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/r2', () => ({
  r2: { send: vi.fn(async () => ({})) },
  r2Bucket: 'test-bucket',
  r2PublicUrl: 'https://assets.example.com',
  deleteR2Objects: vi.fn(async () => undefined),
}));

vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

const key = 'test-bot-key-0123456789-abcdefghijklmnop';

const input = {
  title: 'Seiko SNE597 Review',
  content: '## Key specs\n\n**41mm**',
  contentFormat: 'markdown',
  excerpt: 'A solar dive watch.',
  metaTitle: 'Seiko SNE597',
  tags: ['Seiko', 'Dive watch'],
};

let postId: number;

function call(
  handler: typeof GET,
  method: string,
  id: number | string,
  body?: unknown,
  authorization = `Bearer ${key}`
) {
  return handler(
    new NextRequest(`https://yjlogs.com/api/bot/posts/${id}/translations/en`, {
      method,
      headers: { authorization },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: String(id) }) }
  );
}

const create = (body: unknown = input, id: number | string = postId) =>
  call(POST, 'POST', id, body);
const patch = (body: unknown, id: number | string = postId) =>
  call(PATCH, 'PATCH', id, body);
const get = (id: number | string = postId) => call(GET, 'GET', id);

async function read() {
  const response = await get();
  expect(response.status).toBe(200);
  return (await response.json()).translation;
}

async function createEnglish(body: object = {}) {
  const response = await create({ ...input, ...body });
  expect(response.status).toBe(201);
  return (await response.json()).translation;
}

async function expectError(response: Response, status: number, code: string) {
  const { error } = await response.json();
  expect({ status: response.status, code: error.code }).toEqual({
    status,
    code,
  });
  expect(error.message).toBeTruthy();
}

/** 한국어판의 내용과 태그. 영어판 요청이 이것을 바꾸면 안 된다. */
const readKorean = async () => ({
  post: await db.select().from(posts).where(eq(posts.id, postId)),
  tags: await db.select().from(postTags),
});

const tagNames = (translation: { tags: { name: string }[] }) =>
  translation.tags.map(({ name }) => name).sort();

beforeEach(async () => {
  vi.stubEnv('BLOG_BOT_API_KEY', key);
  vi.mocked(revalidateTag).mockClear();
  vi.mocked(deleteR2Objects).mockClear();
  await db.delete(posts);
  await db.delete(tags);
  const [post] = await db
    .insert(posts)
    .values({
      title: '세이코 SNE597 리뷰',
      slug: 'seiko-sne597',
      content: '<p>본문</p>',
      contentFormat: 'html',
      status: 'published',
      publishedAt: new Date('2026-12-28T00:00:00Z'),
    })
    .returning();
  postId = post.id;
  const [tag] = await db
    .insert(tags)
    .values({ name: '시계', slug: 'watch' })
    .returning();
  await db.insert(postTags).values({ postId, tagId: tag.id });
});

it('키가 없거나 틀리면 모두 거절한다', async () => {
  for (const [handler, method] of [
    [GET, 'GET'],
    [POST, 'POST'],
    [PATCH, 'PATCH'],
  ] as const) {
    const body = method === 'GET' ? undefined : input;
    await expectError(
      await call(handler, method, postId, body, ''),
      401,
      'missing_api_key'
    );
    await expectError(
      await call(handler, method, postId, body, 'Bearer wrong'),
      401,
      'invalid_api_key'
    );
  }
  expect(await db.select().from(postTranslations)).toEqual([]);
});

describe('영어 초안 만들기', () => {
  it('한국어판이 발행된 글에 영어 초안을 넣고 한국어판은 그대로다', async () => {
    const korean = await readKorean();

    const created = await createEnglish();

    expect(created).toEqual({
      postId,
      locale: 'en',
      status: 'draft',
      version: expect.any(String),
    });
    const translation = await read();
    expect(translation).toMatchObject({
      postId,
      locale: 'en',
      slug: 'seiko-sne597',
      title: 'Seiko SNE597 Review',
      content: '<h2>Key specs</h2>\n<p><strong>41mm</strong></p>',
      contentFormat: 'html',
      excerpt: 'A solar dive watch.',
      metaTitle: 'Seiko SNE597',
      status: 'draft',
      publishedAt: null,
      version: created.version,
    });
    expect(tagNames(translation)).toEqual(['Dive watch', 'Seiko']);
    expect(await readKorean()).toEqual(korean);
    expect(revalidateTag).toHaveBeenCalledWith('posts', { expire: 0 });
  });

  it('제목과 본문만 보내도 되고, 빈 요약은 null이다', async () => {
    const { title, content, contentFormat } = input;
    expect(
      (await create({ title, content, contentFormat, excerpt: '' })).status
    ).toBe(201);
    expect(await read()).toMatchObject({
      excerpt: null,
      metaTitle: null,
      tags: [],
    });
  });

  it('발행 상태와 함께 쓰는 항목을 보내도 무시한다', async () => {
    const korean = await readKorean();

    await createEnglish({
      status: 'published',
      publishedAt: '2026-01-01T00:00:00Z',
      slug: 'other',
      categoryId: 999,
      thumbnailUrl: null,
    });

    expect(await read()).toMatchObject({
      status: 'draft',
      publishedAt: null,
      slug: 'seiko-sne597',
    });
    expect(await readKorean()).toEqual(korean);
  });

  it('본문을 한국어판과 같이 안전하게 거른다', async () => {
    await createEnglish({
      content:
        'Text\n\n<script>alert(1)</script>\n\n<img src="https://assets.example.com/a.png" alt="Front" onerror="alert(1)">',
    });
    const { content } = await read();
    expect(content).toContain(
      '<img src="https://assets.example.com/a.png" alt="Front">'
    );
    expect(content).not.toMatch(/script|onerror/);

    await expectError(
      await patch({
        version: (await read()).version,
        content: '<script>alert(1)</script>',
        contentFormat: 'html',
      }),
      400,
      'invalid_request'
    );
  });

  it('이미 있으면 거절하고 새 태그도 남기지 않는다', async () => {
    await createEnglish();
    const before = await read();

    await expectError(
      await create({ ...input, title: 'Again', tags: ['New tag'] }),
      409,
      'translation_exists'
    );

    expect(await read()).toEqual(before);
    const names = (await db.select().from(tags)).map(({ name }) => name);
    expect(names).not.toContain('New tag');
  });

  it('동시에 두 번 보내도 하나만 만들어진다', async () => {
    const responses = await Promise.all([create(), create()]);
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await db.select().from(postTranslations)).toHaveLength(1);
  });

  it('없는 글과 잘못된 입력을 거절한다', async () => {
    await expectError(await create(input, 999999), 404, 'post_not_found');
    await expectError(await create(input, 'abc'), 404, 'post_not_found');
    for (const body of [
      { ...input, title: ' ' },
      { ...input, content: undefined },
      { ...input, contentFormat: 'text' },
      { ...input, excerpt: 'a'.repeat(501) },
    ]) {
      await expectError(await create(body), 400, 'invalid_request');
    }
  });
});

describe('영어 초안 고치기', () => {
  it('보낸 항목만 바꾸고 한국어판과 version을 섞지 않는다', async () => {
    const created = await createEnglish();
    const korean = await readKorean();

    const response = await patch({ version: created.version, title: 'New' });

    expect(response.status).toBe(200);
    const { translation } = await response.json();
    expect(translation.version > created.version).toBe(true);
    const saved = await read();
    expect(saved).toMatchObject({
      title: 'New',
      excerpt: input.excerpt,
      version: translation.version,
    });
    expect(tagNames(saved)).toEqual(['Dive watch', 'Seiko']);
    expect(await readKorean()).toEqual(korean);
  });

  it('태그를 보내면 영어판 태그만 통째로 바뀐다', async () => {
    const { version } = await createEnglish();
    const korean = await readKorean();

    await patch({ version, tags: ['시계', 'Solar'] });

    expect(tagNames(await read())).toEqual(['Solar', '시계']);
    expect(await readKorean()).toEqual(korean);
  });

  it('옛 version이나 한국어판의 version은 거절한다', async () => {
    const { version } = await createEnglish();
    await patch({ version, title: 'First' });

    await expectError(
      await patch({ version, title: 'Second' }),
      409,
      'version_conflict'
    );
    const post = await (
      await getPost(
        new NextRequest(`https://yjlogs.com/api/bot/posts/${postId}`, {
          headers: { authorization: `Bearer ${key}` },
        }),
        { params: Promise.resolve({ id: String(postId) }) }
      )
    ).json();
    await expectError(
      await patch({ version: post.post.version, title: 'Second' }),
      409,
      'version_conflict'
    );
    expect((await read()).title).toBe('First');
  });

  it('영어판이 발행된 뒤에는 읽을 수만 있다', async () => {
    const { version } = await createEnglish();
    await db.execute(
      sql`update post_translations set status = 'published' where post_id = ${postId}`
    );

    await expectError(
      await patch({ version, title: 'New', tags: ['New tag'] }),
      409,
      'translation_published'
    );
    await expectError(await create(), 409, 'translation_exists');

    expect(await read()).toMatchObject({
      title: input.title,
      status: 'published',
    });
    const names = (await db.select().from(tags)).map(({ name }) => name);
    expect(names).not.toContain('New tag');
  });

  it('없는 글, 영어판이 없는 글, 바꿀 것이 없는 요청을 구분해 거절한다', async () => {
    const body = { version: 'v', title: 'New' };
    await expectError(await patch(body, 999999), 404, 'post_not_found');
    await expectError(await get(999999), 404, 'post_not_found');
    await expectError(await patch(body), 404, 'translation_not_found');
    await expectError(await get(), 404, 'translation_not_found');

    const { version } = await createEnglish();
    await expectError(await patch({ version }), 400, 'invalid_request');
    await expectError(await patch({ title: 'New' }), 400, 'invalid_request');
  });
});

describe('윤재가 한국어판을 저장해도', () => {
  it('영어 초안의 내용, 태그, 사진이 그대로다', async () => {
    const image = 'images/en-only.png';
    await db.execute(sql`
      insert into post_images (post_id, key, type, index, created_at)
      values (${postId}, ${image}, 'content', 1, now() - interval '2 days')
    `);
    await createEnglish({
      content: `![Front](https://assets.example.com/${image})`,
    });
    const before = await read();

    const result = await savePost({
      postId,
      title: '고친 제목',
      slug: 'seiko-sne597',
      content: '<p>고친 본문</p>',
      categoryId: null,
      seriesId: null,
      tagIds: [],
      status: 'published',
    });

    expect(result.success).toBe(true);
    expect(await read()).toEqual(before);
    expect(deleteR2Objects).not.toHaveBeenCalled();
    expect(await db.select().from(postImages)).toHaveLength(1);
  });
});

describe('글 읽기 응답에 영어판의 상태를 더한다', () => {
  async function readStatuses() {
    const request = (path: string) =>
      new NextRequest(`https://yjlogs.com/api/bot${path}`, {
        headers: { authorization: `Bearer ${key}` },
      });
    const one = await getPost(request(`/posts/${postId}`), {
      params: Promise.resolve({ id: String(postId) }),
    });
    const list = await getPosts(request('/posts'));
    const { items, total } = await list.json();
    expect(total).toBe(1);
    return [(await one.json()).post.translations, items[0].translations];
  }

  it('없으면 null, 있으면 상태', async () => {
    expect(await readStatuses()).toEqual([{ en: null }, { en: null }]);

    await createEnglish();
    const draft = { en: { status: 'draft' } };
    expect(await readStatuses()).toEqual([draft, draft]);

    await db.update(postTranslations).set({ status: 'published' });
    const published = { en: { status: 'published' } };
    expect(await readStatuses()).toEqual([published, published]);
  });
});
