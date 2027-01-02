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

  it('지운 글이 없으면 파일은 건드리지 않고, 남아 있던 캐시만 비운다', async () => {
    vi.mocked(deletePostKeepingUsedImages).mockResolvedValueOnce(null);

    expect(await removePost(1)).toEqual({
      success: false,
      error: '글을 찾을 수 없습니다',
    });
    for (const tag of ['posts', 'series', 'tags', 'comments']) {
      expect(revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 });
    }
    expect(deleteR2Objects).not.toHaveBeenCalled();
  });
});

describe('removePost — 중간에 실패할 때', () => {
  it('글을 지웠는지 알 수 없으면 사진 파일과 캐시를 그대로 두고 알린다', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('DB 오류');
    vi.mocked(deletePostKeepingUsedImages).mockRejectedValueOnce(error);

    expect(await removePost(1)).toEqual({
      success: false,
      error: '삭제하지 못했거나 답이 끊겼습니다. 다시 눌러 확인해 주세요',
    });
    expect(deleteR2Objects).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(logged).toHaveBeenCalledWith(expect.any(String), 1, error);
    logged.mockRestore();
  });

  it('사진 파일 가운데 일부를 지우지 못하면 글은 지우고, 남은 파일의 수를 알린다', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(deletePostKeepingUsedImages).mockResolvedValueOnce({
      unusedKeys: ['a.png', 'b.png', 'c.png'],
    });
    vi.mocked(deleteR2Objects).mockResolvedValueOnce(['a.png', 'c.png']);

    expect(await removePost(1)).toEqual({
      success: true,
      warning: '글은 지웠지만 사진 파일 2개를 지우지 못해 저장소에 남았습니다',
    });
    expect(revalidateTag).toHaveBeenCalled();
    expect(logged).toHaveBeenCalledWith(expect.any(String), ['a.png', 'c.png']);
    logged.mockRestore();
  });
});
