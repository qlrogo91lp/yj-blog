import { selectBotTranslation } from '@/db/queries/bot-translations';
import { BotApiError } from './bot-api-error';

/** 영어판을 읽는다. 글이 없는 것과 영어판이 없는 것을 구분해 거절한다. */
export async function getTranslation(postId: number) {
  const result = await selectBotTranslation(postId);

  if (!result) {
    throw new BotApiError('post_not_found', '글을 찾을 수 없습니다');
  }
  if (!result.translation) {
    throw new BotApiError('translation_not_found', '영어판이 없습니다');
  }
  return result.translation;
}

/** 영어판이 있고, 초안이고, 읽은 버전 그대로인지 확인해 각각 다른 오류로 거절한다. */
export async function assertTranslationDraft(
  postId: number,
  version: string
): Promise<void> {
  const translation = await getTranslation(postId);

  if (translation.status !== 'draft') {
    throw new BotApiError(
      'translation_published',
      '발행된 영어판은 바꿀 수 없습니다'
    );
  }
  if (translation.version !== version) {
    throw new BotApiError(
      'version_conflict',
      '읽은 뒤 영어판이 바뀌었습니다. 다시 읽고 고쳐 주세요'
    );
  }
}
