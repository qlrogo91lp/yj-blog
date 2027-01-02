import { expect, test } from './fixtures';

/**
 * 창이나 셀렉트를 열면 Radix가 스크롤을 잠그며 사라진 막대만큼 body에 여백을 준다. 이 블로그는
 * scrollbar-gutter로 막대 자리를 늘 남겨 두므로, 여백이 더해지면 화면이 좌우로 흔들린다.
 *
 * 막대가 자리를 차지하는지는 기기마다 달라, Radix가 넣는 규칙을 직접 넣어 확인한다.
 */
test('스크롤을 잠가도 본문이 좌우로 움직이지 않는다', async ({ page }) => {
  await page.goto('/apps/ralli');
  const left = () =>
    page
      .getByRole('heading', { level: 1 })
      .evaluate((el) => el.getBoundingClientRect().left);
  const before = await left();

  await page.addStyleTag({
    content:
      'body[data-scroll-locked] { overflow: hidden !important; margin-right: 11px !important; }',
  });
  await page.evaluate(() =>
    document.body.setAttribute('data-scroll-locked', '1')
  );

  await expect(page.locator('body')).toHaveCSS('margin-right', '0px');
  expect(await left()).toBe(before);
});
