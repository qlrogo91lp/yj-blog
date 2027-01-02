'use server';

import { and, eq } from 'drizzle-orm';
import {
  type EnglishVersion,
  selectEnglishVersion,
} from '@/db/queries/post-translations';
import {
  insertTranslationWithTags,
  translationVersion,
  updateTranslationWithTags,
} from '@/db/queries/post-with-tags';
import { postTranslations } from '@/db/schema';
import { isAdmin } from '@/lib/admin-auth';
import { revalidateShownPost } from '@/lib/clean-unused-photos';
import { getContentKey } from '@/lib/content-key';
import { findConstraint } from '@/lib/db-error';
import { revalidatePostCaches } from '@/lib/revalidate-posts';
import { type EnglishDraft, translationFormSchema } from '@/types';
import { toEnglishDraft } from '../_utils/to-english-draft';

/** 저장하는 사이 영어판이 바뀌었을 때 다시 읽고 확인하는 횟수의 상한 */
const maxSaveAttempts = 5;

type SaveTranslationInput = {
  postId: number;
  title: string;
  content: string;
  excerpt?: string;
  metaTitle?: string;
  tagIds: number[];
  /** 이 화면이 이미 저장된 영어판을 고치는 중인지. 아니면 없을 때 새로 만든다 */
  isSaved: boolean;
  /** 이 화면이 아는 영어판의 버전과 내용(getContentKey). 여기에 없는 영어판은 덮어쓰지 않는다 */
  seen: string[];
  /** save는 DB의 지금 발행 상태를 유지하고, publish만 공개한다 */
  intent: 'save' | 'publish';
  /** 직접 누른 저장인지. savePost와 같다 */
  isManual?: boolean;
};

type SaveTranslationResult =
  | {
      success: true;
      postId: number;
      slug: string;
      status: 'draft' | 'published';
      publishedAt: Date | null;
      seen: string[];
    }
  | {
      success: false;
      error: string;
      /** 다른 곳에서 바뀌어 저장하지 않았을 때, 지금 저장돼 있는 영어판 */
      conflict?: EnglishDraft;
    };

/**
 * 영어판을 저장한다. 한국어판은 건드리지 않는다. 안 쓰는 사진은 savePost와 같은 때 지운다.
 *
 * 화면이 모르는 내용이 저장돼 있으면 덮어쓰지 않고 그 내용을 돌려준다. Writer가 API로 고쳤거나
 * 다른 탭에서 저장한 경우다. 발행 상태만 바뀌면 버전은 달라도 내용이 같으므로 저장한다.
 */
export async function saveTranslation(
  input: SaveTranslationInput
): Promise<SaveTranslationResult> {
  if (!(await isAdmin())) {
    return { success: false, error: '인증이 필요합니다' };
  }

  const parsed = translationFormSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { postId, tagIds, isSaved, seen, intent, isManual } = input;
  const { title, content, excerpt, metaTitle } = parsed.data;
  const values = {
    title,
    content,
    contentFormat: 'html',
    excerpt: excerpt || null,
    metaTitle: metaTitle || null,
  };
  const contentKey = getContentKey({ ...values, tagIds });

  const isKnown = (english: EnglishVersion) => {
    const currentKey = getContentKey(english);
    return (
      currentKey === contentKey ||
      seen.includes(currentKey) ||
      seen.includes(english.version)
    );
  };

  try {
    for (let attempt = 1; attempt <= maxSaveAttempts; attempt++) {
      const current = await selectEnglishVersion(postId);
      if (!current) return { success: false, error: '글을 찾을 수 없습니다' };

      const { slug, english } = current;
      if (!english && isSaved) {
        return {
          success: false,
          error: '영어판을 찾을 수 없습니다. 다른 곳에서 지웠을 수 있습니다',
        };
      }
      if (english && !isKnown(english)) {
        return {
          success: false,
          error: '영어판이 다른 곳에서 바뀌어 저장하지 않았습니다',
          conflict: await toEnglishDraft(english),
        };
      }

      const status =
        intent === 'publish' ? 'published' : (english?.status ?? 'draft');
      // 내렸다가 다시 공개해도 처음 발행한 날짜를 쓴다
      const publishedAt =
        english?.publishedAt ?? (status === 'published' ? new Date() : null);

      const saved = english
        ? await updateTranslationWithTags(
            and(
              eq(postTranslations.postId, postId),
              eq(postTranslations.locale, 'en'),
              eq(translationVersion, english.version)
            ),
            { ...values, status, publishedAt },
            tagIds
          )
        : await insertIfAbsent(
            { ...values, postId, locale: 'en', status, publishedAt },
            tagIds
          );
      // 읽은 뒤 바뀌었거나 새로 생겼다. 다시 읽어 아는 내용인지부터 확인한다
      if (!saved) continue;

      if (status === 'published' && (intent === 'publish' || isManual)) {
        revalidateShownPost();
      } else {
        revalidatePostCaches();
      }
      return {
        success: true,
        postId,
        slug,
        status,
        publishedAt,
        seen: [saved.version, contentKey],
      };
    }
  } catch {
    return { success: false, error: '저장에 실패했습니다' };
  }
  return { success: false, error: '저장에 실패했습니다' };
}

/** 영어판을 만든다. 그 사이 다른 곳에서 만들었으면 null. */
async function insertIfAbsent(
  ...args: Parameters<typeof insertTranslationWithTags>
) {
  try {
    return await insertTranslationWithTags(...args);
  } catch (error) {
    if (findConstraint(error) === 'post_translations_post_id_locale_unique') {
      return null;
    }
    throw error;
  }
}
