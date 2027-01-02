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

it('글 번호를 함께 보내고 답을 돌려준다', async () => {
  fetchMock.mockResolvedValue(Response.json({ url: 'a', postId: 7 }));
  expect(await sendPhoto(file, 7)).toEqual({ url: 'a', postId: 7 });
  const body = fetchMock.mock.calls[0][1]?.body as FormData;
  expect(body.get('postId')).toBe('7');

  fetchMock.mockResolvedValue(Response.json({ url: 'a', postId: 8 }));
  await sendPhoto(file, null);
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
  const sending = sendPhoto(file, 1).catch(() => {
    isRejected = true;
  });
  await vi.advanceTimersByTimeAsync(sendTimeoutMs - 1);
  expect(isRejected).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  await sending;
  expect(isRejected).toBe(true);
});

it('큰 사진은 느린 연결에서 다 보낼 수 있게 더 기다린다', async () => {
  vi.useFakeTimers();
  let signal: AbortSignal | null | undefined;
  fetchMock.mockImplementation((_, init) => {
    signal = init?.signal;
    return new Promise(() => {});
  });
  const large = new File([new Uint8Array(4_000_000)], 'a.gif', {
    type: 'image/gif',
  });
  void sendPhoto(large, 1);
  // 50KB/s로 80초
  await vi.advanceTimersByTimeAsync(80_000);
  expect(signal?.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(200_000);
  expect(signal?.aborted).toBe(true);
});

it('너무 커서 거절되면 까닭을 알려 준다', async () => {
  fetchMock.mockResolvedValue(
    new Response('Request Entity Too Large', { status: 413 })
  );
  expect(await sendPhoto(file, 1)).toEqual({
    error: '사진이 4.5MB를 넘어 올리지 못했습니다. 줄여 주세요',
  });
});

it('서버가 다른 내용을 주면 거절한다', async () => {
  fetchMock.mockResolvedValue(new Response('<html>Too Large</html>'));
  await expect(sendPhoto(file, 1)).rejects.toThrow();
});
