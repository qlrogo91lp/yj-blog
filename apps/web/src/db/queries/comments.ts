import { unstable_cache } from 'next/cache';
import {
  and,
  count,
  desc,
  eq,
  inArray,
  isNull,
  notExists,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '@/db';
import { CACHE_TAGS } from '@/db/cache-tags';
import { comments, postTranslations, posts } from '@/db/schema';
import type { PostLocale } from '@/lib/post-locale';
import type {
  AdminCommentThread,
  CommentView,
  CommentWithReplies,
} from '@/types';
import { isEnglishOfPost } from './post-translations';

// 화면에 넘기는 칸. 여기에 더한 칸은 브라우저까지 나간다.
// 지운 댓글은 표시에 필요한 값만 넘기고 나머지는 비운다
const commentViewColumns = {
  id: comments.id,
  postId: comments.postId,
  authorName: sql<string>`case when ${comments.isDeleted} then '' else ${comments.authorName} end`,
  content: sql<string>`case when ${comments.isDeleted} then '' else ${comments.content} end`,
  isDeleted: comments.isDeleted,
  isAuthor: sql<boolean>`${comments.isAuthor} and not ${comments.isDeleted}`,
  createdAt: comments.createdAt,
};

// 관리자 답글을 지워도 "답변 완료"가 그대로이려면 작성자 여부가 필요하다
const adminCommentViewColumns = {
  ...commentViewColumns,
  isAuthor: comments.isAuthor,
};

async function selectCommentsByPostIdUncached(
  postId: number
): Promise<CommentWithReplies[]> {
  const allComments = await db
    .select({ comment: commentViewColumns, parentId: comments.parentId })
    .from(comments)
    .where(eq(comments.postId, postId))
    .orderBy(comments.createdAt);

  const map = new Map<number, CommentWithReplies>();
  const roots: CommentWithReplies[] = [];

  for (const { comment } of allComments) {
    map.set(comment.id, { ...comment, replies: [] });
  }

  for (const { comment, parentId } of allComments) {
    const node = map.get(comment.id)!;
    if (parentId === null) {
      roots.push(node);
    } else {
      map.get(parentId)?.replies.push(node);
    }
  }

  return roots;
}

/**
 * 특정 글의 댓글 목록을 트리 구조로 반환
 * 소프트 삭제된 댓글은 포함 (대댓글이 있으면 "삭제된 댓글"로 표시해야 하므로)
 */
export async function selectCommentsByPostId(
  postId: number
): Promise<CommentWithReplies[]> {
  return unstable_cache(
    () => selectCommentsByPostIdUncached(postId),
    ['comments-by-post-v3', String(postId)],
    { tags: [CACHE_TAGS.comments] }
  )();
}

/**
 * 댓글 작성
 */
export async function insertComment(data: {
  postId: number;
  parentId?: number | null;
  authorName: string;
  email?: string | null;
  passwordHash: string;
  content: string;
  isAuthor?: boolean;
  locale: PostLocale;
}): Promise<void> {
  await db.insert(comments).values({
    postId: data.postId,
    parentId: data.parentId ?? null,
    authorName: data.authorName,
    email: data.email ?? null,
    passwordHash: data.passwordHash,
    content: data.content,
    isAuthor: data.isAuthor ?? false,
    locale: data.locale,
  });
}

/**
 * 댓글이 달린 글의 번호. 지운 댓글도 찾는다
 */
export async function selectCommentPostId(
  commentId: number
): Promise<number | undefined> {
  const result = await db
    .select({ postId: comments.postId })
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);

  return result[0]?.postId;
}

/**
 * 비밀번호 확인용 조회 (서버 전용)
 */
export async function selectCommentPasswordHash(
  commentId: number
): Promise<{ passwordHash: string } | undefined> {
  const result = await db
    .select({ passwordHash: comments.passwordHash })
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);

  return result[0];
}

/**
 * 답글이 달린 댓글의 메일 주소와 언어 (서버 전용). 지운 댓글의 주소는 돌려주지 않는다
 */
export async function selectReplyTarget(
  commentId: number
): Promise<{ email: string | null; locale: PostLocale } | undefined> {
  const result = await db
    .select({
      email: sql<
        string | null
      >`case when ${comments.isDeleted} then null else ${comments.email} end`,
      locale: comments.locale,
    })
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);

  return result[0];
}

/**
 * 댓글 소프트 삭제
 */
export async function softDeleteComment(commentId: number): Promise<void> {
  await db
    .update(comments)
    .set({ isDeleted: true, updatedAt: new Date() })
    .where(eq(comments.id, commentId));
}

/**
 * 관리자용 댓글 스레드 조회 — 최상위 댓글을 페이지네이션 기준으로 삼고,
 * 그 안에 속한 답글을 전부 함께 반환한다 (post title/slug와 링크할 언어판 포함)
 */
export const getAllCommentsForAdmin = unstable_cache(
  async (
    page = 1,
    limit = 20
  ): Promise<{ comments: AdminCommentThread[]; total: number }> => {
    const offset = (page - 1) * limit;

    const [topLevelRows, totalResult] = await Promise.all([
      db
        .select({
          comment: adminCommentViewColumns,
          postTitle: posts.title,
          postSlug: posts.slug,
          postLocale: sql<PostLocale>`case
            when ${posts.status} <> 'published' and ${postTranslations.status} = 'published'
            then 'en' else 'ko' end`,
        })
        .from(comments)
        .innerJoin(posts, eq(comments.postId, posts.id))
        .leftJoin(postTranslations, isEnglishOfPost)
        .where(isNull(comments.parentId))
        .orderBy(desc(comments.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(comments)
        .where(isNull(comments.parentId)),
    ]);

    const topLevelIds = topLevelRows.map(({ comment }) => comment.id);
    const replyRows =
      topLevelIds.length > 0
        ? await db
            .select({
              comment: adminCommentViewColumns,
              parentId: comments.parentId,
            })
            .from(comments)
            .where(inArray(comments.parentId, topLevelIds))
            .orderBy(comments.createdAt)
        : [];

    const repliesByParent = new Map<number, CommentView[]>();
    for (const { comment, parentId } of replyRows) {
      const list = repliesByParent.get(parentId!) ?? [];
      list.push(comment);
      repliesByParent.set(parentId!, list);
    }

    return {
      comments: topLevelRows.map(({ comment, ...post }) => ({
        ...comment,
        ...post,
        replies: repliesByParent.get(comment.id) ?? [],
      })),
      total: totalResult[0].total,
    };
  },
  ['admin-comments-list-v4'], // v4: postLocale 추가. 글의 공개 상태를 따르므로 글이 바뀌어도 갱신한다
  { tags: [CACHE_TAGS.comments, CACHE_TAGS.posts] }
);

const replyComments = alias(comments, 'reply_comments');

/**
 * 답변 대기 중인 최상위 댓글 수 — 대댓글 중 관리자 답글(isAuthor=true)이
 * 하나도 없는, 삭제되지 않은 최상위 댓글의 개수. 사이드바 뱃지에 쓰인다.
 */
export async function getPendingReplyCount(): Promise<number> {
  const result = await db
    .select({ value: count() })
    .from(comments)
    .where(
      and(
        isNull(comments.parentId),
        eq(comments.isDeleted, false),
        notExists(
          db
            .select({ id: replyComments.id })
            .from(replyComments)
            .where(
              and(
                eq(replyComments.parentId, comments.id),
                eq(replyComments.isAuthor, true)
              )
            )
        )
      )
    );

  return result[0].value;
}

/**
 * 답변 대기 댓글 — 사이드바 뱃지(getPendingReplyCount)와 동일한 조건으로 목록을 뽑는다.
 */
export const selectPendingComments = unstable_cache(
  async (limit = 5) => {
    const rows = await db
      .select({
        id: comments.id,
        content: comments.content,
        createdAt: comments.createdAt,
        postTitle: posts.title,
      })
      .from(comments)
      .innerJoin(posts, eq(comments.postId, posts.id))
      .where(
        and(
          isNull(comments.parentId),
          eq(comments.isDeleted, false),
          notExists(
            db
              .select({ id: replyComments.id })
              .from(replyComments)
              .where(
                and(
                  eq(replyComments.parentId, comments.id),
                  eq(replyComments.isAuthor, true)
                )
              )
          )
        )
      )
      .orderBy(desc(comments.createdAt))
      .limit(limit);

    return rows;
  },
  ['admin-pending-comments'],
  { tags: [CACHE_TAGS.comments] }
);
