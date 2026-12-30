import { and, count, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  categories,
  postImages,
  postTags,
  postTranslations,
  posts,
  series,
  tags,
} from '@/db/schema';
import { findConstraint } from '@/lib/db-error';
import type { TagSummary } from '@/types';
import {
  type PostTagSelection,
  insertPostWithTags,
  postVersion,
  updatePostWithTags,
} from './post-with-tags';
import { selectPostTagSelection } from './tags';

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

const summaryColumns = {
  id: posts.id,
  title: posts.title,
  slug: posts.slug,
  status: posts.status,
  excerpt: posts.excerpt,
  publishedAt: posts.publishedAt,
  createdAt: posts.createdAt,
  updatedAt: posts.updatedAt,
  version: postVersion.as('version'),
  english: { status: postTranslations.status },
};

const joinEnglish = and(
  eq(postTranslations.postId, posts.id),
  eq(postTranslations.locale, 'en')
);

/** 영어판이 있는지와 그 상태. 없으면 `{ en: null }`이다. */
function toBotPost<T extends { english: unknown }>({ english, ...post }: T) {
  return { ...post, translations: { en: english } };
}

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
      .leftJoin(postTranslations, joinEnglish)
      .where(where)
      .orderBy(desc(posts.updatedAt), desc(posts.id))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ total: count() }).from(posts).where(where),
  ]);

  return { items: items.map(toBotPost), total, page, limit };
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
    .leftJoin(postTranslations, joinEnglish)
    .where(eq(posts.id, id))
    .limit(1);

  return post ? toBotPost(post) : null;
}

const tagRaceConstraints = [
  'tags_name_unique',
  'tags_slug_unique',
  'post_tags_tag_id_tags_id_fk',
  'post_translation_tags_tag_id_tags_id_fk',
];

/**
 * 태그 이름을 번호로 바꿔 저장한다. 그 사이 같은 태그가 만들어지거나 지워지면
 * 저장 문장이 통째로 실패하므로 태그를 다시 읽고 시도한다.
 */
export async function saveWithTagNames<T>(
  names: string[],
  save: (selection: PostTagSelection) => Promise<T>
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await save(await selectPostTagSelection(names));
    } catch (error) {
      const constraint = findConstraint(error);
      const isTagRace =
        constraint !== null && tagRaceConstraints.includes(constraint);
      if (!isTagRace || attempt === 3) throw error;
    }
  }
}

/** 초안을 만든다. 저장에 실패하면 새 태그도 남지 않는다. */
export async function insertDraft(values: DraftValues, tagNames: string[]) {
  return saveWithTagNames(tagNames, (selection) =>
    insertPostWithTags(
      { ...values, status: 'draft', publishedAt: null },
      selection
    )
  );
}

/**
 * 읽은 버전 그대로인 초안만 고친다. 확인과 저장(글·태그)이 한 문장이라 그 사이에
 * 관리자 저장이나 발행이 끼어들 수 없다. 조건에 맞지 않으면 아무것도 바꾸지 않고 null.
 *
 * tagNames가 undefined면 태그를 그대로 둔다.
 */
export async function updateDraft(
  id: number,
  expectedVersion: string,
  values: Partial<DraftValues>,
  tagNames?: string[]
) {
  const where = and(
    eq(posts.id, id),
    eq(posts.status, 'draft'),
    eq(postVersion, expectedVersion)
  );

  return tagNames === undefined
    ? updatePostWithTags(where, values)
    : saveWithTagNames(tagNames, (selection) =>
        updatePostWithTags(where, values, selection)
      );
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
