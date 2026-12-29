'use server';

import { revalidateTag } from 'next/cache';
import { addTag } from '@/app/admin/posts/new/_services/add-tag';
import { CACHE_TAGS } from '@/db/cache-tags';

/**
 * 태그 관리 화면에서 태그를 만든다. 목록에 바로 나오도록 캐시를 곧바로 만료시킨다.
 * 관리자 확인은 `addTag`가 한다.
 */
export async function addBoardTag(name: string) {
  const result = await addTag(name);
  if (result.success) revalidateTag(CACHE_TAGS.tags, { expire: 0 });
  return result;
}
