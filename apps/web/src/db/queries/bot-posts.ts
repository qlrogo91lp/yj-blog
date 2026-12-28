import { and, count, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  categories,
  postImages,
  postTags,
  posts,
  series,
  tags,
} from '@/db/schema';
import type { TagSummary } from '@/types';

/** 봇이 바꿀 수 있는 열. status와 publishedAt은 넣지 않는다. */
type DraftValues = Pick<
  typeof posts.$inferInsert,
  | 'title'
  | 'slug'
  | 'content'
  | 'contentFormat'
  | 'excerpt'
  | 'metaTitle'
  | 'thumbnailUrl'
  | 'categoryId'
  | 'seriesId'
>;

type SavedDraft = { id: number; slug: string; version: string };

/**
 * 읽은 뒤 바뀌었는지 확인하는 값. updated_at을 마이크로초까지 문자열로 만든다.
 * JS Date는 밀리초까지라 DB 기본값(now())으로 만들어진 글과 비교가 어긋난다.
 */
const version = sql<string>`to_char(${posts.updatedAt}, 'YYYY-MM-DD"T"HH24:MI:SS.US')`;

const summaryColumns = {
  id: posts.id,
  title: posts.title,
  slug: posts.slug,
  status: posts.status,
  excerpt: posts.excerpt,
  publishedAt: posts.publishedAt,
  createdAt: posts.createdAt,
  updatedAt: posts.updatedAt,
  version: version.as('version'),
};

/**
 * 봇용 글 목록 (초안 포함, 최근 수정 순, 본문 제외). 캐시를 쓰지 않는다.
 */
export async function selectBotPosts({
  status,
  page,
  limit,
}: {
  status?: 'draft' | 'published';
  page: number;
  limit: number;
}) {
  const where = status ? eq(posts.status, status) : undefined;

  const [items, [{ total }]] = await Promise.all([
    db
      .select(summaryColumns)
      .from(posts)
      .where(where)
      .orderBy(desc(posts.updatedAt), desc(posts.id))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ total: count() }).from(posts).where(where),
  ]);

  return { items, total, page, limit };
}

/**
 * 봇용 글 단건. 내용과 버전이 서로 다른 시점의 값이 되지 않도록 한 문장으로 읽는다.
 */
export async function selectBotPostById(id: number) {
  const [post] = await db
    .select({
      ...summaryColumns,
      content: posts.content,
      contentFormat: posts.contentFormat,
      metaTitle: posts.metaTitle,
      thumbnailUrl: posts.thumbnailUrl,
      category: {
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
      },
      series: { id: series.id, name: series.name, slug: series.slug },
      tags: sql<TagSummary[]>`coalesce((
        select json_agg(
          json_build_object('id', ${tags.id}, 'name', ${tags.name}, 'slug', ${tags.slug})
          order by ${tags.name}
        )
        from ${postTags}
        join ${tags} on ${tags.id} = ${postTags.tagId}
        where ${postTags.postId} = ${posts.id}
      ), '[]'::json)`,
    })
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(series, eq(posts.seriesId, series.id))
    .where(eq(posts.id, id))
    .limit(1);

  return post ?? null;
}

/**
 * 초안 생성. neon-http는 대화형 트랜잭션이 없으므로 글과 태그 연결을 한 문장으로 저장한다.
 */
export async function insertDraft(
  values: DraftValues,
  tagIds: number[]
): Promise<SavedDraft> {
  const created = db
    .insert(posts)
    .values({ ...values, status: 'draft', publishedAt: null })
    .returning({ id: posts.id, slug: posts.slug, version });

  const result = await db.execute<SavedDraft>(sql`
    with created(id, slug, version) as ${created},
    linked as (
      insert into ${postTags} (post_id, tag_id)
      select created.id, ${tags.id} from created cross join ${tags}
      where ${inArray(tags.id, tagIds)}
    )
    select id, slug, version from created
  `);

  return result.rows[0];
}

/**
 * 읽은 버전 그대로인 초안만 고친다. 확인과 저장(글·태그)이 한 문장이라 그 사이에
 * 관리자 저장이나 발행이 끼어들 수 없다. 조건에 맞지 않으면 아무것도 바꾸지 않고 null.
 *
 * tagIds가 undefined면 태그를 그대로 둔다.
 */
export async function updateDraft(
  id: number,
  expectedVersion: string,
  values: Partial<DraftValues>,
  tagIds?: number[]
): Promise<SavedDraft | null> {
  const now = new Date().toISOString();
  const updated = db
    .update(posts)
    .set({
      ...values,
      // 같은 밀리초에 두 번 저장돼도 버전이 겹치지 않게 이전 값보다 항상 크게 한다
      updatedAt: sql`greatest(${now}::timestamp, ${posts.updatedAt} + interval '1 millisecond')`,
    })
    .where(
      and(
        eq(posts.id, id),
        eq(posts.status, 'draft'),
        eq(version, expectedVersion)
      )
    )
    .returning({ id: posts.id, slug: posts.slug, version });

  const syncTags =
    tagIds === undefined
      ? sql``
      : sql`,
    unlinked as (
      delete from ${postTags}
      where ${postTags.postId} in (select id from updated)
        and ${notInArray(postTags.tagId, tagIds)}
    ),
    linked as (
      insert into ${postTags} (post_id, tag_id)
      select updated.id, ${tags.id} from updated cross join ${tags}
      where ${inArray(tags.id, tagIds)}
      on conflict do nothing
    )`;

  const result = await db.execute<SavedDraft>(sql`
    with updated(id, slug, version) as ${updated}${syncTags}
    select id, slug, version from updated
  `);

  return result.rows[0] ?? null;
}

/**
 * 초안일 때만 이미지를 기록한다. 업로드하는 사이 발행되거나 지워졌으면 false.
 */
export async function insertDraftImage({
  postId,
  key,
  type,
  index,
}: {
  postId: number;
  key: string;
  type: 'thumbnail' | 'content';
  index: number;
}): Promise<boolean> {
  const result = await db.execute<{ id: number }>(sql`
    insert into ${postImages} (post_id, key, type, index)
    select ${posts.id}, ${key}, ${type}, ${index}::integer from ${posts}
    where ${and(eq(posts.id, postId), eq(posts.status, 'draft'))}
    for update
    returning id
  `);

  return result.rows.length > 0;
}

/**
 * 초안에 쓸 수 있는 카테고리. 방금 만든 것도 보이도록 캐시를 쓰지 않는다.
 */
export async function selectBotCategories() {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
    })
    .from(categories)
    .orderBy(categories.name);
}

/**
 * 초안에 쓸 수 있는 시리즈. 캐시를 쓰지 않는다.
 */
export async function selectBotSeries() {
  return db
    .select({
      id: series.id,
      name: series.name,
      slug: series.slug,
      description: series.description,
      status: series.status,
    })
    .from(series)
    .orderBy(series.name);
}

/**
 * 모든 태그(발행 전 태그 포함). 캐시를 쓰지 않는다.
 */
export async function selectBotTags(): Promise<TagSummary[]> {
  return db
    .select({ id: tags.id, name: tags.name, slug: tags.slug })
    .from(tags)
    .orderBy(tags.name);
}
