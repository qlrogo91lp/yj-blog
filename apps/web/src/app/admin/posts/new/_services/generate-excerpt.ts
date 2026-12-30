'use server';

import Anthropic from '@anthropic-ai/sdk';
import { isAdmin } from '@/lib/admin-auth';
import { type PostLocale, toPostLocale } from '@/lib/post-locale';

const MAX_CONTENT_LENGTH = 4000;

const prompts = {
  ko:
    '다음 블로그 글을 검색 노출용으로 150자 이내 한국어 한 문단으로 요약해줘. ' +
    '"이 글은" 같은 메타발언이나 군더더기 없이 핵심 내용만 담아줘:\n\n',
  en:
    'Summarize the following blog post in English for a search result snippet: ' +
    'one paragraph, at most 155 characters. State only the key points, without ' +
    'phrases like "this post". Reply in English even if the post is in another ' +
    'language:\n\n',
} satisfies Record<PostLocale, string>;

export async function generateExcerpt(
  contentHtml: string,
  locale: PostLocale
): Promise<{ excerpt: string }> {
  if (!(await isAdmin())) throw new Error('인증이 필요합니다');

  const text = contentHtml
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) throw new Error('본문이 비어 있어 요약할 수 없습니다');

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY가 설정되지 않았습니다');

  const anthropic = new Anthropic({ apiKey });
  const message = await anthropic.messages.create({
    model: 'claude-haiku-4-5',
    max_tokens: 200,
    messages: [
      {
        role: 'user',
        content:
          prompts[toPostLocale(locale)] + text.slice(0, MAX_CONTENT_LENGTH),
      },
    ],
  });

  const block = message.content[0];
  const excerpt = block && block.type === 'text' ? block.text.trim() : '';
  return { excerpt };
}
