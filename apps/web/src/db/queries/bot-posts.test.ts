import { type SQL, eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { postImages, postTags, posts, tags } from '@/db/schema';
import {
  insertDraft,
  insertDraftImage,
  selectBotPostById,
  selectBotPosts,
  updateDraft,
} from './bot-posts';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));

vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

const draft = {
  title: '초안',
  slug: 'draft',
  content: '<p>본문</p>',
  contentFormat: 'html' as const,
};

async function read(id: number) {
  const post = await selectBotPostById(id);
  if (!post) throw new Error('글이 없다');
  return post;
}

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(tags);
});

describe('insertDraft', () => {
  it('글과 태그를 함께 저장하고 읽을 때와 같은 버전을 돌려준다', async () => {
    const created = await insertDraft({ ...draft, excerpt: '요약' }, [
      'React',
      '회고',
    ]);

    const post = await read(created.id);
    expect(post).toMatchObject({
      ...draft,
      excerpt: '요약',
      status: 'draft',
      publishedAt: null,
      version: created.version,
      category: null,
      series: null,
    });
    expect(post.tags.map((tag) => tag.name).sort()).toEqual(['React', '회고']);
  });

  it('태그 없이도 저장한다', async () => {
    const created = await insertDraft(draft, []);
    expect((await read(created.id)).tags).toEqual([]);
  });

  it('slug가 겹치면 아무것도 저장하지 않고 던진다', async () => {
    await insertDraft(draft, []);
    await expect(insertDraft(draft, [])).rejects.toThrow();
    expect(await db.select().from(posts)).toHaveLength(1);
  });
});

describe('updateDraft', () => {
  it('DB 기본값(마이크로초)으로 만들어진 글도 읽은 버전으로 고칠 수 있다', async () => {
    const { id } = await insertDraft(draft, []);
    await db.execute(
      sql`update posts set updated_at = '2026-01-01 00:00:00.123456' where id = ${id}`
    );
    const { version } = await read(id);
    expect(version).toBe('2026-01-01T00:00:00.123456');

    const updated = await updateDraft(id, version, { title: '새 제목' });

    const post = await read(id);
    expect(updated?.version).toBe(post.version);
    expect(post.version).not.toBe(version);
    expect(post).toMatchObject({ title: '새 제목', content: draft.content });
  });

  it('마이크로초만 다른 버전도 거절한다', async () => {
    const { id } = await insertDraft(draft, []);
    await db.execute(
      sql`update posts set updated_at = '2026-01-01 00:00:00.123456' where id = ${id}`
    );

    expect(
      await updateDraft(id, '2026-01-01T00:00:00.123457', { title: 'x' })
    ).toBeNull();
  });

  it('읽은 뒤 관리자가 저장했으면 글과 태그를 모두 그대로 둔다', async () => {
    const { id, version } = await insertDraft(draft, ['A']);
    await db
      .update(posts)
      .set({ title: '윤재가 고친 제목', updatedAt: new Date(Date.now() + 5) })
      .where(eq(posts.id, id));

    expect(
      await updateDraft(id, version, { title: '봇 제목' }, ['B'])
    ).toBeNull();

    const post = await read(id);
    expect(post.title).toBe('윤재가 고친 제목');
    expect(post.tags.map((tag) => tag.name)).toEqual(['A']);
  });

  it('버전이 같아도 발행된 글은 고치지 않는다', async () => {
    const { id, version } = await insertDraft(draft, ['A']);
    await db.update(posts).set({ status: 'published' }).where(eq(posts.id, id));

    expect(await updateDraft(id, version, { title: 'x' }, [])).toBeNull();
    const post = await read(id);
    expect(post.title).toBe('초안');
    expect(post.tags).toHaveLength(1);
  });

  it('같은 버전으로 동시에 고치면 하나만 성공한다', async () => {
    const { id, version } = await insertDraft(draft, []);

    const results = await Promise.all([
      updateDraft(id, version, { title: '하나' }),
      updateDraft(id, version, { title: '둘' }),
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it('updated_at이 미래여도 저장할 때마다 버전이 바뀐다', async () => {
    const { id } = await insertDraft(draft, []);
    await db.execute(
      sql`update posts set updated_at = '2999-01-01 00:00:00' where id = ${id}`
    );
    const { version } = await read(id);

    const updated = await updateDraft(id, version, { title: 'x' });
    expect(updated && updated.version > version).toBe(true);
  });

  it('태그를 주면 바꾸고, 빈 목록이면 모두 떼고, 주지 않으면 그대로 둔다', async () => {
    const created = await insertDraft(draft, ['A', 'B']);
    const { id } = created;

    const second = await updateDraft(id, created.version, {}, ['B', 'C']);
    expect((await read(id)).tags.map((t) => t.name)).toEqual(['B', 'C']);

    const third = await updateDraft(id, second!.version, { title: '제목' });
    expect((await read(id)).tags.map((t) => t.name)).toEqual(['B', 'C']);

    await updateDraft(id, third!.version, {}, []);
    expect((await read(id)).tags).toEqual([]);
  });

  it('새 태그와 기존 태그를 섞어도 고른 순서대로 행을 넣는다', async () => {
    // 넣은 순서를 보려고 행의 물리적 위치로 읽는다. 앱의 조회 순서와는 다르다
    const readInsertedOrder = async (id: number) =>
      (
        await db
          .select({ name: tags.name })
          .from(postTags)
          .innerJoin(tags, eq(tags.id, postTags.tagId))
          .where(eq(postTags.postId, id))
          .orderBy(sql`${postTags}.ctid`)
      ).map((tag) => tag.name);
    await insertDraft({ ...draft, slug: 'other' }, ['B', 'D']);

    const created = await insertDraft(draft, ['C', 'D', 'A', 'B']);
    expect(await readInsertedOrder(created.id)).toEqual(['C', 'D', 'A', 'B']);

    await updateDraft(created.id, created.version, {}, ['B', 'E', 'C', 'A']);
    expect(await readInsertedOrder(created.id)).toEqual(['B', 'E', 'C', 'A']);
  });

  it('다른 글의 태그는 건드리지 않는다', async () => {
    const one = await insertDraft(draft, ['A']);
    const two = await insertDraft({ ...draft, slug: 'two' }, ['A']);

    await updateDraft(one.id, one.version, {}, []);

    expect((await read(two.id)).tags).toHaveLength(1);
  });
});

describe('selectBotPosts', () => {
  it('상태로 거르고 본문은 빼고 총 개수를 준다', async () => {
    await insertDraft(draft, []);
    const other = await insertDraft({ ...draft, slug: 'pub' }, []);
    await db
      .update(posts)
      .set({ status: 'published' })
      .where(eq(posts.id, other.id));

    const all = await selectBotPosts({ page: 1, limit: 1 });
    expect(all.total).toBe(2);
    expect(all.items).toHaveLength(1);
    expect(all.items[0]).not.toHaveProperty('content');

    const published = await selectBotPosts({
      status: 'published',
      page: 1,
      limit: 10,
    });
    expect(published.items.map((post) => post.slug)).toEqual(['pub']);
    expect(published.total).toBe(1);
  });
});

describe('insertDraftImage', () => {
  it('초안이면 기록하고, 발행된 글이나 없는 글이면 기록하지 않는다', async () => {
    const { id } = await insertDraft(draft, []);
    const image = { key: 'k', type: 'content' as const, index: 1 };

    expect(await insertDraftImage({ postId: id, ...image })).toBe(true);
    await db.update(posts).set({ status: 'published' });
    expect(await insertDraftImage({ postId: id, ...image })).toBe(false);
    expect(await insertDraftImage({ postId: id + 999, ...image })).toBe(false);

    const rows = await db.select().from(postImages);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ postId: id, ...image });
  });
});

describe('태그 이름', () => {
  const save = async (slug: string, names: string[]) => {
    const { id } = await insertDraft({ ...draft, slug }, names);
    return (await read(id)).tags;
  };

  it('대소문자만 다른 이름은 기존 태그를 쓴다', async () => {
    const first = await save('one', ['React']);
    expect(await save('two', ['react', 'REACT'])).toEqual(first);
  });

  it('slug가 같아지는 이름도 서로 다른 태그로 만든다', async () => {
    await save('one', ['C']);
    const result = await save('two', ['C', 'C++', 'C#', 'React', 'React 훅']);
    expect(result).toHaveLength(5);
    expect(new Set(result.map((tag) => tag.slug)).size).toBe(5);
  });

  it('한글 이름 여러 개를 한 번에 만든다', async () => {
    const result = await save('one', ['회고', '일상', 'tag']);
    expect(result).toHaveLength(3);
    for (const tag of result) expect(tag.slug).toMatch(/^tag-[0-9a-f]{8}$/);
  });

  it('50자 이름도 slug 길이 제한을 넘지 않는다', async () => {
    await save('one', ['a'.repeat(50)]);
    const [second] = await save('two', [`${'a'.repeat(49)}+`]);
    expect(second.name).toBe(`${'a'.repeat(49)}+`);
  });

  it.each(['슬러그가 겹치면', '버전이 다르면'])(
    '%s 새 태그도 남지 않는다',
    async (reason) => {
      const { id } = await insertDraft(draft, []);

      if (reason === '버전이 다르면') {
        expect(await updateDraft(id, 'old', {}, ['새 태그'])).toBeNull();
      } else {
        await expect(insertDraft(draft, ['새 태그'])).rejects.toThrow();
      }
      expect(await db.select().from(tags)).toEqual([]);
    }
  );

  it('태그를 읽고 저장하는 사이 같은 태그가 만들어지면 다시 시도해 그 태그를 쓴다', async () => {
    const execute = db.execute.bind(db);
    const spy = vi.spyOn(db, 'execute').mockImplementationOnce((async (
      query: SQL
    ) => {
      await db.insert(tags).values({ name: 'React', slug: 'react' });
      return execute(query);
    }) as never);

    const result = await save('one', ['react']);

    expect(spy).toHaveBeenCalledTimes(2);
    expect(result.map((tag) => tag.name)).toEqual(['React']);
    spy.mockRestore();
  });
});
