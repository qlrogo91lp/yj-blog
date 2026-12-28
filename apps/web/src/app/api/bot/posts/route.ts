import type { NextRequest } from 'next/server';
import { insertDraft, selectBotPosts } from '@/db/queries/bot-posts';
import { upsertTagsByName } from '@/db/queries/tags';
import { revalidatePostCaches } from '@/lib/revalidate-posts';
import { botDraftCreateSchema, botPostListQuerySchema } from '@/types/bot-post';
import { toBotApiError } from '../_utils/db-error';
import { getEditUrl, toDraftContent } from '../_utils/draft-fields';
import {
  handleBotRequest,
  parseInput,
  parseJsonBody,
} from '../_utils/handle-bot-request';

export async function GET(request: NextRequest) {
  return handleBotRequest(request, async () => {
    const query = parseInput(
      botPostListQuerySchema,
      Object.fromEntries(request.nextUrl.searchParams)
    );
    const { items, ...rest } = await selectBotPosts(query);

    return {
      ...rest,
      items: items.map((item) => ({ ...item, editUrl: getEditUrl(item.id) })),
    };
  });
}

export async function POST(request: NextRequest) {
  return handleBotRequest(
    request,
    async () => {
      const {
        tags = [],
        content,
        contentFormat,
        ...fields
      } = await parseJsonBody(request, botDraftCreateSchema);

      const safeContent = await toDraftContent(content, contentFormat);
      const tagRows = await upsertTagsByName(tags);

      const draft = await insertDraft(
        { ...fields, ...safeContent },
        tagRows.map((tag) => tag.id)
      ).catch((error: unknown) => {
        throw toBotApiError(error);
      });
      revalidatePostCaches();

      return {
        post: { ...draft, status: 'draft', editUrl: getEditUrl(draft.id) },
      };
    },
    201
  );
}
