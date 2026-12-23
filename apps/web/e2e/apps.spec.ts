import { expect, test } from './fixtures';

// 768px은 카드가 두 줄로 놓이면서 폰만큼 좁아지는 폭이다
for (const width of [320, 360, 375, 390, 393, 768, 1440]) {
  test(`폭 ${width}px에서 글자 수 세기 카드의 글과 숫자가 잘리지 않는다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/apps');

    const preview = page.getByRole('img', { name: '글자 수 세기 화면' });
    await expect(preview).toBeVisible();

    const { textBottom, boxBottom, countsTop, countsBottom, coverBottom } =
      await preview.evaluate((el) => {
        const box = el.querySelector('p')!;
        const counts = el.querySelector('dl')!.getBoundingClientRect();
        const text = document.createRange();
        text.selectNodeContents(box);
        return {
          textBottom: text.getBoundingClientRect().bottom,
          boxBottom: box.getBoundingClientRect().bottom,
          countsTop: counts.top,
          countsBottom: counts.bottom,
          coverBottom: el.parentElement!.getBoundingClientRect().bottom,
        };
      });

    expect(textBottom).toBeLessThan(boxBottom);
    expect(boxBottom).toBeLessThan(countsTop);
    expect(countsBottom).toBeLessThanOrEqual(coverBottom);
  });
}
