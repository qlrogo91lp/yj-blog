'use server';

import { revalidateTag } from 'next/cache';
import { after } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { CACHE_TAGS } from '@/db/cache-tags';
import { tags } from '@/db/schema';
import { isAdmin } from '@/lib/admin-auth';
import { generateSlug } from '@/lib/slugify';

type CreateTagResult =
  | { success: true; tag: { id: number; name: string; slug: string } }
  | { success: false; error: string };

export async function addTag(name: string): Promise<CreateTagResult> {
  if (!(await isAdmin())) return { success: false, error: '인증이 필요합니다' };

  const trimmed = name.trim();
  if (!trimmed) return { success: false, error: '태그명을 입력해주세요' };
  if (trimmed.length > 50)
    return { success: false, error: '태그명은 50자 이하여야 합니다' };

  const slug = generateSlug(trimmed);

  try {
    const existing = await db
      .select({ id: tags.id, name: tags.name, slug: tags.slug })
      .from(tags)
      .where(eq(tags.slug, slug))
      .limit(1);

    if (existing[0]) {
      return { success: true, tag: existing[0] };
    }

    const [newTag] = await db
      .insert(tags)
      .values({ name: trimmed, slug })
      .returning({ id: tags.id, name: tags.name, slug: tags.slug });

    // 응답을 보낸 뒤 만료시킨다. 여기서 바로 만료시키면 편집 화면이 통째로 새로
    // 받아져 쓰던 글이 사라진다.
    after(() => revalidateTag(CACHE_TAGS.tags, { expire: 0 }));
    return { success: true, tag: newTag };
  } catch {
    return { success: false, error: '태그 생성에 실패했습니다' };
  }
}
