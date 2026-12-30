import type { EnglishVersion } from '@/db/queries/post-translations';
import { getContentKey } from '@/lib/content-key';
import type { EnglishDraft } from '@/types';
import { toEditorHtml } from './to-editor-html';

/** DB에서 읽은 영어판을 편집 화면에 채울 모양으로 바꾼다. */
export async function toEnglishDraft(
  english: EnglishVersion
): Promise<EnglishDraft> {
  return {
    title: english.title,
    content: await toEditorHtml(english),
    excerpt: english.excerpt ?? '',
    metaTitle: english.metaTitle ?? '',
    tagIds: english.tagIds,
    status: english.status,
    publishedAt: english.publishedAt,
    updatedAt: english.updatedAt,
    seen: [english.version, getContentKey(english)],
  };
}
