import { ContentTooComplexError, toSafePostHtml } from '@/lib/sanitize-html';
import { BotApiError } from './bot-api-error';

/** 받은 본문을 안전한 HTML로 바꾼다. 지우고 나니 남는 것이 없으면 거절한다. */
export async function toDraftContent(
  content: string,
  format: 'markdown' | 'html'
): Promise<{ content: string; contentFormat: 'html' }> {
  const safe = await toSafePostHtml(content, format).catch((error: unknown) => {
    if (error instanceof ContentTooComplexError) {
      throw new BotApiError(
        'invalid_request',
        'content: 표가 너무 크거나(모두 5,000칸까지) 너무 깊게 겹쳤습니다'
      );
    }
    throw error;
  });
  if (!safe) {
    throw new BotApiError(
      'invalid_request',
      'content: 안전하지 않은 내용을 지우고 나니 본문이 비었습니다'
    );
  }
  return { content: safe, contentFormat: 'html' };
}

export function getEditUrl(postId: number): string {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://yjlogs.com';
  return `${siteUrl.replace(/\/$/, '')}/admin/posts/${postId}/edit`;
}
