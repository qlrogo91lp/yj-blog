import { findConstraint } from '@/lib/db-error';
import { BotApiError } from './bot-api-error';

/** 저장 중 난 제약 조건 오류를 봇이 구분할 수 있는 오류로 바꾼다. */
export function toBotApiError(error: unknown): unknown {
  switch (findConstraint(error)) {
    case 'posts_slug_unique':
      return new BotApiError('slug_conflict', '이미 사용 중인 slug입니다');
    case 'posts_category_id_categories_id_fk':
      return new BotApiError('category_not_found', '없는 카테고리입니다');
    case 'posts_series_id_series_id_fk':
      return new BotApiError('series_not_found', '없는 시리즈입니다');
    case 'post_translations_post_id_posts_id_fk':
      return new BotApiError('post_not_found', '글을 찾을 수 없습니다');
    case 'post_translations_post_id_locale_unique':
      return new BotApiError(
        'translation_exists',
        '이미 영어판이 있습니다. 읽고 고쳐 주세요'
      );
    default:
      return error;
  }
}
