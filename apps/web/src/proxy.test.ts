// @vitest-environment node
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import proxy, { config } from './proxy';

const { state } = vi.hoisted(() => ({
  state: { userId: null as string | null },
}));

// clerkMiddleware는 넘겨받은 함수만 실행하는 대역으로 바꾼다
vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(),
  clerkMiddleware:
    (handler: (auth: unknown, request: NextRequest) => unknown) =>
    (request: NextRequest) =>
      handler(async () => ({ userId: state.userId }), request),
}));

function run(path: string, init?: { method?: string; dest?: string }) {
  const request = new NextRequest(`https://example.test${path}`, {
    method: init?.method,
    headers: { 'sec-fetch-dest': init?.dest ?? 'document' },
  });
  return (proxy as unknown as (request: NextRequest) => Promise<Response>)(
    request
  );
}

beforeEach(() => {
  state.userId = null;
});

describe('proxy', () => {
  it('관리자 주소 전체에서 실행된다', () => {
    expect(config.matcher).toContain('/admin/:path*');
  });

  it('로그인하지 않으면 관리자 주소에서 홈으로 보낸다', async () => {
    for (const path of ['/admin', '/admin/posts/1/edit']) {
      const response = await run(path);
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toBe('https://example.test/');
    }
  });

  it('화면 안에서 옮겨 갈 때는 내용 없는 401로 답한다', async () => {
    const response = await run('/admin/posts', { dest: 'empty' });
    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
  });

  it('로그인했으면 그대로 지나간다', async () => {
    state.userId = 'user_test';
    expect(await run('/admin/posts')).toBeUndefined();
  });

  it('server action과 방문 기록은 막지 않는다', async () => {
    expect(await run('/admin/posts', { method: 'POST' })).toBeUndefined();
    expect(await run('/api/track', { method: 'POST' })).toBeUndefined();
  });
});
