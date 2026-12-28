import { selectBotPostById } from '@/db/queries/bot-posts';
import { BotApiError } from './bot-api-error';

/** 글이 있고, 초안이고, (주면) 읽은 버전 그대로인지 확인해 각각 다른 오류로 거절한다. */
export async function assertDraft(
  postId: number,
  version?: string
): Promise<void> {
  const post = await selectBotPostById(postId);

  if (!post) {
    throw new BotApiError('post_not_found', '글을 찾을 수 없습니다');
  }
  if (post.status !== 'draft') {
    throw new BotApiError('post_published', '발행된 글은 바꿀 수 없습니다');
  }
  if (version !== undefined && post.version !== version) {
    throw new BotApiError(
      'version_conflict',
      '읽은 뒤 글이 바뀌었습니다. 다시 읽고 고쳐 주세요'
    );
  }
}
