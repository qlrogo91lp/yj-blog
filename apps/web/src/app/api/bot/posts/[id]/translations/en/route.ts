import type { NextRequest } from 'next/server';
import {
  insertTranslationDraft,
  updateTranslationDraft,
} from '@/db/queries/bot-translations';
import { revalidatePostCaches } from '@/lib/revalidate-posts';
import {
  botTranslationCreateSchema,
  botTranslationUpdateSchema,
} from '@/types/bot-post';
import { BotApiError } from '../../../../_utils/bot-api-error';
import { toBotApiError } from '../../../../_utils/db-error';
import { toDraftContent } from '../../../../_utils/draft-fields';
import {
  assertTranslationDraft,
  getTranslation,
} from '../../../../_utils/get-translation';
import {
  handleBotRequest,
  parseJsonBody,
  parsePostId,
} from '../../../../_utils/handle-bot-request';

type Props = { params: Promise<{ id: string }> };

const toResponse = (postId: number, version: string) => ({
  translation: { postId, locale: 'en', status: 'draft', version },
});

export async function GET(request: NextRequest, { params }: Props) {
  return handleBotRequest(request, async () => ({
    translation: await getTranslation(parsePostId((await params).id)),
  }));
}

export async function POST(request: NextRequest, { params }: Props) {
  return handleBotRequest(
    request,
    async () => {
      const postId = parsePostId((await params).id);
      const {
        tags = [],
        content,
        contentFormat,
        ...fields
      } = await parseJsonBody(request, botTranslationCreateSchema);

      const safeContent = await toDraftContent(content, contentFormat);
      const { version } = await insertTranslationDraft(
        postId,
        { ...fields, ...safeContent },
        tags
      ).catch((error: unknown) => {
        throw toBotApiError(error);
      });
      revalidatePostCaches();

      return toResponse(postId, version);
    },
    201
  );
}

export async function PATCH(request: NextRequest, { params }: Props) {
  return handleBotRequest(request, async () => {
    const postId = parsePostId((await params).id);
    const { version, tags, content, contentFormat, ...fields } =
      await parseJsonBody(request, botTranslationUpdateSchema);

    const values = {
      ...fields,
      ...(content !== undefined &&
        contentFormat !== undefined &&
        (await toDraftContent(content, contentFormat))),
    };
    const hasChanges =
      tags !== undefined ||
      Object.values(values).some((value) => value !== undefined);
    if (!hasChanges) {
      throw new BotApiError('invalid_request', '바꿀 항목이 없습니다');
    }

    const saved = await updateTranslationDraft(postId, version, values, tags);
    if (!saved) {
      // 아무것도 저장되지 않았다. 까닭을 찾아 알맞은 오류로 답한다
      await assertTranslationDraft(postId, version);
      throw new BotApiError(
        'version_conflict',
        '저장하는 사이 영어판이 바뀌었습니다'
      );
    }
    revalidatePostCaches();

    return toResponse(postId, saved.version);
  });
}
