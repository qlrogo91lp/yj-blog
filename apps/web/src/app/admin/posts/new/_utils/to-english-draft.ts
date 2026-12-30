import type { EnglishVersion } from '@/db/queries/post-translations';
import { getContentKey } from '@/lib/content-key';
import { markdownToHtml } from '@/lib/markdown';
import type { EnglishDraft } from '@/types';

/** DB에서 읽은 영어판을 편집 화면에 채울 모양으로 바꾼다. */
export async function toEnglishDraft(
  english: EnglishVersion
): Promise<EnglishDraft> {
  return {
    title: english.title,
    // 편집기는 HTML만 다룬다
    content:
      english.contentFormat === 'markdown'
        ? await markdownToHtml(english.content)
        : english.content,
    excerpt: english.excerpt ?? '',
    metaTitle: english.metaTitle ?? '',
    tagIds: english.tagIds,
    status: english.status,
    publishedAt: english.publishedAt,
    updatedAt: english.updatedAt,
    seen: [english.version, getContentKey(english)],
  };
}
