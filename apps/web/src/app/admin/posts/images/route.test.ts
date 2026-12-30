// @vitest-environment node
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isAdmin } from '@/lib/admin-auth';
import { POST } from './route';
import { uploadImage } from './upload-image';

vi.mock('@/lib/admin-auth', () => ({ isAdmin: vi.fn() }));
vi.mock('./upload-image', () => ({ uploadImage: vi.fn() }));

function send(fields: Record<string, string>, site = 'same-origin') {
  const body = new FormData();
  body.append('file', new File(['x'], 'a.png', { type: 'image/png' }));
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  return POST(
    new NextRequest('https://example.test/admin/posts/images', {
      method: 'POST',
      body,
      headers: { 'sec-fetch-site': site },
    })
  );
}

beforeEach(() => {
  vi.mocked(isAdmin).mockResolvedValue(true);
  vi.mocked(uploadImage)
    .mockReset()
    .mockResolvedValue({ url: 'https://assets.yjlogs.com/a.png', postId: 7 });
});

describe('POST /admin/posts/images', () => {
  it('새 글이면 글 번호 없이, 있는 글이면 그 번호로 올린다', async () => {
    const response = await send({});
    expect(await response.json()).toEqual({
      url: 'https://assets.yjlogs.com/a.png',
      postId: 7,
    });
    await send({ postId: '7' });
    expect(vi.mocked(uploadImage).mock.calls.map((call) => call[1])).toEqual([
      null,
      7,
    ]);
  });

  it('관리자가 아니면 올리지 않는다', async () => {
    vi.mocked(isAdmin).mockResolvedValue(false);
    const response = await send({});
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: '인증이 필요합니다' });
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it.each(['cross-site', 'same-site', 'none'])(
    '%s 요청은 올리지 않는다',
    async (site) => {
      expect((await send({}, site)).status).toBe(403);
      expect(uploadImage).not.toHaveBeenCalled();
    }
  );

  it.each([
    ['https://example.test', 200],
    ['https://evil.test', 403],
    ['https://assets.example.test', 403],
    ['null', 403],
  ])(
    'sec-fetch-site를 보내지 않는 브라우저는 Origin(%s)으로 확인한다',
    async (origin, status) => {
      const body = new FormData();
      body.append('file', new File(['x'], 'a.png', { type: 'image/png' }));
      const response = await POST(
        new NextRequest('https://example.test/admin/posts/images', {
          method: 'POST',
          body,
          headers: { origin, host: 'example.test' },
        })
      );
      expect(response.status).toBe(status);
    }
  );

  it('글 번호가 이상하면 올리지 않는다', async () => {
    expect((await send({ postId: 'x' })).status).toBe(400);
    expect(uploadImage).not.toHaveBeenCalled();
  });
});
