import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { isAdmin } from '@/lib/admin-auth';
import { uploadImage } from './upload-image';

const fieldsSchema = z.object({
  postId: z.coerce.number().int().positive().nullable(),
});

/**
 * 이 사이트의 화면이 보낸 요청인지. sec-fetch-site를 보내지 않는 브라우저(Safari 16.3까지)는 Server Action처럼
 * Origin을 대조한다.
 */
function isSameOrigin({ headers }: NextRequest): boolean {
  const site = headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const origin = headers.get('origin');
  const host = headers.get('x-forwarded-host') ?? headers.get('host');
  return !!origin && URL.canParse(origin) && new URL(origin).host === host;
}

/**
 * 편집 화면의 사진 업로드.
 *
 * Server Action으로 두지 않는다. Next는 한 화면의 Server Action을 하나씩 차례로 보내므로, 답이 오지 않는
 * 업로드 하나가 그 뒤의 저장과 발행까지 멈춘다. 이 요청은 화면이 제한 시간에 끊을 수 있다.
 */
export async function POST(request: NextRequest) {
  if (!(await isAdmin())) {
    return Response.json({ error: '인증이 필요합니다' }, { status: 401 });
  }
  if (!isSameOrigin(request)) {
    return Response.json(
      { error: '허용하지 않는 요청입니다' },
      { status: 403 }
    );
  }

  const formData = await request.formData().catch(() => null);
  const fields = fieldsSchema.safeParse({
    postId: formData?.get('postId') ?? null,
  });
  if (!formData || !fields.success) {
    return Response.json({ error: '잘못된 요청입니다' }, { status: 400 });
  }
  const { postId } = fields.data;
  return Response.json(await uploadImage(formData, postId));
}
