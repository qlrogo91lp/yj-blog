// @vitest-environment node
import { revalidateTag } from 'next/cache';
import { NextRequest } from 'next/server';
import { NeonDbError } from '@neondatabase/serverless';
import { DrizzleQueryError, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { categories, postImages, posts, series, tags } from '@/db/schema';
import { deleteR2Objects, r2 } from '@/lib/r2';
import { GET as getCategories } from './categories/route';
import { POST as postImage } from './posts/[id]/images/route';
import { GET as getPost, PATCH as patchPost } from './posts/[id]/route';
import { POST as createPost, GET as getPosts } from './posts/route';
import { GET as getSeries } from './series/route';
import { GET as getTags } from './tags/route';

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
const auth = { authorization: `Bearer ${key}` };

const input = {
  title: '봇이 쓴 글',
  slug: 'bot-post',
  content: '## 제목\n\n본문 **굵게**',
  contentFormat: 'markdown',
};

type RequestOptions = { headers?: Record<string, string>; body?: BodyInit };

function request(method: string, path: string, options: RequestOptions = {}) {
  return new NextRequest(`https://yjlogs.com/api/bot${path}`, {
    method,
    headers: { ...auth, ...options.headers },
    body: options.body,
  });
}

const params = (id: number | string) => ({
  params: Promise.resolve({ id: String(id) }),
});

const create = (body: unknown) =>
  createPost(request('POST', '/posts', { body: JSON.stringify(body) }));

const patch = (id: number | string, body: unknown) =>
  patchPost(
    request('PATCH', `/posts/${id}`, { body: JSON.stringify(body) }),
    params(id)
  );

async function read(id: number) {
  const response = await getPost(request('GET', `/posts/${id}`), params(id));
  return (await response.json()).post;
}

async function createDraft(body: object = {}) {
  const response = await create({ ...input, ...body });
  expect(response.status).toBe(201);
  return (await response.json()).post;
}

async function expectError(response: Response, status: number, code: string) {
  const { error } = await response.json();
  expect({ status: response.status, code: error.code }).toEqual({
    status,
    code,
  });
  expect(error.message).toBeTruthy();
}

const publish = (id: number) =>
  db.update(posts).set({ status: 'published' }).where(eq(posts.id, id));

const png = Buffer.from('\x89PNG\r\n\x1a\nfake', 'latin1');

function upload(
  id: number,
  file: Buffer | null,
  { mime = 'image/png', type }: { mime?: string; type?: string } = {}
) {
  const body = new FormData();
  if (file) {
    body.append(
      'file',
      new File([new Uint8Array(file)], 'a.png', { type: mime })
    );
  }
  if (type) body.append('type', type);

  return postImage(
    request('POST', `/posts/${id}/images`, { body }),
    params(id)
  );
}

beforeEach(async () => {
  vi.stubEnv('BLOG_BOT_API_KEY', key);
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://yjlogs.com');
  vi.mocked(r2.send).mockClear();
  vi.mocked(deleteR2Objects).mockClear();
  vi.mocked(revalidateTag).mockClear();
  await db.delete(posts);
  await db.delete(tags);
  await db.delete(categories);
  await db.delete(series);
});

describe('인증', () => {
  const routes: [
    string,
    (headers: Record<string, string>) => Promise<Response>,
  ][] = [
    ['GET /posts', (h) => getPosts(request('GET', '/posts', { headers: h }))],
    [
      'POST /posts',
      (h) =>
        createPost(
          request('POST', '/posts', {
            headers: h,
            body: JSON.stringify(input),
          })
        ),
    ],
    [
      'GET /posts/1',
      (h) => getPost(request('GET', '/posts/1', { headers: h }), params(1)),
    ],
    [
      'PATCH /posts/1',
      (h) =>
        patchPost(
          request('PATCH', '/posts/1', { headers: h, body: '{}' }),
          params(1)
        ),
    ],
    [
      'POST /posts/1/images',
      (h) =>
        postImage(
          request('POST', '/posts/1/images', { headers: h, body: '' }),
          params(1)
        ),
    ],
    [
      'GET /categories',
      (h) => getCategories(request('GET', '/categories', { headers: h })),
    ],
    ['GET /tags', (h) => getTags(request('GET', '/tags', { headers: h }))],
    [
      'GET /series',
      (h) => getSeries(request('GET', '/series', { headers: h })),
    ],
  ];

  it.each(routes)(
    '%s: 키 없음, 틀린 키, 키 미설정을 구분해 거절한다',
    async (_name, call) => {
      await expectError(
        await call({ authorization: '' }),
        401,
        'missing_api_key'
      );
      await expectError(
        await call({ authorization: 'Basic abc' }),
        401,
        'missing_api_key'
      );
      await expectError(
        await call({ authorization: 'Bearer wrong' }),
        401,
        'invalid_api_key'
      );
      await expectError(
        await call({ authorization: `Bearer ${key}x` }),
        401,
        'invalid_api_key'
      );

      // 앞부분이나 뒷부분만 맞는 키
      for (const partial of [
        key.slice(0, -1),
        key.slice(0, 32),
        key.slice(1),
      ]) {
        await expectError(
          await call({ authorization: `Bearer ${partial}` }),
          401,
          'invalid_api_key'
        );
      }

      for (const empty of ['', '  ']) {
        vi.stubEnv('BLOG_BOT_API_KEY', empty);
        await expectError(await call(auth), 503, 'api_key_not_configured');
        await expectError(
          await call({ authorization: 'Bearer ' }),
          503,
          'api_key_not_configured'
        );
      }
      expect(await db.select().from(posts)).toEqual([]);
    }
  );
});

describe('키 길이', () => {
  it('32자보다 짧은 키는 맞게 보내도 설정되지 않은 것으로 보고 거절한다', async () => {
    const call = (value: string) => {
      vi.stubEnv('BLOG_BOT_API_KEY', value);
      return getTags(
        request('GET', '/tags', {
          headers: { authorization: `Bearer ${value}` },
        })
      );
    };

    await expectError(
      await call('a'.repeat(31)),
      503,
      'api_key_not_configured'
    );
    expect((await call('a'.repeat(32))).status).toBe(200);
    expect((await call('a'.repeat(64))).status).toBe(200);
  });
});

it('성공과 오류 응답 모두 캐시하지 않게 한다', async () => {
  const { id, version } = await createDraft();
  const responses = await Promise.all([
    create({ ...input, slug: 'another' }),
    patch(id, { version, title: '새 제목' }),
    getPost(request('GET', `/posts/${id}`), params(id)),
    getPosts(request('GET', '/posts')),
    getCategories(request('GET', '/categories')),
    getTags(request('GET', '/tags')),
    getSeries(request('GET', '/series')),
    upload(id, png),
    getPost(request('GET', '/posts/999999'), params(999999)),
  ]);

  expect(responses.map((response) => response.status)).toEqual([
    201, 200, 200, 200, 200, 200, 200, 201, 404,
  ]);
  for (const response of responses) {
    expect(response.headers.get('cache-control')).toBe('no-store');
  }
});

describe('초안 만들기', () => {
  it('모든 항목을 저장하고 번호와 편집 링크를 돌려준다', async () => {
    const [category] = await db
      .insert(categories)
      .values({ name: '개발', slug: 'dev' })
      .returning();
    const [seriesRow] = await db
      .insert(series)
      .values({ name: '연재', slug: 'serial' })
      .returning();

    const created = await createDraft({
      excerpt: '요약',
      metaTitle: 'SEO 제목',
      categoryId: category.id,
      seriesId: seriesRow.id,
      tags: ['React', ' 회고 '],
      thumbnailUrl: 'https://assets.example.com/images/a.png',
    });

    expect(created).toMatchObject({
      slug: 'bot-post',
      status: 'draft',
      editUrl: `https://yjlogs.com/admin/posts/${created.id}/edit`,
    });
    const post = await read(created.id);
    expect(post).toMatchObject({
      title: '봇이 쓴 글',
      content: '<h2>제목</h2>\n<p>본문 <strong>굵게</strong></p>',
      contentFormat: 'html',
      excerpt: '요약',
      metaTitle: 'SEO 제목',
      category: { name: '개발' },
      series: { name: '연재' },
      thumbnailUrl: 'https://assets.example.com/images/a.png',
      version: created.version,
    });
    expect(post.tags.map((tag: { name: string }) => tag.name).sort()).toEqual([
      'React',
      '회고',
    ]);
  });

  it('발행 상태를 보내도 초안으로 저장한다', async () => {
    const { id } = await createDraft({
      status: 'published',
      publishedAt: '2026-01-01T00:00:00Z',
    });

    const [post] = await db.select().from(posts).where(eq(posts.id, id));
    expect(post.status).toBe('draft');
    expect(post.publishedAt).toBeNull();
  });

  it('위험한 내용을 지운 뒤 저장한다', async () => {
    const { id } = await createDraft({
      content:
        '글\n\n<script>alert(1)</script>\n\n<img src="https://a.com/a.png" onerror="alert(1)">\n\n[x](javascript:alert(1))',
    });

    const { content } = await read(id);
    expect(content).toContain('<img src="https://a.com/a.png">');
    expect(content).not.toMatch(/script|onerror/);
  });

  it('관리자 목록이 바로 갱신되도록 캐시를 만료시킨다', async () => {
    await createDraft();
    for (const tag of ['posts', 'series', 'tags']) {
      expect(revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 });
    }
  });

  it('겹치는 slug는 slug_conflict로 거절한다', async () => {
    await createDraft();
    await expectError(await create(input), 409, 'slug_conflict');
  });

  it('없는 카테고리와 시리즈를 구분해 거절한다', async () => {
    await expectError(
      await create({ ...input, categoryId: 999 }),
      400,
      'category_not_found'
    );
    await expectError(
      await create({ ...input, seriesId: 999 }),
      400,
      'series_not_found'
    );
  });

  it.each([
    ['제목 없음', { title: ' ' }],
    ['잘못된 slug', { slug: 'Bad Slug' }],
    ['본문 형식 없음', { contentFormat: undefined }],
    ['지우고 나면 빈 본문', { content: '<script>alert(1)</script>' }],
    ['다른 곳의 썸네일', { thumbnailUrl: 'https://evil.com/a.png' }],
    ['상한을 넘는 본문', { content: 'a'.repeat(150_001) }],
    [
      '칸이 너무 많은 표',
      {
        content: `|${'a|'.repeat(1000)}\n|${'-|'.repeat(1000)}\n${'|a|\n'.repeat(900)}`,
      },
    ],
    ['NUL이 든 제목', { title: 'a\0b' }],
    ['NUL이 든 본문', { content: 'a\0b' }],
    ['NUL이 든 요약', { excerpt: 'a\0b' }],
    ['NUL이 든 SEO 제목', { metaTitle: 'a\0b' }],
    ['NUL이 든 태그', { tags: ['a\0b'] }],
    ['짝이 없는 서로게이트', { title: 'a\ud800' }],
    ['정수 범위를 넘는 카테고리', { categoryId: 2_147_483_648 }],
    ['정수 범위를 넘는 시리즈', { seriesId: 2_147_483_648 }],
    ['너무 긴 태그', { tags: ['a'.repeat(51)] }],
  ])('%s는 invalid_request로 거절한다', async (_name, override) => {
    await expectError(
      await create({ ...input, ...override }),
      400,
      'invalid_request'
    );
    expect(await db.select().from(posts)).toEqual([]);
  });

  it('이모지와 정수 범위의 끝은 형식 오류가 아니다', async () => {
    const { id } = await createDraft({ title: '제목 🎉' });
    expect((await read(id)).title).toBe('제목 🎉');
    await expectError(
      await create({ ...input, slug: 'x', categoryId: 2_147_483_647 }),
      400,
      'category_not_found'
    );
  });

  it('겹치는 slug로 거절된 요청은 새 태그를 남기지 않는다', async () => {
    await createDraft();
    await expectError(
      await create({ ...input, tags: ['새 태그'] }),
      409,
      'slug_conflict'
    );
    expect(await db.select().from(tags)).toEqual([]);
  });

  it('JSON이 아닌 본문을 거절한다', async () => {
    await expectError(
      await createPost(request('POST', '/posts', { body: '{' })),
      400,
      'invalid_request'
    );
  });
});

describe('초안 고치기', () => {
  it('보낸 항목만 바꾸고 새 버전을 돌려준다', async () => {
    const { id, version } = await createDraft({ excerpt: '요약', tags: ['A'] });

    const response = await patch(id, {
      version,
      title: '새 제목',
      status: 'published',
    });

    expect(response.status).toBe(200);
    const { post: updated } = await response.json();
    const post = await read(id);
    expect(post).toMatchObject({
      title: '새 제목',
      excerpt: '요약',
      status: 'draft',
      version: updated.version,
    });
    expect(post.tags).toHaveLength(1);
    expect(updated.version).not.toBe(version);
  });

  it('null과 빈 문자열은 값을 지운다', async () => {
    const { id, version } = await createDraft({
      excerpt: '요약',
      metaTitle: 'SEO',
    });

    await patch(id, { version, excerpt: null, metaTitle: '' });

    expect(await read(id)).toMatchObject({ excerpt: null, metaTitle: null });
  });

  it('본문을 고칠 때도 위험한 내용을 지운다', async () => {
    const { id, version } = await createDraft();
    await patch(id, {
      version,
      content: '<p onclick="alert(1)">글</p>',
      contentFormat: 'html',
    });
    expect((await read(id)).content).toBe('<p>글</p>');
  });

  it('읽은 뒤 윤재가 고친 초안은 version_conflict로 거절하고 새 태그도 만들지 않는다', async () => {
    const { id, version } = await createDraft();
    await db
      .update(posts)
      .set({ title: '윤재 제목', updatedAt: new Date(Date.now() + 5) })
      .where(eq(posts.id, id));

    await expectError(
      await patch(id, { version, title: '봇 제목', tags: ['새 태그'] }),
      409,
      'version_conflict'
    );
    expect((await read(id)).title).toBe('윤재 제목');
    expect(await db.select().from(tags)).toEqual([]);
  });

  it('발행된 글은 post_published로 거절한다', async () => {
    const { id, version } = await createDraft();
    await publish(id);

    await expectError(
      await patch(id, { version, title: '봇 제목' }),
      409,
      'post_published'
    );
    expect((await read(id)).title).toBe('봇이 쓴 글');
  });

  it('없는 글과 겹치는 slug를 구분해 거절한다', async () => {
    const { id, version } = await createDraft();
    await createDraft({ slug: 'taken' });

    await expectError(
      await patch(id + 999, { version, title: 'x' }),
      404,
      'post_not_found'
    );
    await expectError(
      await patch('abc', { version, title: 'x' }),
      404,
      'post_not_found'
    );
    await expectError(
      await patch(id, { version, slug: 'taken' }),
      409,
      'slug_conflict'
    );
  });

  it.each([
    ['버전 없음', { version: undefined, title: 'x' }],
    ['NUL이 든 버전', { version: 'a\0', title: 'x' }],
    ['NUL이 든 제목', { title: 'a\0' }],
    ['정수 범위를 넘는 카테고리', { categoryId: 9_999_999_999 }],
    ['바꿀 항목 없음', {}],
    ['본문만 있고 형식 없음', { content: '글' }],
  ])('%s은 invalid_request로 거절한다', async (_name, override) => {
    const { id, version } = await createDraft();
    await expectError(
      await patch(id, { version, ...override }),
      400,
      'invalid_request'
    );
  });
});

describe('읽기', () => {
  it('초안과 발행된 글을 상태로 걸러 읽는다', async () => {
    const draft = await createDraft();
    const other = await createDraft({ slug: 'published' });
    await publish(other.id);

    const all = await (await getPosts(request('GET', '/posts'))).json();
    expect(all.total).toBe(2);

    const filtered = await (
      await getPosts(request('GET', '/posts?status=draft'))
    ).json();
    expect(filtered.items).toHaveLength(1);
    expect(filtered.items[0]).toMatchObject({
      id: draft.id,
      version: draft.version,
      editUrl: draft.editUrl,
    });

    expect((await read(other.id)).status).toBe('published');
  });

  it('잘못된 조회 조건과 없는 글을 거절한다', async () => {
    await expectError(
      await getPosts(request('GET', '/posts?status=deleted')),
      400,
      'invalid_request'
    );
    await expectError(
      await getPost(request('GET', '/posts/999'), params(999)),
      404,
      'post_not_found'
    );
  });

  it('카테고리, 태그, 시리즈 목록을 읽는다', async () => {
    await db.insert(categories).values({ name: '개발', slug: 'dev' });
    await db.insert(series).values({ name: '연재', slug: 'serial' });
    await createDraft({ tags: ['React'] });

    const categoryBody = await (
      await getCategories(request('GET', '/categories'))
    ).json();
    const tagBody = await (await getTags(request('GET', '/tags'))).json();
    const seriesBody = await (
      await getSeries(request('GET', '/series'))
    ).json();

    expect(categoryBody.categories).toMatchObject([{ slug: 'dev' }]);
    expect(tagBody.tags).toMatchObject([{ name: 'React', slug: 'react' }]);
    expect(seriesBody.series).toMatchObject([{ slug: 'serial' }]);
  });
});

describe('사진 올리기', () => {
  it('R2에 올리고 post_images에 남기고 주소를 돌려준다', async () => {
    const { id, version } = await createDraft();

    const response = await upload(id, png);

    expect(response.status).toBe(201);
    const { image } = await response.json();
    expect(image.type).toBe('content');
    expect(image.url).toMatch(
      new RegExp(
        `^https://assets\\.example\\.com/images/post-${id}/image1-\\d+-[0-9a-f]{8}\\.png$`
      )
    );
    expect(r2.send).toHaveBeenCalledTimes(1);
    const rows = await db.select().from(postImages);
    expect(rows).toMatchObject([{ postId: id, type: 'content', index: 1 }]);
    expect(image.url.endsWith(rows[0].key)).toBe(true);
    // 사진을 올려도 버전은 그대로라 이어서 본문에 넣을 수 있다
    expect((await read(id)).version).toBe(version);
  });

  it('같은 순간에 올려도 주소가 겹치지 않는다', async () => {
    const { id } = await createDraft();
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => upload(id, png))
    );

    const urls = await Promise.all(
      responses.map(async (response) => (await response.json()).image.url)
    );
    expect(new Set(urls).size).toBe(5);
    now.mockRestore();
  });

  it('올린 썸네일을 글에 넣을 수 있다', async () => {
    const { id, version } = await createDraft();
    const { image } = await (
      await upload(id, png, { type: 'thumbnail' })
    ).json();

    const response = await patch(id, { version, thumbnailUrl: image.url });

    expect(response.status).toBe(200);
    expect((await read(id)).thumbnailUrl).toBe(image.url);
  });

  it('png라고 보낸 SVG도 거절한다', async () => {
    const { id } = await createDraft();
    const svg = Buffer.from('<svg onload="alert(1)"></svg>');

    for (const mime of ['image/svg+xml', 'image/png']) {
      await expectError(
        await upload(id, svg, { mime }),
        415,
        'unsupported_image_type'
      );
    }
    expect(r2.send).not.toHaveBeenCalled();
  });

  it('4MB를 넘는 사진을 payload_too_large로 거절한다', async () => {
    const { id } = await createDraft();
    const large = Buffer.concat([png, Buffer.alloc(4 * 1024 * 1024)]);

    await expectError(await upload(id, large), 413, 'payload_too_large');
    expect(r2.send).not.toHaveBeenCalled();
  });

  it('요청 크기가 배포 환경 제한을 넘으면 본문을 읽기 전에 거절한다', async () => {
    await expectError(
      await postImage(
        request('POST', '/posts/1/images', {
          headers: { 'content-length': '5000000' },
          body: 'x',
        }),
        params(1)
      ),
      413,
      'payload_too_large'
    );
  });

  it('발행된 글과 없는 글에는 올리지 않는다', async () => {
    const { id } = await createDraft();
    await publish(id);

    await expectError(await upload(id, png), 409, 'post_published');
    await expectError(await upload(id + 999, png), 404, 'post_not_found');
    expect(r2.send).not.toHaveBeenCalled();
  });

  it('올리는 사이 발행되면 기록하지 않고 R2 파일을 지운다', async () => {
    const { id } = await createDraft();
    vi.mocked(r2.send).mockImplementationOnce(async () => {
      await publish(id);
    });

    await expectError(await upload(id, png), 409, 'post_published');
    expect(deleteR2Objects).toHaveBeenCalledTimes(1);
    expect(await db.select().from(postImages)).toEqual([]);
  });

  it('파일이 없거나 종류가 잘못되면 거절한다', async () => {
    const { id } = await createDraft();
    await expectError(await upload(id, null), 400, 'invalid_request');
    await expectError(
      await upload(id, png, { type: 'cover' }),
      400,
      'invalid_request'
    );
  });
});

it('예상하지 못한 오류는 내용을 드러내지 않고 internal_error로 답한다', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const { id } = await createDraft();
  vi.mocked(r2.send).mockImplementationOnce(async () => {
    throw new Error('R2 비밀 정보');
  });

  const response = await upload(id, png);
  expect(await response.clone().text()).not.toContain('비밀');
  await expectError(response, 500, 'internal_error');
  log.mockRestore();
});

it('DB 오류 로그에 보낸 내용을 남기지 않는다', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const cause = Object.assign(
    new Error('invalid input syntax for type integer: "비밀 제목"'),
    { code: '22P02' }
  );
  const execute = vi
    .spyOn(db, 'execute')
    .mockRejectedValueOnce(
      new DrizzleQueryError(
        'insert into posts',
        ['비밀 제목', '비밀 본문'],
        cause
      )
    );

  const response = await create({ ...input, title: '비밀 제목' });

  expect(await response.clone().text()).not.toContain('비밀');
  await expectError(response, 500, 'internal_error');
  expect(log).toHaveBeenCalledTimes(1);
  expect(log.mock.calls[0].join(' ')).toContain('22P02');
  expect(log.mock.calls[0].join(' ')).not.toContain('비밀');
  execute.mockRestore();
  log.mockRestore();
});

describe('DB 연결 오류 로그', () => {
  const url = 'postgresql://user:SECRETPW@db.example.com/x';

  async function readLog(cause: Error) {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const execute = vi
      .spyOn(db, 'execute')
      .mockRejectedValueOnce(
        new DrizzleQueryError('insert into posts', ['비밀 본문'], cause)
      );
    await expectError(await create(input), 500, 'internal_error');
    const line = log.mock.calls[0].join(' ');
    execute.mockRestore();
    log.mockRestore();

    expect(line).not.toMatch(/비밀|SECRETPW|undefined/);
    return line;
  }

  it('연결하지 못한 까닭을 원인 오류의 코드로 남긴다', async () => {
    const socket = Object.assign(new Error(`connect ${url}`), {
      code: 'ECONNREFUSED',
    });
    const sourceError = new TypeError('fetch failed', { cause: socket });
    const cause = Object.assign(
      new NeonDbError(`Error connecting to database: ${url}`),
      { sourceError }
    );

    expect(await readLog(cause)).toBe(
      '[bot-api] database error NeonDbError < TypeError < Error ECONNREFUSED'
    );
  });

  it('Neon 서버가 오류로 답하면 HTTP 상태를 남긴다', async () => {
    const cause = new NeonDbError(
      `Server error (HTTP status 503): 비밀 ${url}`
    );
    expect(await readLog(cause)).toContain('NeonDbError HTTP 503');
  });
});
