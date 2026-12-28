import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { insertDraftImage } from '@/db/queries/bot-posts';
import { detectImageType } from '@/lib/detect-image-type';
import { putPostImage } from '@/lib/post-image-upload';
import { deleteR2Objects } from '@/lib/r2';
import { assertDraft } from '../../../_utils/assert-draft';
import { BotApiError } from '../../../_utils/bot-api-error';
import {
  handleBotRequest,
  parseInput,
  parsePostId,
} from '../../../_utils/handle-bot-request';

const maxImageBytes = 4 * 1024 * 1024;

const imageTypeSchema = z.enum(['thumbnail', 'content']).default('content');

type Props = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Props) {
  return handleBotRequest(
    request,
    async () => {
      const postId = parsePostId((await params).id);

      const formData = await request.formData().catch(() => {
        throw new BotApiError(
          'invalid_request',
          'multipart/form-data 본문이 올바르지 않습니다'
        );
      });
      const file = formData.get('file');
      if (!file || typeof file === 'string') {
        throw new BotApiError('invalid_request', 'file: 파일이 없습니다');
      }
      const type = parseInput(
        imageTypeSchema,
        formData.get('type') ?? undefined
      );

      if (file.size > maxImageBytes) {
        throw new BotApiError(
          'payload_too_large',
          '사진은 4MB까지 올릴 수 있습니다'
        );
      }

      const body = Buffer.from(await file.arrayBuffer());
      const contentType = detectImageType(body);
      if (!contentType) {
        throw new BotApiError(
          'unsupported_image_type',
          'JPEG, PNG, WebP, GIF, AVIF만 올릴 수 있습니다'
        );
      }

      await assertDraft(postId);

      const { key, index, url } = await putPostImage({
        postId,
        type,
        body,
        contentType,
      });
      // 기록하지 못한 파일은 아무도 지우지 못하므로 R2에 남기지 않는다
      const removeUploaded = () =>
        deleteR2Objects([key]).catch(() => undefined);
      const isRecorded = await insertDraftImage({
        postId,
        key,
        type,
        index,
      }).catch(async (error: unknown) => {
        await removeUploaded();
        throw error;
      });
      if (!isRecorded) {
        // 올리는 사이 발행되거나 지워졌다
        await removeUploaded();
        await assertDraft(postId);
        throw new BotApiError('post_not_found', '글을 찾을 수 없습니다');
      }

      return { image: { url, type } };
    },
    201
  );
}
