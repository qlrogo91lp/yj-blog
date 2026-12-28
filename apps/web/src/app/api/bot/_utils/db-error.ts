import { BotApiError } from './bot-api-error';

/** drizzle이 감싼 오류를 따라 내려가 Postgres 오류의 제약 조건 이름을 찾는다. */
function findConstraint(error: unknown): string | null {
  let current = error;
  while (current instanceof Error) {
    if ('constraint' in current && typeof current.constraint === 'string') {
      return current.constraint;
    }
    current = current.cause;
  }
  return null;
}

/** 저장 중 난 제약 조건 오류를 봇이 구분할 수 있는 오류로 바꾼다. */
export function toBotApiError(error: unknown): unknown {
  switch (findConstraint(error)) {
    case 'posts_slug_unique':
      return new BotApiError('slug_conflict', '이미 사용 중인 slug입니다');
    case 'posts_category_id_categories_id_fk':
      return new BotApiError('category_not_found', '없는 카테고리입니다');
    case 'posts_series_id_series_id_fk':
      return new BotApiError('series_not_found', '없는 시리즈입니다');
    default:
      return error;
  }
}
