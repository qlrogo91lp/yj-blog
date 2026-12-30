import { revalidateTag } from 'next/cache';
import { after } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { revalidateHiddenPost } from './revalidate-posts';

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('next/server', () => ({ after: vi.fn() }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('글을 내리면 바로 만료시키고, 응답을 보낸 뒤 한 번 더 만료시킨다', async () => {
  revalidateHiddenPost();
  expect(revalidateTag).toHaveBeenCalledWith('posts', { expire: 0 });

  const task = vi.mocked(after).mock.calls[0][0];
  if (typeof task !== 'function') throw new Error('함수를 넘겨야 한다');
  vi.mocked(revalidateTag).mockClear();

  const done = task();
  expect(revalidateTag).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(5_000);
  await done;
  for (const tag of ['posts', 'series', 'tags'])
    expect(revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 });
});
