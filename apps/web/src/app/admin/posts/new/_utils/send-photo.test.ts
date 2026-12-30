import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { sendPhoto, sendTimeoutMs } from './send-photo';

const file = new File(['x'], 'a.png', { type: 'image/png' });
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('글 번호와 종류를 함께 보내고 답을 돌려준다', async () => {
  fetchMock.mockResolvedValue(Response.json({ url: 'a', postId: 7 }));
  expect(await sendPhoto(file, 7, 'content')).toEqual({ url: 'a', postId: 7 });
  const body = fetchMock.mock.calls[0][1]?.body as FormData;
  expect(body.get('postId')).toBe('7');
  expect(body.get('type')).toBe('content');

  fetchMock.mockResolvedValue(Response.json({ url: 'a', postId: 8 }));
  await sendPhoto(file, null, 'content');
  expect((fetchMock.mock.calls[1][1]?.body as FormData).has('postId')).toBe(
    false
  );
});

it('60초가 지나도 답이 없으면 요청을 끊고 거절한다', async () => {
  vi.useFakeTimers();
  fetchMock.mockImplementation(
    (_, init) =>
      new Promise((_resolve, reject) =>
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('aborted', 'AbortError'))
        )
      )
  );
  let isRejected = false;
  const sending = sendPhoto(file, 1, 'content').catch(() => {
    isRejected = true;
  });
  await vi.advanceTimersByTimeAsync(sendTimeoutMs - 1);
  expect(isRejected).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  await sending;
  expect(isRejected).toBe(true);
});

it('서버가 다른 내용을 주면 거절한다', async () => {
  fetchMock.mockResolvedValue(new Response('<html>Too Large</html>'));
  await expect(sendPhoto(file, 1, 'content')).rejects.toThrow();
});
