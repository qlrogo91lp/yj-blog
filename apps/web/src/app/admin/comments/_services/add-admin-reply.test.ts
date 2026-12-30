import { revalidateTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addAdminReply } from './add-admin-reply';

const authState = vi.hoisted(() => ({ userId: 'user_test' as string | null }));
vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: authState.userId })),
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

const insertCommentMock = vi.fn(async (..._args: unknown[]) => ({ id: 1 }));
const selectReplyTargetMock = vi.fn(
  async (..._args: unknown[]) =>
    undefined as { email: string | null; locale: string } | undefined
);
vi.mock('@/db/queries/comments', () => ({
  insertComment: (...args: unknown[]) => insertCommentMock(...args),
  selectReplyTarget: (...args: unknown[]) => selectReplyTargetMock(...args),
}));

const selectPublicPostMock = vi.fn(async (..._args: unknown[]) => ({
  id: 1,
  title: '테스트 글',
  slug: 'my-post',
  locale: 'ko',
}));
vi.mock('@/db/queries/post-translations', () => ({
  selectPublicPost: (...args: unknown[]) => selectPublicPostMock(...args),
}));

const getBlogSettingsMock = vi.fn(
  async (): Promise<{ blogName: string } | undefined> => ({
    blogName: '운영자블로그',
  })
);
vi.mock('@/db/queries/settings', () => ({
  getBlogSettings: () => getBlogSettingsMock(),
}));

const sendReplyNotificationMock = vi.fn(async (..._args: unknown[]) => {});
vi.mock('@/lib/email', () => ({
  sendReplyNotification: (...args: unknown[]) =>
    sendReplyNotificationMock(...args),
}));

describe('addAdminReply', () => {
  beforeEach(() => {
    authState.userId = 'user_test';
    insertCommentMock.mockClear();
    selectReplyTargetMock.mockReset();
    selectReplyTargetMock.mockResolvedValue(undefined);
    selectPublicPostMock.mockClear();
    getBlogSettingsMock.mockClear();
    sendReplyNotificationMock.mockClear();
  });

  it('로그인하지 않았으면 실패하고 댓글을 남기지 않는다', async () => {
    authState.userId = null;
    const result = await addAdminReply(1, 'my-post', 10, { content: '답글' });
    expect(result).toEqual({ success: false, error: '인증이 필요합니다' });
    expect(insertCommentMock).not.toHaveBeenCalled();
  });

  it('내용이 비어있으면 실패한다', async () => {
    const result = await addAdminReply(1, 'my-post', 10, { content: '' });
    expect(result.success).toBe(false);
    expect(insertCommentMock).not.toHaveBeenCalled();
  });

  it('성공하면 블로그 이름을 작성자명으로, isAuthor=true로 댓글을 남긴다', async () => {
    const result = await addAdminReply(1, 'my-post', 10, {
      content: '답글입니다',
    });
    expect(result).toEqual({ success: true, isMailSkipped: false });
    expect(insertCommentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        postId: 1,
        parentId: 10,
        authorName: '운영자블로그',
        content: '답글입니다',
        isAuthor: true,
      })
    );
  });

  it('댓글 캐시를 바로 만료시킨다', async () => {
    vi.mocked(revalidateTag).mockClear();
    await addAdminReply(1, 'my-post', 10, { content: '답글입니다' });
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([
      ['comments', { expire: 0 }],
    ]);
  });

  it('블로그 설정이 없으면 작성자명을 "운영자"로 대체한다', async () => {
    getBlogSettingsMock.mockResolvedValue(undefined);
    await addAdminReply(1, 'my-post', 10, { content: '답글입니다' });
    expect(insertCommentMock).toHaveBeenCalledWith(
      expect.objectContaining({ authorName: '운영자' })
    );
  });

  it('부모 댓글에 이메일이 있으면 답글 알림 이메일을 보낸다', async () => {
    selectReplyTargetMock.mockResolvedValue({
      email: 'parent@example.com',
      locale: 'ko',
    });
    await addAdminReply(1, 'my-post', 10, { content: '답글입니다' });
    expect(sendReplyNotificationMock).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'parent@example.com' })
    );
  });

  it('부모 댓글에 이메일이 없으면 알림을 보내지 않는다', async () => {
    selectReplyTargetMock.mockResolvedValue({ email: null, locale: 'ko' });
    await addAdminReply(1, 'my-post', 10, { content: '답글입니다' });
    expect(sendReplyNotificationMock).not.toHaveBeenCalled();
  });

  it('답하는 댓글을 찾지 못해도 한국어 답글로 저장한다', async () => {
    expect(
      await addAdminReply(1, 'my-post', 10, { content: '답글입니다' })
    ).toMatchObject({ success: true });
    expect(insertCommentMock).toHaveBeenCalledWith(
      expect.objectContaining({ locale: 'ko' })
    );
    expect(selectPublicPostMock).toHaveBeenCalledWith(1, 'ko');
  });

  it('DB 저장 중 예외가 발생하면 실패를 반환한다', async () => {
    insertCommentMock.mockRejectedValueOnce(new Error('db error'));
    const result = await addAdminReply(1, 'my-post', 10, {
      content: '답글입니다',
    });
    expect(result).toEqual({
      success: false,
      error: '답글 작성에 실패했습니다',
    });
  });
});
