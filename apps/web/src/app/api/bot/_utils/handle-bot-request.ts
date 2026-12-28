import { DrizzleQueryError } from 'drizzle-orm';
import type { z } from 'zod';
import { findConstraint } from '@/lib/db-error';
import { authenticateBot } from './authenticate-bot';
import { BotApiError } from './bot-api-error';

/** Vercel 함수가 받는 요청 본문은 4.5MB까지다. 넘으면 이 코드까지 오지 못한다. */
const maxRequestBytes = 4.5 * 1000 * 1000;

/**
 * 봇 API 공통 처리. 다른 무엇보다 먼저 키를 확인하고, 오류를 JSON으로 바꾼다.
 */
export async function handleBotRequest(
  request: Request,
  handler: () => Promise<unknown>,
  successStatus = 200
): Promise<Response> {
  try {
    authenticateBot(request);

    if (Number(request.headers.get('content-length')) > maxRequestBytes) {
      throw new BotApiError(
        'payload_too_large',
        '요청이 너무 큽니다. 요청 전체는 4.5MB, 사진은 4MB까지 받습니다'
      );
    }

    return Response.json(await handler(), {
      status: successStatus,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    if (error instanceof BotApiError) return error.toResponse();

    console.error('[bot-api]', describeError(error));
    return new BotApiError(
      'internal_error',
      '처리하지 못했습니다'
    ).toResponse();
  }
}

/**
 * 로그에 남길 오류 설명. DB 오류의 message에는 보낸 본문이나 값이 들어갈 수 있어
 * 오류 코드와 제약 조건 이름만 남긴다.
 */
function describeError(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown error';
  if (error instanceof DrizzleQueryError) {
    return ['database error', ...describeCauses(error.cause)]
      .concat(findConstraint(error) ?? [])
      .join(' ');
  }
  return `${error.name}: ${error.message}`;
}

/**
 * DB 오류의 원인을 차례로 따라가며 오류 이름과 코드(`22P02`, `ECONNREFUSED` 등)를 모은다.
 * Postgres 오류 코드가 없으면 연결 오류다. message에는 값이나 연결 주소가 들어갈 수 있어
 * Neon 서버가 답한 HTTP 상태만 골라 남긴다.
 */
function describeCauses(cause: unknown): string[] {
  const parts: string[] = [];
  let current = cause;
  for (let depth = 0; current instanceof Error && depth < 5; depth++) {
    const code = 'code' in current ? current.code : undefined;
    const status = current.message.match(
      /^Server error \(HTTP status (\d{3})\)/
    )?.[1];
    parts.push(
      [current.name, code, status && `HTTP ${status}`].filter(Boolean).join(' ')
    );
    // Neon은 fetch가 던진 오류를 cause가 아니라 sourceError에 담는다
    current =
      ('sourceError' in current && current.sourceError) || current.cause;
  }
  return parts.length > 0 ? [parts.join(' < ')] : ['unknown'];
}

/** Postgres에 저장할 수 없는 문자(NUL, 짝이 없는 서로게이트)가 있는지 본다. */
function hasUnstorableText(value: unknown): boolean {
  if (typeof value === 'string') return /[\0\ud800-\udfff]/u.test(value);
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).some(hasUnstorableText);
  }
  return false;
}

export function parseInput<T extends z.ZodType>(
  schema: T,
  input: unknown
): z.infer<T> {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    if (hasUnstorableText(parsed.data)) {
      throw new BotApiError(
        'invalid_request',
        'NUL처럼 저장할 수 없는 문자가 들어 있습니다'
      );
    }
    return parsed.data;
  }

  const [issue] = parsed.error.issues;
  const path = issue.path.join('.');
  throw new BotApiError(
    'invalid_request',
    path ? `${path}: ${issue.message}` : issue.message
  );
}

export async function parseJsonBody<T extends z.ZodType>(
  request: Request,
  schema: T
): Promise<z.infer<T>> {
  const body: unknown = await request.json().catch(() => {
    throw new BotApiError('invalid_request', 'JSON 본문이 올바르지 않습니다');
  });
  return parseInput(schema, body);
}

export function parsePostId(id: string): number {
  const postId = /^\d{1,9}$/.test(id) ? Number(id) : 0;
  if (postId === 0) {
    throw new BotApiError('post_not_found', '글을 찾을 수 없습니다');
  }
  return postId;
}
