import { revalidateTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CACHE_TAGS } from '@/db/cache-tags';
import { updateBlogSettings } from '@/db/queries/settings';
import { editSettings } from './edit-settings';

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

vi.mock('@/db/queries/settings', () => ({ updateBlogSettings: vi.fn() }));

describe('editSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(updateBlogSettings).mockResolvedValue();
  });

  it('저장한 뒤 설정 캐시를 바로 만료시켜 옛 값을 다시 보여 주지 않는다', async () => {
    const result = await editSettings({ blogName: '새 이름' });

    expect(result).toEqual({ success: true });
    expect(updateBlogSettings).toHaveBeenCalledWith({
      blogName: '새 이름',
      socialLinks: {},
    });
    expect(revalidateTag).toHaveBeenCalledExactlyOnceWith(CACHE_TAGS.settings, {
      expire: 0,
    });
  });

  it('저장에 실패하면 캐시를 건드리지 않는다', async () => {
    vi.mocked(updateBlogSettings).mockRejectedValue(new Error('db down'));

    const result = await editSettings({ blogName: '새 이름' });

    expect(result).toEqual({ success: false, error: '저장에 실패했습니다' });
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
