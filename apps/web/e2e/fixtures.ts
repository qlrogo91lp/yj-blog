import { test as base } from '@playwright/test';

export { expect, type Locator, type Page } from '@playwright/test';

/**
 * 모든 화면 테스트가 쓰는 `test`. 방문 기록(`/api/track`)이 연결된 DB에 쓰이지 않게 막는다.
 * 하루 방문 수, 유입 경로, 글 조회수가 모두 이 주소 하나로 쓰인다.
 *
 * `@playwright/test`의 `test`를 바로 쓰면 막히지 않으므로 ESLint가 그 import를 막는다.
 */
export const test = base.extend({
  context: async ({ context }, runTest) => {
    await context.route('**/api/track', (route) =>
      route.fulfill({ json: { ok: true } })
    );
    await runTest(context);
  },
});
