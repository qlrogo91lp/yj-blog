import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * 관리자 화면, 관리자용 server action과 API가 저마다 `@/lib/admin-auth`로
 * 관리자인지 확인하는지 본다. 파일을 직접 찾으므로 새로 만든 것도 자동으로 검사한다.
 */

/** 누구나 쓰는 server action. 비밀번호로 확인하는 댓글 기능뿐이다 */
const publicActions = [
  '/src/app/(main)/posts/[slug]/_services/add-comment.ts',
  '/src/app/(main)/posts/[slug]/_services/remove-comment.ts',
];

/** 누구나 쓰는 API */
const publicRoutes = [
  '/src/app/api/posts/route.ts',
  '/src/app/api/posts/tags/route.ts',
  '/src/app/api/track/route.ts',
  '/src/app/feed.xml/route.ts',
];
/** 로그인 대신 봇 전용 키로 확인하는 API */
const botRoutePrefix = '/src/app/api/bot/';

const { auth, touched } = vi.hoisted(() => ({
  auth: vi.fn(),
  touched: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth }));
vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: touched,
  revalidatePath: touched,
}));
vi.mock('@/db', () => ({
  db: new Proxy(
    {},
    {
      get: (_, key) => {
        touched(`db.${String(key)}`);
        throw new Error('DB를 사용했습니다');
      },
    }
  ),
}));
vi.mock('@/lib/r2', () => ({
  r2: { send: touched },
  r2Bucket: '',
  r2PublicUrl: '',
  deleteR2Objects: touched,
}));
vi.mock('@/lib/email', () => ({ sendReplyNotification: touched }));

type Module = Record<string, unknown>;
type Fn = (...args: unknown[]) => unknown;

declare global {
  interface ImportMeta {
    /** Vite가 테스트에서 파일을 찾아 주는 함수 */
    glob<T>(pattern: string | string[]): Record<string, () => Promise<T>>;
    glob<T>(
      pattern: string | string[],
      options: { query: string; import: string; eager: true }
    ): Record<string, T>;
  }
}

const screens = import.meta.glob<Module>(
  '/src/app/**/admin/**/{page,layout,template,default}.{ts,tsx,js,jsx}'
);
const routes = import.meta.glob<Module>('/src/app/**/route.{ts,tsx,js,jsx}');
const modules = import.meta.glob<Module>([
  '/src/**/*.{ts,tsx,js,jsx}',
  '!/src/**/*.test.{ts,tsx,js,jsx}',
]);
const sources = import.meta.glob<string>(
  ['/src/**/*.{ts,tsx,js,jsx}', '!/src/**/*.test.{ts,tsx,js,jsx}'],
  { query: '?raw', import: 'default', eager: true }
);

const pagePaths = Object.keys(screens).filter((path) =>
  /\/page\.[jt]sx?$/.test(path)
);
const actionPaths = Object.keys(sources).filter((path) =>
  /^\s*['"]use server['"]/m.test(sources[path])
);
const adminActionPaths = actionPaths.filter(
  (path) => !publicActions.includes(path)
);
const adminRoutePaths = Object.keys(routes).filter(
  (path) => !publicRoutes.includes(path) && !path.startsWith(botRoutePrefix)
);

const botRoutePaths = Object.keys(routes).filter((path) =>
  path.startsWith(botRoutePrefix)
);

const props = {
  params: Promise.resolve({ id: '1' }),
  searchParams: Promise.resolve({}),
  children: null,
};

/** 화면은 처음 불러올 때 딸린 파일이 많아 컴퓨터가 바쁘면 기본 제한 시간(5초)을 넘긴다 */
const screenTimeout = 30_000;

/** 함수를 실행해 돌려준 값이나 던진 오류를 받는다 */
async function settle(fn: unknown, ...args: unknown[]): Promise<unknown> {
  try {
    return await (fn as Fn)(...args);
  } catch (error) {
    return error;
  }
}

beforeEach(() => {
  touched.mockClear();
  auth.mockReset();
  auth.mockResolvedValue({ userId: null });
  vi.stubEnv('BLOG_BOT_API_KEY', 'test-bot-key-0123456789-abcdefghijklmnop');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('관리자 확인', () => {
  it('검사할 화면과 server action을 찾는다', () => {
    expect(pagePaths).toContain('/src/app/admin/page.tsx');
    expect(adminActionPaths).toContain(
      '/src/app/admin/posts/new/_services/save-post.ts'
    );
    expect(actionPaths).toEqual(expect.arrayContaining(publicActions));
    expect(Object.keys(routes)).toEqual(expect.arrayContaining(publicRoutes));
    expect(botRoutePaths).toContain('/src/app/api/bot/posts/route.ts');
  });

  it.each(pagePaths)('화면: %s', { timeout: screenTimeout }, async (path) => {
    const page = await screens[path]();

    expect(await settle(page.default, props)).toMatchObject({
      digest: expect.stringMatching(/^NEXT_REDIRECT;replace;\/;/),
    });
    expect(touched).not.toHaveBeenCalled();
  });

  it.each(Object.keys(screens))(
    '화면을 둘러싼 부분: %s',
    { timeout: screenTimeout },
    async (path) => {
      const screen = await screens[path]();

      for (const name of ['default', 'generateMetadata']) {
        if (screen[name]) await settle(screen[name], props);
      }
      expect(touched).not.toHaveBeenCalled();
    }
  );

  it.each(adminActionPaths)('server action: %s', async (path) => {
    // 함수 안에 쓴 'use server'는 여기서 실행해 볼 수 없으므로 파일 맨 위에만 쓴다
    expect(sources[path]).toMatch(/^['"]use server['"]/);

    const actions = Object.values(await modules[path]()).filter(
      (value) => typeof value === 'function'
    );
    expect(actions).not.toHaveLength(0);

    for (const action of actions) {
      auth.mockClear();
      const result = await settle(action);
      const message =
        result instanceof Error
          ? result.message
          : (result as { error?: string }).error;
      expect(message).toBe('인증이 필요합니다');
      expect(auth).toHaveBeenCalledOnce();
    }
    expect(touched).not.toHaveBeenCalled();
  });

  it('관리자용 API와 봇 API는 401로 거절한다', async () => {
    for (const path of [...adminRoutePaths, ...botRoutePaths]) {
      const route = await routes[path]();
      for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
        if (!route[method]) continue;
        const response = await settle(
          route[method],
          new Request('http://localhost/'),
          props
        );
        expect(response, `${method} ${path}`).toMatchObject({ status: 401 });
      }
    }
    expect(touched).not.toHaveBeenCalled();
  });

  it('Clerk의 auth()는 확인 함수와 방문 기록에서만 부른다', () => {
    const paths = Object.keys(sources).filter((path) =>
      /import \{[^}]*\bauth\b[^}]*\} from '@clerk\/nextjs\/server'/.test(
        sources[path]
      )
    );
    expect(paths.sort()).toEqual([
      '/src/app/api/track/route.ts',
      '/src/lib/admin-auth.ts',
    ]);
  });
});
