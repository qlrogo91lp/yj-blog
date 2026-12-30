import { revalidateTag } from 'next/cache';
import { beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { categories } from '@/db/schema';
import { isAdmin } from '@/lib/admin-auth';
import { addCategory } from './add-category';
import { editCategory } from './edit-category';
import { removeCategory } from './remove-category';

vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock('@/lib/admin-auth', () => ({ isAdmin: vi.fn() }));
vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

const watch = { name: '시계', slug: 'watch', description: '' };
const rows = () => db.select().from(categories);

beforeEach(async () => {
  vi.mocked(isAdmin).mockResolvedValue(true);
  await db.delete(categories);
  vi.mocked(revalidateTag).mockClear();
});

it('영어 이름을 저장하고, 비우면 한국어 이름을 쓰도록 null로 둔다', async () => {
  expect(await addCategory({ ...watch, nameEn: ' Watches ' })).toEqual({
    success: true,
  });
  const [created] = await rows();
  expect(created).toMatchObject({ name: '시계', nameEn: 'Watches' });

  await editCategory(created.id, { ...watch, nameEn: '   ' });
  expect((await rows())[0].nameEn).toBeNull();

  const tooLong = { ...watch, nameEn: 'a'.repeat(51) };
  expect(await editCategory(created.id, tooLong)).toMatchObject({
    success: false,
  });
});

it('더하고 고치고 지울 때마다 카테고리와 글의 캐시를 바로 만료시킨다', async () => {
  const expectExpired = () => {
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([
      ['categories', { expire: 0 }],
      ['posts', { expire: 0 }],
    ]);
    vi.mocked(revalidateTag).mockClear();
  };

  await addCategory(watch);
  expectExpired();
  const [{ id }] = await rows();
  await editCategory(id, { ...watch, name: '손목시계' });
  expectExpired();
  await removeCategory(id);
  expectExpired();
});

it('관리자가 아니면 바꾸지 않는다', async () => {
  vi.mocked(isAdmin).mockResolvedValue(false);
  expect(await addCategory(watch)).toMatchObject({ success: false });
  expect(await rows()).toEqual([]);
});
