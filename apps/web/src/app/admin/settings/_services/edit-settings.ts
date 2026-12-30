'use server';

import { revalidateTag } from 'next/cache';
import { CACHE_TAGS } from '@/db/cache-tags';
import { updateBlogSettings } from '@/db/queries/settings';
import { isAdmin } from '@/lib/admin-auth';
import type { BlogSettingsFormValues } from '../_actions/settings-form.action';

type Result = { success: true } | { success: false; error: string };

export async function editSettings(
  data: BlogSettingsFormValues
): Promise<Result> {
  if (!(await isAdmin())) {
    return { success: false, error: '인증이 필요합니다' };
  }

  const { github, twitter, linkedin, ...rest } = data;
  const socialLinks: Record<string, string> = {};
  if (github) socialLinks.github = github;
  if (twitter) socialLinks.twitter = twitter;
  if (linkedin) socialLinks.linkedin = linkedin;

  try {
    await updateBlogSettings({ ...rest, socialLinks });
    // 'max'는 다음 화면에 옛 값을 한 번 더 준다. 그 값이 폼에 채워진 채 저장되면
    // 새 설정을 덮어쓰므로 바로 만료시킨다.
    revalidateTag(CACHE_TAGS.settings, { expire: 0 });
    return { success: true };
  } catch {
    return { success: false, error: '저장에 실패했습니다' };
  }
}
