import { revalidatePath, revalidateTag } from 'next/cache';
import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addAdminReply } from '@/app/admin/comments/_services/add-admin-reply';
import { db } from '@/db';
import * as commentQueries from '@/db/queries/comments';
import { comments, postTranslations, posts } from '@/db/schema';
import { sendReplyNotification } from '@/lib/email';
import type { PostLocale } from '@/lib/post-locale';
import { addComment } from './add-comment';
import { removeComment } from './remove-comment';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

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

const input = {
  authorName: 'Alex',
  email: '',
  password: 'secret',
  content: 'Hi',
};

let postId: number;

const add = (override: object, locale: PostLocale) =>
  addComment(postId, 'post', { ...input, ...override }, locale);

const expectBothPathsRevalidated = () => {
  expect(revalidateTag).toHaveBeenCalledWith('comments', { expire: 0 });
  expect(revalidatePath).toHaveBeenCalledWith('/posts/post');
  expect(revalidatePath).toHaveBeenCalledWith('/en/posts/post');
};

beforeEach(async () => {
  vi.mocked(revalidateTag).mockClear();
  vi.mocked(sendReplyNotification).mockClear();
  vi.mocked(revalidatePath).mockClear();
  await db.delete(posts);
  const [post] = await db
    .insert(posts)
    .values({ title: '제목', slug: 'post', status: 'published' })
    .returning();
  postId = post.id;
  await db.insert(postTranslations).values({
    postId,
    locale: 'en',
    title: 'Title',
    status: 'published',
  });
});

describe('두 언어판이 같은 댓글을 쓴다', () => {
  it('어느 언어에서 달아도 같은 목록에 들어가고 두 주소가 모두 갱신된다', async () => {
    for (const locale of ['ko', 'en'] as const) {
      vi.mocked(revalidatePath).mockClear();
      expect(await add({ content: locale }, locale)).toEqual({ success: true });
      expectBothPathsRevalidated();
    }

    const list = await commentQueries.selectCommentsByPostId(postId);
    expect(list.map(({ content }) => content)).toEqual(['ko', 'en']);
  });

  it('한국어판이 초안이어도 영어 글에서 댓글을 달 수 있다', async () => {
    await db.update(posts).set({ status: 'draft' });
    expect(await add({}, 'en')).toEqual({ success: true });
  });

  it('지우거나 관리자가 답글을 달아도 두 주소가 모두 갱신된다', async () => {
    await add({}, 'en');
    const [comment] = await db.select().from(comments);

    vi.mocked(revalidatePath).mockClear();
    await addAdminReply(postId, 'post', comment.id, { content: '답글' });
    expectBothPathsRevalidated();

    vi.mocked(revalidatePath).mockClear();
    const result = await removeComment(
      comment.id,
      'post',
      { password: 'secret' },
      'en'
    );
    expect(result).toEqual({ success: true });
    expectBothPathsRevalidated();
  });
});

describe('영어 글에서 쓰고 지울 때', () => {
  it('성공 여부만 돌려주고, 답글이 달리면 부모 댓글 작성자에게만 알린다', async () => {
    const email = 'parent@example.com';
    expect(await add({ email }, 'en')).toStrictEqual({ success: true });
    expect(sendReplyNotification).not.toHaveBeenCalled();

    const [parent] = await db.select().from(comments);
    const reply = { email: 'reply@example.com', parentId: parent.id };
    expect(await add(reply, 'en')).toStrictEqual({ success: true });
    expect(sendReplyNotification).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: email, postSlug: 'post' })
    );

    const remove = (password: string) =>
      removeComment(parent.id, 'post', { password }, 'en');
    expect(await remove('wrong')).toStrictEqual({
      success: false,
      error: 'Incorrect password',
    });
    expect(await remove('secret')).toStrictEqual({ success: true });
  });
});

describe('오류 문장', () => {
  const longName = 'a'.repeat(51);
  const longPassword = 'a'.repeat(101);
  const longContent = 'a'.repeat(2001);

  it.each([
    [{ authorName: '' }, '이름을 입력해주세요', 'Enter your name'],
    [
      { authorName: longName },
      '이름은 50자 이하여야 합니다',
      'Name must be 50 characters or fewer',
    ],
    [
      { email: 'not-email' },
      '올바른 이메일 형식이 아닙니다',
      'Enter a valid email address',
    ],
    [
      { password: 'abc' },
      '비밀번호는 최소 4자 이상이어야 합니다',
      'Password must be at least 4 characters',
    ],
    [
      { password: longPassword },
      '비밀번호는 100자 이하여야 합니다',
      'Password must be 100 characters or fewer',
    ],
    [{ content: '' }, '댓글을 입력해주세요', 'Enter a comment'],
    [
      { content: longContent },
      '댓글은 2000자 이하여야 합니다',
      'Comment must be 2,000 characters or fewer',
    ],
  ])('%j', async (override, ko, en) => {
    expect(await add(override, 'ko')).toEqual({ success: false, error: ko });
    expect(await add(override, 'en')).toEqual({ success: false, error: en });
  });

  it('댓글 저장에 실패했을 때', async () => {
    const insert = vi
      .spyOn(commentQueries, 'insertComment')
      .mockRejectedValue(new Error('db'));
    expect(await add({}, 'ko')).toMatchObject({
      error: '댓글 작성에 실패했습니다',
    });
    expect(await add({}, 'en')).toMatchObject({
      error: "Couldn't post your comment",
    });
    insert.mockRestore();
  });

  it('댓글을 지울 수 없을 때', async () => {
    const [comment] = await db
      .insert(comments)
      .values({
        postId,
        authorName: 'Alex',
        passwordHash: await bcrypt.hash('secret', 4),
        content: 'Hi',
      })
      .returning();
    const cases = [
      [
        comment.id,
        { password: '' },
        '비밀번호를 입력해주세요',
        'Enter your password',
      ],
      [
        comment.id,
        { password: 'wrong' },
        '비밀번호가 올바르지 않습니다',
        'Incorrect password',
      ],
      [
        999999,
        { password: 'secret' },
        '댓글을 찾을 수 없습니다',
        'Comment not found',
      ],
    ] as const;

    for (const [id, data, ko, en] of cases) {
      expect(await removeComment(id, 'post', data, 'ko')).toEqual({
        success: false,
        error: ko,
      });
      expect(await removeComment(id, 'post', data, 'en')).toEqual({
        success: false,
        error: en,
      });
    }
  });

  it('모르는 언어 값이 오면 한국어로 답하고 저장과 삭제는 그대로 한다', async () => {
    const unknown = 'fr' as PostLocale;
    expect(await add({ authorName: '' }, unknown)).toEqual({
      success: false,
      error: '이름을 입력해주세요',
    });
    expect(await add({}, unknown)).toEqual({ success: true });

    const [comment] = await db.select().from(comments);
    const remove = (password: string) =>
      removeComment(comment.id, 'post', { password }, unknown);
    expect(await remove('wrong')).toEqual({
      success: false,
      error: '비밀번호가 올바르지 않습니다',
    });
    expect(await remove('secret')).toEqual({ success: true });
  });
});
