import { markdownToHtml } from '@/lib/markdown';

/**
 * 편집기(WYSIWYG 전용)에 넣을 HTML. 마크다운 포맷 글은 HTML로 변환한다.
 * 사용자가 편집·저장하면 그 시점부터 contentFormat이 'html'로 전환된다.
 */
export async function toEditorHtml(post: {
  content: string;
  contentFormat: string;
}): Promise<string> {
  return post.contentFormat === 'markdown'
    ? markdownToHtml(post.content)
    : post.content;
}
