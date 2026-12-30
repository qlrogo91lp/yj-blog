import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  postTranslationTags,
  postTranslations,
  posts,
  tags,
} from '@/db/schema';
import type { TagSummary } from '@/types';
import { saveWithTagNames } from './bot-posts';
import {
  insertTranslationWithTags,
  translationVersion,
  updateTranslationWithTags,
} from './post-with-tags';

/** 봇이 바꿀 수 있는 열. status와 publishedAt은 넣지 않는다. */
type TranslationDraftValues = Pick<
  typeof postTranslations.$inferInsert,
  'title' | 'content' | 'contentFormat' | 'excerpt' | 'metaTitle'
>;

/**
 * 봇용 영어판 단건. 내용과 버전이 서로 다른 시점의 값이 되지 않도록 한 문장으로 읽는다.
 * 글이 없으면 null, 글은 있고 영어판이 없으면 `{ translation: null }`.
 */
export async function selectBotTranslation(postId: number) {
  const [row] = await db
    .select({
      postId: posts.id,
      slug: posts.slug,
      translation: {
        locale: postTranslations.locale,
        title: postTranslations.title,
        content: postTranslations.content,
        contentFormat: postTranslations.contentFormat,
        excerpt: postTranslations.excerpt,
        metaTitle: postTranslations.metaTitle,
        status: postTranslations.status,
        publishedAt: postTranslations.publishedAt,
        createdAt: postTranslations.createdAt,
        updatedAt: postTranslations.updatedAt,
      },
      version: translationVersion.as('version'),
      tags: sql<TagSummary[]>`coalesce((
        select json_agg(
          json_build_object('id', ${tags.id}, 'name', ${tags.name}, 'slug', ${tags.slug})
          order by ${tags.name}
        )
        from ${postTranslationTags}
        join ${tags} on ${tags.id} = ${postTranslationTags.tagId}
        where ${postTranslationTags.translationId} = ${postTranslations.id}
      ), '[]'::json)`,
    })
    .from(posts)
    .leftJoin(
      postTranslations,
      and(
        eq(postTranslations.postId, posts.id),
        eq(postTranslations.locale, 'en')
      )
    )
    .where(eq(posts.id, postId))
    .limit(1);
  if (!row) return null;

  const { translation, ...rest } = row;
  return { translation: translation && { ...rest, ...translation } };
}

/** 영어 초안을 만든다. 저장에 실패하면 새 태그도 남지 않는다. */
export async function insertTranslationDraft(
  postId: number,
  values: TranslationDraftValues,
  tagNames: string[]
) {
  return saveWithTagNames(tagNames, (selection) =>
    insertTranslationWithTags(
      { ...values, postId, locale: 'en', status: 'draft', publishedAt: null },
      selection
    )
  );
}

/**
 * 읽은 버전 그대로인 영어 초안만 고친다. 확인과 저장(내용·태그)이 한 문장이라 그 사이에
 * 발행이 끼어들 수 없다. 조건에 맞지 않으면 아무것도 바꾸지 않고 null.
 * 한국어판의 상태는 보지 않는다. tagNames가 undefined면 태그를 그대로 둔다.
 */
export async function updateTranslationDraft(
  postId: number,
  expectedVersion: string,
  values: Partial<TranslationDraftValues>,
  tagNames?: string[]
) {
  const where = and(
    eq(postTranslations.postId, postId),
    eq(postTranslations.locale, 'en'),
    eq(postTranslations.status, 'draft'),
    eq(translationVersion, expectedVersion)
  );

  return tagNames === undefined
    ? updateTranslationWithTags(where, values)
    : saveWithTagNames(tagNames, (selection) =>
        updateTranslationWithTags(where, values, selection)
      );
}
