import { revalidateTag } from 'next/cache';
import { after } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deletePostById } from '@/db/queries/posts';
import { removePost } from './remove-post';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/r2', () => ({ deleteR2Objects: vi.fn(async () => undefined) }));

vi.mock('@/db', () => ({
  db: { select: () => ({ from: () => ({ where: async () => [] }) }) },
}));

vi.mock('@/db/queries/posts', () => ({
  deletePostById: vi.fn(async () => [{ id: 1 }]),
}));

describe('removePost — 캐시', () => {
  beforeEach(() => {
    vi.mocked(revalidateTag).mockClear();
    vi.mocked(after).mockClear();
  });

  it('글을 지우면 공개 목록 캐시를 바로 만료시킨다', async () => {
    expect(await removePost(1)).toEqual({ success: true });

    for (const tag of ['posts', 'series', 'tags', 'comments']) {
      expect(revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 });
    }
    expect(after).toHaveBeenCalledOnce();
  });

  it('지운 글이 없으면 캐시를 건드리지 않는다', async () => {
    vi.mocked(deletePostById).mockResolvedValueOnce([]);

    expect((await removePost(1)).success).toBe(false);
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
  });
});
