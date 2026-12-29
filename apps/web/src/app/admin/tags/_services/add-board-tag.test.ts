import { revalidateTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addTag } from '@/app/admin/posts/new/_services/add-tag';
import { CACHE_TAGS } from '@/db/cache-tags';
import { addBoardTag } from './add-board-tag';

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

vi.mock('@/app/admin/posts/new/_services/add-tag', () => ({ addTag: vi.fn() }));

describe('addBoardTag', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('태그를 만든 뒤 캐시를 바로 만료시켜 목록에 바로 나오게 한다', async () => {
    const added = {
      success: true as const,
      tag: { id: 1, name: '새 태그', slug: 'new-tag' },
    };
    vi.mocked(addTag).mockResolvedValue(added);

    expect(await addBoardTag('새 태그')).toEqual(added);
    expect(addTag).toHaveBeenCalledWith('새 태그');
    expect(revalidateTag).toHaveBeenCalledExactlyOnceWith(CACHE_TAGS.tags, {
      expire: 0,
    });
  });

  it('만들지 못하면 오류를 그대로 돌려주고 캐시를 건드리지 않는다', async () => {
    const failed = { success: false as const, error: '인증이 필요합니다' };
    vi.mocked(addTag).mockResolvedValue(failed);

    expect(await addBoardTag('새 태그')).toEqual(failed);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
