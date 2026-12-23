import { type Page, expect, test } from '@playwright/test';

/**
 * 좁은 폰에서 옆으로 넘치는지 본다. `overflow-x: clip`이면 스크롤 폭에는 잡히지 않으므로
 * 글자와 버튼이 화면 밖으로 나가는지도 함께 본다.
 */
function findOverflow(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const isScrollable = document.documentElement.scrollWidth > width;
    const outside = [
      ...document.querySelectorAll('header *, h1, h2, h3, main p, main a'),
    ]
      .filter((el) => {
        if (!el.checkVisibility()) return false;
        // 옆으로 밀어 보는 목록과 흐르는 띠 안쪽은 일부러 화면보다 넓다
        for (let node = el.parentElement; node; node = node.parentElement) {
          const { overflowX } = getComputedStyle(node);
          if (['auto', 'scroll', 'hidden'].includes(overflowX)) return false;
        }
        return el.getBoundingClientRect().right > width + 1;
      })
      .map((el) => `${el.tagName} ${el.textContent?.trim().slice(0, 30)}`);
    return isScrollable ? ['가로 스크롤', ...outside] : outside;
  });
}

for (const width of [390, 375]) {
  test.describe(`폭 ${width}px`, () => {
    test.use({ viewport: { width, height: 844 } });

    for (const path of [
      '/',
      '/posts',
      '/apps',
      '/apps/haruchi-fit',
      '/apps/ralli',
      '/apps/golf-counter',
    ]) {
      test(`${path}가 옆으로 넘치지 않는다`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator('main')).toBeVisible();
        expect(await findOverflow(page)).toEqual([]);
      });
    }

    test('글이 옆으로 넘치지 않는다', async ({ page }) => {
      await page.goto('/posts');
      const href = await page
        .locator('main a[href^="/posts/"]')
        .first()
        .getAttribute('href');
      await page.goto(href ?? '');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await findOverflow(page)).toEqual([]);
    });
  });
}
