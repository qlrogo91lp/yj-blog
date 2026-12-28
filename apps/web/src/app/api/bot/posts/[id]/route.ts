import type { NextRequest } from 'next/server';
import { selectBotPostById, updateDraft } from '@/db/queries/bot-posts';
import { upsertTagsByName } from '@/db/queries/tags';
import { revalidatePostCaches } from '@/lib/revalidate-posts';
import { botDraftUpdateSchema } from '@/types/bot-post';
import { assertDraft } from '../../_utils/assert-draft';
import { BotApiError } from '../../_utils/bot-api-error';
import { toBotApiError } from '../../_utils/db-error';
import { getEditUrl, toDraftContent } from '../../_utils/draft-fields';
import {
  handleBotRequest,
  parseJsonBody,
  parsePostId,
} from '../../_utils/handle-bot-request';

type Props = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Props) {
  return handleBotRequest(request, async () => {
    const post = await selectBotPostById(parsePostId((await params).id));
    if (!post) {
      throw new BotApiError('post_not_found', '글을 찾을 수 없습니다');
    }
    return { post: { ...post, editUrl: getEditUrl(post.id) } };
  });
}

export async function PATCH(request: NextRequest, { params }: Props) {
  return handleBotRequest(request, async () => {
    const postId = parsePostId((await params).id);
    const { version, tags, content, contentFormat, ...fields } =
      await parseJsonBody(request, botDraftUpdateSchema);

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

    // 거절될 요청이 새 태그를 남기지 않도록 먼저 확인한다.
    // 실제 덮어쓰기 방지는 아래 updateDraft의 조건이 맡는다.
    await assertDraft(postId, version);
    const tagRows = tags && (await upsertTagsByName(tags));

    const draft = await updateDraft(
      postId,
      version,
      values,
      tagRows?.map((tag) => tag.id)
    ).catch((error: unknown) => {
      throw toBotApiError(error);
    });
    if (!draft) {
      await assertDraft(postId, version);
      throw new BotApiError(
        'version_conflict',
        '저장하는 사이 글이 바뀌었습니다'
      );
    }
    revalidatePostCaches();

    return {
      post: { ...draft, status: 'draft', editUrl: getEditUrl(draft.id) },
    };
  });
}
