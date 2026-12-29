import { revalidateTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { softDeleteComment } from '@/db/queries/comments';
import { isAdmin } from '@/lib/admin-auth';
import { removeComment } from './remove-comment';

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('@/db/queries/comments', () => ({ softDeleteComment: vi.fn() }));
vi.mock('@/lib/admin-auth', () => ({ isAdmin: vi.fn(async () => true) }));

beforeEach(() => vi.clearAllMocks());

describe('removeComment', () => {
  it('댓글을 지우고 댓글 캐시를 바로 만료시킨다', async () => {
    expect(await removeComment(10)).toEqual({ success: true });
    expect(softDeleteComment).toHaveBeenCalledWith(10);
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([
      ['comments', { expire: 0 }],
    ]);
  });

  it('관리자가 아니면 지우지 않는다', async () => {
    vi.mocked(isAdmin).mockResolvedValueOnce(false);
    expect((await removeComment(10)).success).toBe(false);
    expect(softDeleteComment).not.toHaveBeenCalled();
  });
});
