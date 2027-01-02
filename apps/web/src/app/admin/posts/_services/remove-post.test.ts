import { revalidateTag } from 'next/cache';
import { after } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deletePostKeepingUsedImages } from '@/db/queries/post-images';
import { deleteR2Objects } from '@/lib/r2';
import { removePost } from './remove-post';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/r2', () => ({ deleteR2Objects: vi.fn(async () => []) }));

vi.mock('@/db/queries/post-images', () => ({
  deletePostKeepingUsedImages: vi.fn(async () => ({ unusedKeys: ['a.png'] })),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('removePost — 캐시', () => {
  it('글을 지우면 공개 목록 캐시를 바로 만료시킨다', async () => {
    expect(await removePost(1)).toEqual({ success: true });

    for (const tag of ['posts', 'series', 'tags', 'comments']) {
      expect(revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 });
    }
    expect(after).toHaveBeenCalledOnce();
  });

  it('지운 글이 없으면 캐시와 파일을 건드리지 않는다', async () => {
    vi.mocked(deletePostKeepingUsedImages).mockResolvedValueOnce(null);

    expect(await removePost(1)).toEqual({
      success: false,
      error: '글을 찾을 수 없습니다',
    });
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
    expect(deleteR2Objects).not.toHaveBeenCalled();
  });
});

describe('removePost — 중간에 실패할 때', () => {
  it('글을 지우지 못하면 사진 파일도 지우지 않는다', async () => {
    vi.mocked(deletePostKeepingUsedImages).mockRejectedValueOnce(
      new Error('DB 오류')
    );

    expect(await removePost(1)).toEqual({
      success: false,
      error: '삭제에 실패했습니다',
    });
    expect(deleteR2Objects).not.toHaveBeenCalled();
  });

  it('사진 파일을 지우지 못하면 글은 지우고, 남은 파일을 알린다', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(deleteR2Objects).mockResolvedValueOnce(['a.png']);

    expect(await removePost(1)).toEqual({
      success: true,
      warning: '글은 지웠지만 사진 파일 1개를 지우지 못해 저장소에 남았습니다',
    });
    expect(revalidateTag).toHaveBeenCalled();
    expect(logged).toHaveBeenCalledWith(expect.any(String), ['a.png']);
    logged.mockRestore();
  });
});
