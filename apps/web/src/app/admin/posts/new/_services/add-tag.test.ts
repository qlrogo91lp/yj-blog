import { revalidateTag } from 'next/cache';
import { after } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CACHE_TAGS } from '@/db/cache-tags';
import { addTag } from './add-tag';

const { existing, newTag } = vi.hoisted(() => ({
  existing: vi.fn(),
  newTag: { id: 1, name: '새 태그', slug: 'new-tag' },
}));

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: 'user_test' })),
}));

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));
vi.mock('next/server', () => ({ after: vi.fn() }));

vi.mock('@/db', () => ({
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: existing }) }) }),
    insert: () => ({ values: () => ({ returning: async () => [newTag] }) }),
  },
}));

describe('addTag', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    existing.mockResolvedValue([]);
  });

  it('쓰던 글이 사라지지 않게, 응답을 보낸 뒤 태그 캐시를 만료시킨다', async () => {
    expect(await addTag('새 태그')).toEqual({ success: true, tag: newTag });
    expect(revalidateTag).not.toHaveBeenCalled();

    expect(after).toHaveBeenCalledOnce();
    const task = vi.mocked(after).mock.calls[0][0];
    if (typeof task === 'function') await task();
    expect(revalidateTag).toHaveBeenCalledExactlyOnceWith(CACHE_TAGS.tags, {
      expire: 0,
    });
  });

  it('이미 있는 태그면 그 태그를 돌려주고 캐시를 건드리지 않는다', async () => {
    existing.mockResolvedValue([newTag]);

    expect(await addTag('새 태그')).toEqual({ success: true, tag: newTag });
    expect(after).not.toHaveBeenCalled();
  });
});
