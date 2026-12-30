'use server';

import {
  deleteTranslation,
  selectEnglishVersion,
} from '@/db/queries/post-translations';
import { isAdmin } from '@/lib/admin-auth';
import { getContentKey } from '@/lib/content-key';
import { revalidatePostCaches } from '@/lib/revalidate-posts';
import type { EnglishDraft } from '@/types';
import { toEnglishDraft } from '../new/_utils/to-english-draft';

type Result =
  | { success: true }
  | {
      success: false;
      error: string;
      /** 다른 곳에서 바뀌어 지우지 않았을 때, 지금 저장돼 있는 영어판 */
      conflict?: EnglishDraft;
    };

/**
 * 영어판만 지운다. 사진은 한국어판도 쓸 수 있어 파일도 기록도 지우지 않는다.
 * 화면이 모르는 내용이 저장돼 있으면 지우지 않고 그 내용을 돌려준다. 지우면 되돌릴 수 없다.
 */
export async function removeTranslation(
  postId: number,
  seen: string[]
): Promise<Result> {
  if (!(await isAdmin())) {
    return { success: false, error: '인증이 필요합니다' };
  }

  try {
    const english = (await selectEnglishVersion(postId))?.english;
    if (!english) {
      return { success: false, error: '영어판을 찾을 수 없습니다' };
    }
    if (
      !seen.includes(english.version) &&
      !seen.includes(getContentKey(english))
    ) {
      return {
        success: false,
        error: '영어판이 다른 곳에서 바뀌어 지우지 않았습니다',
        conflict: await toEnglishDraft(english),
      };
    }
    if (!(await deleteTranslation(postId, english.version))) {
      return {
        success: false,
        error: '지우는 사이 영어판이 바뀌었습니다. 다시 시도해 주세요',
      };
    }

    revalidatePostCaches();
    return { success: true };
  } catch {
    return { success: false, error: '삭제에 실패했습니다' };
  }
}
