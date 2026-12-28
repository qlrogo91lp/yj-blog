import { createHash, timingSafeEqual } from 'node:crypto';
import { BotApiError } from './bot-api-error';

/** 짧은 키는 추측할 수 있으므로 설정되지 않은 것으로 본다. */
const minKeyLength = 32;

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * `Authorization: Bearer <BLOG_BOT_API_KEY>`를 확인한다.
 * 길이가 달라도 같은 시간이 걸리도록 해시끼리 비교한다.
 */
export function authenticateBot(request: Request): void {
  const expected = process.env.BLOG_BOT_API_KEY?.trim();
  if (!expected || expected.length < minKeyLength) {
    throw new BotApiError(
      'api_key_not_configured',
      '이 환경에는 32자 이상의 봇 API 키가 설정되지 않았습니다'
    );
  }

  const token = request.headers
    .get('authorization')
    ?.match(/^Bearer +(\S+)$/i)?.[1];
  if (!token) {
    throw new BotApiError(
      'missing_api_key',
      'Authorization: Bearer 헤더가 필요합니다'
    );
  }

  if (!timingSafeEqual(digest(token), digest(expected))) {
    throw new BotApiError('invalid_api_key', 'API 키가 올바르지 않습니다');
  }
}
