import { NextResponse } from 'next/server';
import { clerkMiddleware } from '@clerk/nextjs/server';
import { isAdminUser } from '@/lib/admin-auth';

/**
 * 관리자가 아니면 `/admin` 화면을 열기 전에 돌려보낸다. 화면과 server action도 저마다
 * `@/lib/admin-auth`로 확인하므로 여기는 한 겹 더 두는 것이다.
 *
 * - 주소를 열 때: 홈으로 보낸다.
 * - 화면 안에서 옮겨 갈 때(fetch): 401을 받으면 Next가 그 주소를 새로 연다. 오래 켜 둔 탭의
 *   세션이 만료돼 있어도 새로 열면서 Clerk가 세션을 되살린다.
 * - server action(POST): 여기서 막으면 화면에 이유가 나오지 않으므로 각 action이 거절한다.
 */
export default clerkMiddleware(async (auth, request) => {
  if (!/^\/admin(\/|$)/.test(request.nextUrl.pathname)) return;
  if (request.method === 'POST') return;

  const { userId } = await auth();
  if (isAdminUser(userId)) return;

  return request.headers.get('sec-fetch-dest') === 'empty'
    ? new NextResponse(null, { status: 401 })
    : NextResponse.redirect(new URL('/', request.url));
});

/**
 * Clerk를 인증이 실제로 필요한 경로에만 적용한다.
 *
 * 공개 라우트(`/`, `/posts/*`, `/tags` 등)는 `auth()`를 호출하지 않고,
 * 공개 Server Action(addComment·removeComment)도 bcrypt 비밀번호 방식이라
 * Clerk와 무관하다. 전역 적용 시 CDN 캐시가 HIT여도 요청당 ~85ms가 붙는다.
 *
 * `/api/track`만 포함하는 이유: 관리자 본인의 방문을 집계에서 제외하기 위해
 * `auth()`를 사용하는 곳이 `api/track`뿐이기 때문이다. 그 외 `/api/*`
 * (예: `api/posts`, `api/posts/tags`)는 인증이 필요 없는 공개 읽기 엔드포인트라
 * 의도적으로 matcher에서 제외한다.
 */
export const config = {
  matcher: ['/admin/:path*', '/api/track'],
};
