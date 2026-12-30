import { revalidateTag } from 'next/cache';
import { asc } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { comments, posts } from '@/db/schema';
import { sendReplyNotification } from '@/lib/email';
import { addComment } from './add-comment';
import { removeComment } from './remove-comment';

vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('@/lib/discord', () => ({
  sendCommentNotification: vi.fn(async () => undefined),
}));
vi.mock('@/lib/email', () => ({
  sendReplyNotification: vi.fn(async () => undefined),
}));
vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

const input = { authorName: '독자', password: 'secret', content: '내용' };
let postId: number;

const readComments = () => db.select().from(comments).orderBy(asc(comments.id));

beforeEach(async () => {
  vi.mocked(revalidateTag).mockClear();
  vi.mocked(sendReplyNotification).mockClear();
  await db.delete(posts);
  const [post] = await db
    .insert(posts)
    .values({ title: '제목', slug: 'post', status: 'published' })
    .returning();
  postId = post.id;
});

describe('댓글 쓰기와 삭제', () => {
  it('성공 여부만 돌려주고, 답글이 달리면 부모 댓글 작성자에게만 알린다', async () => {
    const email = 'parent@example.com';
    expect(
      await addComment(postId, 'post', { ...input, email }, 'ko')
    ).toStrictEqual({ success: true });
    expect(sendReplyNotification).not.toHaveBeenCalled();

    const [parent] = await readComments();
    const reply = { ...input, email: 'reply@example.com', parentId: parent.id };
    expect(await addComment(postId, 'post', reply, 'ko')).toStrictEqual({
      success: true,
    });
    expect(sendReplyNotification).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: email, postSlug: 'post' })
    );
  });

  it('부모 댓글에 이메일이 없으면 알리지 않는다', async () => {
    await addComment(postId, 'post', input, 'ko');
    const [parent] = await readComments();
    await addComment(postId, 'post', { ...input, parentId: parent.id }, 'ko');
    expect(sendReplyNotification).not.toHaveBeenCalled();
  });

  it('지워진 댓글에 답글이 달리면 알리지 않는다', async () => {
    const email = 'parent@example.com';
    await addComment(postId, 'post', { ...input, email }, 'ko');
    const [parent] = await readComments();
    await removeComment(parent.id, 'post', { password: 'secret' }, 'ko');

    const reply = { ...input, parentId: parent.id };
    expect(await addComment(postId, 'post', reply, 'ko')).toEqual({
      success: true,
    });
    expect(sendReplyNotification).not.toHaveBeenCalled();
  });

  it('비밀번호가 맞을 때만 지운다', async () => {
    await addComment(postId, 'post', input, 'ko');
    const [comment] = await readComments();

    expect(
      await removeComment(comment.id, 'post', { password: 'wrong' }, 'ko')
    ).toStrictEqual({ success: false, error: '비밀번호가 올바르지 않습니다' });
    expect((await readComments())[0].isDeleted).toBe(false);

    expect(
      await removeComment(comment.id, 'post', { password: 'secret' }, 'ko')
    ).toStrictEqual({ success: true });
    expect((await readComments())[0].isDeleted).toBe(true);
  });

  it('쓰거나 지우면 댓글 캐시를 바로 만료시킨다', async () => {
    await addComment(postId, 'post', input, 'ko');
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([
      ['comments', { expire: 0 }],
    ]);

    vi.mocked(revalidateTag).mockClear();
    const [comment] = await readComments();
    await removeComment(comment.id, 'post', { password: 'secret' }, 'ko');
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([
      ['comments', { expire: 0 }],
    ]);
  });

  it('없는 댓글은 지울 수 없다', async () => {
    expect(
      await removeComment(999999, 'post', { password: 'secret' }, 'ko')
    ).toStrictEqual({ success: false, error: '댓글을 찾을 수 없습니다' });
  });
});
