import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { comments, posts } from '@/db/schema';
import type { Comment, CommentView } from '@/types';
import {
  getAllCommentsForAdmin,
  selectCommentsByPostId,
  softDeleteComment,
} from './comments';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));

vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

let postId: number;
let rootId: number;
let replyId: number;

beforeEach(async () => {
  await db.delete(posts);
  const [post] = await db
    .insert(posts)
    .values({ title: '제목', slug: 'post', status: 'published' })
    .returning();
  postId = post.id;

  const add = async (authorName: string, parentId: number | null) => {
    const [row] = await db
      .insert(comments)
      .values({
        postId,
        parentId,
        authorName,
        email: 'reader@example.com',
        passwordHash: 'test-hash',
        content: '내용',
      })
      .returning();
    return row.id;
  };
  rootId = await add('댓글', null);
  replyId = await add('답글', rootId);
});

const view = (id: number, authorName: string) => ({
  id,
  postId,
  authorName,
  content: '내용',
  isDeleted: false,
  isAuthor: false,
  createdAt: expect.any(Date),
});

describe('댓글 목록은 화면에서 쓰는 값만 담는다', () => {
  it('글 화면 목록', async () => {
    expect(await selectCommentsByPostId(postId)).toStrictEqual([
      {
        ...view(rootId, '댓글'),
        replies: [{ ...view(replyId, '답글'), replies: [] }],
      },
    ]);
  });

  it('관리자 목록', async () => {
    expect(await getAllCommentsForAdmin()).toStrictEqual({
      comments: [
        {
          ...view(rootId, '댓글'),
          postTitle: '제목',
          postSlug: 'post',
          postLocale: 'ko',
          replies: [view(replyId, '답글')],
        },
      ],
      total: 1,
    });
  });

  it('지운 댓글은 표시에 필요한 값만 담고, 답글은 그대로 담는다', async () => {
    await softDeleteComment(rootId);
    const blank = { ...view(rootId, ''), content: '', isDeleted: true };

    expect(await selectCommentsByPostId(postId)).toStrictEqual([
      { ...blank, replies: [{ ...view(replyId, '답글'), replies: [] }] },
    ]);
    expect((await getAllCommentsForAdmin()).comments).toStrictEqual([
      {
        ...blank,
        postTitle: '제목',
        postSlug: 'post',
        postLocale: 'ko',
        replies: [view(replyId, '답글')],
      },
    ]);
  });

  it('지운 답글도 같다. 작성자 여부는 답변 완료를 정하는 관리자 목록에만 남는다', async () => {
    await db
      .update(comments)
      .set({ isAuthor: true })
      .where(eq(comments.id, replyId));
    await softDeleteComment(replyId);
    const blank = { ...view(replyId, ''), content: '', isDeleted: true };

    expect(await selectCommentsByPostId(postId)).toStrictEqual([
      { ...view(rootId, '댓글'), replies: [{ ...blank, replies: [] }] },
    ]);
    expect((await getAllCommentsForAdmin()).comments[0].replies).toStrictEqual([
      { ...blank, isAuthor: true },
    ]);
  });

  it('DB 행을 그대로 화면에 넘기면 타입 오류가 난다', () => {
    const row = {} as Comment;
    // @ts-expect-error DB 행은 화면용 타입이 아니다
    const commentView: CommentView = row;
    expect(commentView).toBe(row);
  });
});
