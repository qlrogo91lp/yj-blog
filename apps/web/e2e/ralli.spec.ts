import { type Page, expect, test } from '@playwright/test';

const PATH = '/apps/ralli';
const APP_STORE_URL = 'https://apps.apple.com/us/app/ralli/id6449350578';

/** 워치 구간을 고정된 동안의 진행도(0~1)까지 스크롤한다. */
async function scrollWatchTo(page: Page, progress: number) {
  await page.getByTestId('watch-pin').evaluate((el, value) => {
    const { top, height } = el.getBoundingClientRect();
    window.scrollTo(
      0,
      top + window.scrollY + (height - window.innerHeight) * value
    );
  }, progress);
}

const watchScore = (page: Page) =>
  page.getByTestId('watch-pin').getByTestId('score-screen');

function opacityOf(page: Page, testId: string) {
  return page
    .getByTestId(testId)
    .evaluate((el) => Number(getComputedStyle(el).opacity));
}

/** 크라운 띠의 세로 위치. 위로 돌리면 작아지고 아래로 돌리면 커진다. */
function crownY(page: Page) {
  return page
    .getByTestId('watch-crown')
    .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42);
}

test('여섯 구간이 모두 보인다', async ({ page }) => {
  await page.goto(PATH);

  for (const name of [
    'Tennis scores, right on your wrist.',
    'Play by your own rules.',
    'Turn the crown. Point scored.',
    'A match is a workout — logged automatically.',
    'Every match, back on your iPhone.',
    'Go win the next one.',
  ]) {
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }
});

test('검색과 공유에 쓰는 정보가 있다', async ({ page }) => {
  await page.goto(PATH);

  await expect(page).toHaveTitle(
    'Ralli – Tennis Score Counter for Apple Watch'
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/apps\/ralli$/
  );
  await expect(
    page.locator('link[rel="alternate"][type="application/rss+xml"]')
  ).toHaveAttribute('href', /\/feed\.xml$/);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
    'content',
    'YJlogs'
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    /\/ralli\/og-/
  );
  await expect(page.locator('#ralli')).toHaveAttribute('lang', 'en');

  const jsonLd = JSON.parse(
    (await page
      .locator('script[type="application/ld+json"]')
      .first()
      .textContent()) ?? '{}'
  );
  expect(jsonLd).toMatchObject({
    '@type': 'SoftwareApplication',
    name: 'Ralli',
    downloadUrl: APP_STORE_URL,
  });
});

test('다운로드·문의·개인정보처리방침 링크가 맞다', async ({ page }) => {
  await page.goto(PATH);

  await expect(page.locator(`a[href="${APP_STORE_URL}"]`)).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'Support' })).toHaveAttribute(
    'href',
    /^mailto:/
  );
  await page.getByRole('link', { name: 'Privacy Policy' }).click();
  await expect(page).toHaveURL('/apps/ralli/privacy');
  await expect(
    page.getByRole('heading', { name: 'Privacy Policy', level: 1 })
  ).toBeVisible();
});

test('앱 목록 카드에 워치 화면이 보이고 소개페이지로 이어진다', async ({
  page,
}) => {
  await page.goto('/apps');

  const card = page.getByRole('link', { name: /Ralli/ });
  await expect(card.getByAltText('Ralli 워치 화면')).toHaveAttribute(
    'src',
    /watch-cover-score-en/
  );
  await card.click();
  await expect(page).toHaveURL(PATH);
});

test('첫 화면의 점수가 저절로 오른다', async ({ page }) => {
  await page.goto(PATH);
  const score = page.locator('.ralli-hero').getByTestId('score-screen');

  await expect(score).toContainText('3015');
  await expect(score).toContainText('4015');
  await expect(score).toContainText('5:3');
});

test('경기 방식을 고르는 대로 맞는 항목이 켜진다', async ({ page }) => {
  await page.goto(PATH);
  await page.getByTestId('format-games').scrollIntoViewIfNeeded();

  const lime = 'rgb(200, 255, 61)';
  await expect(
    page.getByText('One set, or best of three', { exact: true })
  ).toHaveCSS('color', lime);
  await expect(page.getByTestId('format-games')).toHaveAttribute(
    'data-games',
    '6'
  );
  await expect(
    page.getByText('Sets to 4, 5, or 6 games', { exact: true })
  ).toHaveCSS('color', lime);
  await expect(page.getByTestId('format-games')).toHaveAttribute(
    'data-games',
    '4'
  );
});

test('스크롤하면 크라운이 돌며 한 점씩 오르고, 올리면 돌아온다', async ({
  page,
}) => {
  await page.goto(PATH);

  await scrollWatchTo(page, 0);
  await expect(watchScore(page)).toContainText('MEOPP00');
  await expect.poll(() => opacityOf(page, 'watch-hint-up')).toBe(1);
  await expect.poll(() => opacityOf(page, 'watch-hint-down')).toBe(0);
  const start = await crownY(page);

  await scrollWatchTo(page, 0.24);
  await expect(watchScore(page)).toContainText('MEOPP150');
  await expect.poll(() => opacityOf(page, 'guide-up')).toBe(1);
  expect(await crownY(page)).toBeLessThan(start);

  await scrollWatchTo(page, 0.56);
  await expect(watchScore(page)).toContainText('MEOPP300');
  await expect.poll(() => opacityOf(page, 'guide-up')).toBe(0);
  const top = await crownY(page);

  await scrollWatchTo(page, 0.75);
  await expect(watchScore(page)).toContainText('MEOPP3015');
  await expect.poll(() => opacityOf(page, 'guide-down')).toBe(1);
  await expect.poll(() => opacityOf(page, 'watch-hint-up')).toBe(0);
  await expect.poll(() => crownY(page)).toBeGreaterThan(top);

  // 여러 구간을 한꺼번에 되감아도 처음 점수로 돌아온다
  await scrollWatchTo(page, 0);
  await expect(watchScore(page)).toContainText('MEOPP00');
});

test.describe('밝은 설정', () => {
  test.use({ colorScheme: 'light' });

  test('저작권 줄은 이 페이지에서도 어둡다', async ({ page }) => {
    await page.goto(PATH);
    await expect
      .poll(() =>
        page.evaluate(() => getComputedStyle(document.body).backgroundColor)
      )
      .toBe('rgb(7, 16, 11)');
    await expect(page.locator('footer')).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)'
    );
  });
});

/** 워치 구간의 글·워치·표시가 메뉴 줄 아래부터 화면 끝 사이에 다 들어오는지 본다. */
function isWatchStageUncut(page: Page) {
  return page.getByTestId('watch-pin').evaluate((el) => {
    const boxOf = (node?: Element | null) => node?.getBoundingClientRect();
    const header = boxOf(document.querySelector('header'));
    const heading = boxOf(el.querySelector('h2'));
    const text = boxOf(el.querySelector('h2 + p'));
    const watch = boxOf(el.querySelector('[role="img"]'));
    const guide = boxOf(
      el.querySelector('[data-testid="guide-down"]')?.parentElement
    );
    if (!header || !heading || !text || !watch || !guide) return false;
    return (
      heading.top >= header.bottom &&
      text.bottom <= watch.top &&
      watch.bottom <= guide.top &&
      guide.bottom <= window.innerHeight &&
      guide.right <= document.documentElement.clientWidth
    );
  });
}

test.describe('세로로 든 작은 폰', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('주소창이 접히고 펴져도 고정이 풀리지 않고 잘리지 않는다', async ({
    page,
  }) => {
    await page.goto(PATH);
    const pin = page.getByTestId('watch-pin');

    for (const height of [667, 553, 667, 553]) {
      await page.setViewportSize({ width: 375, height });
      await scrollWatchTo(page, 0.5);

      await expect(pin).toHaveAttribute('data-static', 'false');
      // 화면 높이만큼만 달라지고, 움직임의 길이(1420px)는 그대로다
      await expect
        .poll(async () => ((await pin.boundingBox())?.height ?? 0) - height)
        .toBe(1420);
      await expect.poll(() => isWatchStageUncut(page)).toBe(true);
      await expect(watchScore(page)).toContainText('MEOPP300');
    }
  });
});

test.describe('가로로 든 폰', () => {
  test.use({ viewport: { width: 667, height: 331 } });

  test('고정하지 않고 멈춘 그림으로 보인다', async ({ page }) => {
    await page.goto(PATH);
    const pin = page.getByTestId('watch-pin');

    await expect(pin).toHaveAttribute('data-static', 'true');
    await expect(pin.locator('> div')).toHaveCSS('position', 'static');
    await expect(watchScore(page)).toContainText('MEOPP3015');
  });

  test.describe('스크립트가 뜨기 전', () => {
    test.use({ javaScriptEnabled: false });

    test('처음부터 고정하지 않는다', async ({ page }) => {
      await page.goto(PATH);
      const pin = page.getByTestId('watch-pin');
      const stageBox = await pin.locator('> div').boundingBox();
      expect(stageBox?.height).toBeGreaterThan(331);
      expect((await pin.boundingBox())?.height).toBe(stageBox?.height);
    });
  });
});

test.describe('움직임 줄이기', () => {
  test('고정하지 않고 모든 구간이 멈춘 그림으로 보인다', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(PATH);
    const pin = page.getByTestId('watch-pin');

    await expect(pin).toHaveAttribute('data-static', 'true');
    await expect(pin.locator('> div')).toHaveCSS('position', 'static');
    await expect(watchScore(page)).toContainText('MEOPP3015');
    await expect(
      page.locator('.ralli-hero').getByTestId('score-screen')
    ).toContainText('MEOPP3015');
    await expect(page.getByTestId('tap-dot')).toHaveCount(0);

    // toBeVisible()은 opacity:0을 감지하지 못하므로 조상까지 곱한 값을 본다
    for (const name of [
      'Tennis scores, right on your wrist.',
      'Turn the crown. Point scored.',
      'Go win the next one.',
    ]) {
      const opacity = await page
        .getByRole('heading', { name })
        .evaluate((el) => {
          let value = 1;
          for (let node: Element | null = el; node; node = node.parentElement) {
            value *= Number(getComputedStyle(node).opacity);
          }
          return value;
        });
      expect(opacity).toBe(1);
    }
  });
});
