import type { z } from 'zod';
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

    // drizzle 오류의 message에는 본문이 통째로 들어가므로 원인만 남긴다
    const cause = error instanceof Error ? (error.cause ?? error) : error;
    console.error(
      '[bot-api]',
      cause instanceof Error ? cause.message : 'unknown error'
    );
    return new BotApiError(
      'internal_error',
      '처리하지 못했습니다'
    ).toResponse();
  }
}

export function parseInput<T extends z.ZodType>(
  schema: T,
  input: unknown
): z.infer<T> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;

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
