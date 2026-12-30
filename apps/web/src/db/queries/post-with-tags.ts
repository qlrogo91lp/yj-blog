import { type SQL, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { db } from '@/db';
import {
  postTags,
  postTranslationTags,
  postTranslations,
  posts,
  tags,
} from '@/db/schema';

/**
 * 글에 붙일 태그를 고른 순서대로 담는다. 숫자는 기존 태그 번호이고,
 * 새 태그는 글이 저장될 때만 함께 만들어진다.
 */
export type PostTagSelection = (number | { name: string; slug: string })[];

type PostValues = typeof posts.$inferInsert;
type SavedPost = { id: number; slug: string; version: string };

type TranslationValues = typeof postTranslations.$inferInsert;
type SavedTranslation = { id: number; version: string };

/** 태그를 붙이는 쪽. 한국어판은 글에, 영어판은 post_translations의 행에 붙는다. */
type TagLink = { table: SQL; ownerId: SQL };
const postTagLink: TagLink = { table: sql`${postTags}`, ownerId: sql`post_id` };
const translationTagLink: TagLink = {
  table: sql`${postTranslationTags}`,
  ownerId: sql`translation_id`,
};

/**
 * 읽은 뒤 바뀌었는지 확인하는 값. updated_at을 마이크로초까지 문자열로 만든다.
 * JS Date는 밀리초까지라 DB 기본값(now())으로 만들어진 글과 비교가 어긋난다.
 */
const toVersion = (updatedAt: AnyPgColumn) =>
  sql<string>`to_char(${updatedAt}, 'YYYY-MM-DD"T"HH24:MI:SS.US')`;

export const postVersion = toVersion(posts.updatedAt);
/** 영어판은 한국어판과 따로 고치므로 확인하는 값도 따로 쓴다. */
export const translationVersion = toVersion(postTranslations.updatedAt);

/** 글을 고칠 때 넣는 시각. 같은 밀리초에 두 번 저장돼도 버전이 겹치지 않게 이전 값보다 항상 크게 한다. */
export const nextUpdatedAt = (updatedAt: AnyPgColumn) =>
  sql`greatest(${new Date().toISOString()}::timestamp, ${updatedAt} + interval '1 millisecond')`;

const savedPostColumns = {
  id: posts.id,
  slug: posts.slug,
  version: postVersion,
};
const savedTranslationColumns = {
  id: postTranslations.id,
  version: translationVersion,
};

/** 값이 없으면 빈 목록이 되는 한 열·두 열짜리 테이블 식. */
function rowsOrEmpty(rows: SQL[], empty: SQL): SQL {
  return rows.length > 0
    ? sql`values ${sql.join(rows, sql`, `)}`
    : sql`${empty} where false`;
}

/**
 * 글이나 영어판의 저장과 태그 연결을 한 문장으로 실행한다.
 * save의 returning은 columns와 같은 순서여야 하고 첫 열이 태그를 붙일 번호다.
 *
 * neon-http는 대화형 트랜잭션이 없다. 나눠 실행하면 그 사이에 읽은 쪽이 새 글과 옛 태그를
 * 함께 받는다. 저장된 글이 없거나 문장이 실패하면 태그도 만들어지거나 바뀌지 않는다.
 *
 * 태그 연결은 모두 떼고 고른 순서대로 다시 넣는다. 다만 연결 테이블에 순서 열이 없어
 * 읽는 순서까지 보장되지는 않는다.
 */
async function saveWithTags<T extends { id: number }>(
  columns: SQL,
  save: SQL,
  link: TagLink,
  selection?: PostTagSelection
): Promise<T | null> {
  let syncTags = sql``;

  if (selection) {
    const newTagRows: SQL[] = [];
    const tagIdRows: SQL[] = [];
    [...new Set(selection)].forEach((tag, position) => {
      if (typeof tag === 'number') {
        tagIdRows.push(sql`(${position}::integer, ${tag}::integer)`);
      } else {
        newTagRows.push(
          sql`(${position}::integer, ${tag.name}::text, ${tag.slug}::text)`
        );
      }
    });

    syncTags = sql`,
    new_tags(position, name, slug) as (${rowsOrEmpty(
      newTagRows,
      sql`select null::integer, null::text, null::text`
    )}),
    created_tags as (
      insert into ${tags} (name, slug)
      select new_tags.name, new_tags.slug from saved cross join new_tags
      returning id, name
    ),
    existing_tags(position, id) as (${rowsOrEmpty(
      tagIdRows,
      sql`select null::integer, null::integer`
    )}),
    wanted_tags as (
      select position, id from existing_tags
      union all
      select new_tags.position, created_tags.id
      from created_tags join new_tags on new_tags.name = created_tags.name
    ),
    unlinked as (
      delete from ${link.table}
      where ${link.ownerId} in (select id from saved)
      returning tag_id
    ),
    linked as (
      insert into ${link.table} (${link.ownerId}, tag_id)
      select saved.id, wanted_tags.id
      from saved cross join wanted_tags
      -- 옛 연결을 모두 지운 뒤에 넣도록 unlinked를 먼저 끝까지 읽는다
      cross join (select count(*) from unlinked) as removed
      order by wanted_tags.position
    )`;
  }

  const result = await db.execute<T>(sql`
    with saved(${columns}) as ${save}${syncTags}
    select ${columns} from saved
  `);

  return result.rows[0] ?? null;
}

const savePostWithTags = (save: SQL, selection?: PostTagSelection) =>
  saveWithTags<SavedPost>(sql`id, slug, version`, save, postTagLink, selection);

const saveTranslationWithTags = (save: SQL, selection?: PostTagSelection) =>
  saveWithTags<SavedTranslation>(
    sql`id, version`,
    save,
    translationTagLink,
    selection
  );

/** 글을 만들고 태그를 붙인다. */
export async function insertPostWithTags(
  values: PostValues,
  selection: PostTagSelection
): Promise<SavedPost> {
  const saved = await savePostWithTags(
    sql`${db.insert(posts).values(values).returning(savedPostColumns)}`,
    selection
  );
  if (!saved) throw new Error('저장된 글이 없습니다');
  return saved;
}

/**
 * 조건에 맞는 글을 고치고 태그를 통째로 바꾼다. 조건에 맞는 글이 없으면 null.
 * selection이 없으면 태그를 그대로 둔다.
 */
export async function updatePostWithTags(
  where: SQL | undefined,
  values: Partial<PostValues>,
  selection?: PostTagSelection
): Promise<SavedPost | null> {
  const update = db
    .update(posts)
    .set({ ...values, updatedAt: nextUpdatedAt(posts.updatedAt) })
    .where(where)
    .returning(savedPostColumns);

  return savePostWithTags(sql`${update}`, selection);
}

/** 영어판을 만들고 태그를 붙인다. 이미 있거나 글이 없으면 제약 조건 오류를 던진다. */
export async function insertTranslationWithTags(
  values: TranslationValues,
  selection: PostTagSelection
): Promise<SavedTranslation> {
  const saved = await saveTranslationWithTags(
    sql`${db.insert(postTranslations).values(values).returning(savedTranslationColumns)}`,
    selection
  );
  if (!saved) throw new Error('저장된 영어판이 없습니다');
  return saved;
}

/**
 * 조건에 맞는 영어판을 고치고 태그를 통째로 바꾼다. 조건에 맞는 영어판이 없으면 null.
 * selection이 없으면 태그를 그대로 둔다. 한국어판은 건드리지 않는다.
 */
export async function updateTranslationWithTags(
  where: SQL | undefined,
  values: Partial<TranslationValues>,
  selection?: PostTagSelection
): Promise<SavedTranslation | null> {
  const update = db
    .update(postTranslations)
    .set({ ...values, updatedAt: nextUpdatedAt(postTranslations.updatedAt) })
    .where(where)
    .returning(savedTranslationColumns);

  return saveTranslationWithTags(sql`${update}`, selection);
}
