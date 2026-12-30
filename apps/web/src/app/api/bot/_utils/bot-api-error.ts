const statusByCode = {
  missing_api_key: 401,
  invalid_api_key: 401,
  api_key_not_configured: 503,
  invalid_request: 400,
  category_not_found: 400,
  series_not_found: 400,
  post_not_found: 404,
  translation_not_found: 404,
  post_published: 409,
  translation_published: 409,
  translation_exists: 409,
  version_conflict: 409,
  slug_conflict: 409,
  payload_too_large: 413,
  unsupported_image_type: 415,
  internal_error: 500,
} as const;

export type BotApiErrorCode = keyof typeof statusByCode;

/** 봇이 code로 구분할 수 있는 오류. handleBotRequest가 응답으로 바꾼다. */
export class BotApiError extends Error {
  constructor(
    readonly code: BotApiErrorCode,
    message: string
  ) {
    super(message);
  }

  toResponse(): Response {
    return Response.json(
      { error: { code: this.code, message: this.message } },
      {
        status: statusByCode[this.code],
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  }
}
