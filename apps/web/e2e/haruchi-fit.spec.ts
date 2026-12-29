import { type Page, expect, test } from './fixtures';

const PATH = '/apps/haruchi-fit';
const APP_STORE_URL = 'https://apps.apple.com/app/id6824680383';

/** 워치 구간을 고정된 동안의 진행도(0~1)까지 스크롤한다. */
async function scrollWatchTo(page: Page, progress: number) {
  await page.getByTestId('watch-pin').evaluate((el: HTMLElement, value) => {
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + (el.offsetHeight - window.innerHeight) * value);
  }, progress);
}

/** 화면 영역 높이에 대한 화면 묶음의 이동량. 다 넘어가면 -1이다. */
function pageShift(page: Page) {
  return page.getByTestId('watch-pages').evaluate((el) => {
    const matrix = new DOMMatrix(getComputedStyle(el).transform);
    return matrix.m42 / (el as HTMLElement).offsetHeight;
  });
}

function opacityOf(page: Page, testId: string) {
  return page
    .getByTestId(testId)
    .evaluate((el) => Number(getComputedStyle(el).opacity));
}

function hasHorizontalOverflow(page: Page) {
  return page.evaluate(() => {
    const inner = document.documentElement.clientWidth;
    const grid = document.querySelector('[data-today]');
    return (
      document.documentElement.scrollWidth > inner + 1 ||
      (grid?.getBoundingClientRect().right ?? Infinity) > inner
    );
  });
}

test('여섯 구간이 모두 보인다', async ({ page }) => {
  await page.goto(PATH);

  for (const name of [
    'One square for every workout day.',
    'A workout grid that keeps growing.',
    'Lift and cardio in a single workout.',
    'Every workout, saved to Apple Health.',
    'No sets. No weights. Just a tag and a note.',
    "Fill in today's square.",
  ]) {
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }
});

test('검색과 공유에 쓰는 정보가 있다', async ({ page }) => {
  await page.goto(PATH);

  await expect(page).toHaveTitle(
    'Haruchi Fit – Workout Grid for Apple Watch & iPhone'
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/apps\/haruchi-fit$/
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    /\/haruchi-fit\/og-/
  );
  await expect(page.locator('#haruchi-fit')).toHaveAttribute('lang', 'en');

  const jsonLd = JSON.parse(
    (await page
      .locator('script[type="application/ld+json"]')
      .first()
      .textContent()) ?? '{}'
  );
  expect(jsonLd).toMatchObject({
    '@type': 'SoftwareApplication',
    name: 'Haruchi Fit',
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
  await expect(page).toHaveURL('/apps/haruchi-fit/privacy');
});

test('앱 목록 카드에 앱 화면이 보이고 소개페이지로 이어진다', async ({
  page,
}) => {
  await page.goto('/apps');

  const card = page.getByRole('link', { name: /Haruchi Fit/ });
  await expect(card.getByAltText('하루치핏 통계 화면')).toBeVisible();
  await expect(card.getByAltText('하루치핏 워치 화면')).toBeVisible();
  await card.click();
  await expect(page).toHaveURL(PATH);
});

test('워치 화면이 스크롤을 따라 넘어가고, 올리면 돌아온다', async ({
  page,
}) => {
  await page.goto(PATH);

  await scrollWatchTo(page, 0);
  await expect.poll(() => pageShift(page)).toBeCloseTo(0, 1);

  await scrollWatchTo(page, 0.52);
  await expect.poll(() => pageShift(page)).toBeCloseTo(-1, 1);
  await expect.poll(() => opacityOf(page, 'watch-toggled')).toBeLessThan(0.05);

  await scrollWatchTo(page, 1);
  await expect
    .poll(() => opacityOf(page, 'watch-toggled'))
    .toBeGreaterThan(0.95);

  await scrollWatchTo(page, 0);
  await expect.poll(() => pageShift(page)).toBeCloseTo(0, 1);
});

test.describe('밝은 설정', () => {
  test.use({ colorScheme: 'light' });

  test('저작권 줄은 이 페이지에서만 어둡다', async ({ page }) => {
    const bodyBackground = () =>
      page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    await page.goto(PATH);
    await expect.poll(bodyBackground).toBe('rgb(28, 28, 24)');
    await expect(page.locator('footer')).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)'
    );

    await page.goto('/apps');
    await expect.poll(bodyBackground).not.toBe('rgb(28, 28, 24)');
  });
});

for (const width of [390, 320]) {
  test.describe(`폭 ${width}px`, () => {
    test.use({ viewport: { width, height: 844 } });

    test('가로로 넘치지 않고 오늘 칸까지 첫 화면에 보인다', async ({
      page,
    }) => {
      await page.goto(PATH);
      expect(await hasHorizontalOverflow(page)).toBe(false);
      await expect(page.locator('[data-today]')).toBeInViewport({ ratio: 1 });
    });
  });
}

/** 워치 구간의 글·워치·막대가 메뉴 줄 아래부터 화면 끝 사이에 다 들어오는지 본다. */
function isWatchStageUncut(page: Page) {
  return page.getByTestId('watch-pin').evaluate((el) => {
    const header = document.querySelector('header')?.getBoundingClientRect();
    const boxes = [
      el.querySelector('h2'),
      el.querySelector('[role="img"]'),
      el.querySelector('[data-testid="cardio-fill"]')?.parentElement,
    ].map((node) => node?.getBoundingClientRect());
    const text = el.querySelector('h2 + p')?.getBoundingClientRect();
    const [heading, watch, bar] = boxes;
    if (!header || !heading || !text || !watch || !bar) return false;
    return (
      heading.top >= header.bottom &&
      text.bottom <= watch.top &&
      watch.bottom <= bar.top &&
      bar.bottom <= window.innerHeight
    );
  });
}

const pinHeight = (page: Page) =>
  page.getByTestId('watch-pin').evaluate((el: HTMLElement) => el.offsetHeight);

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
      // 화면 높이만큼만 달라지고, 움직임의 길이(1170px)는 그대로다
      await expect
        .poll(async () => (await pinHeight(page)) - height)
        .toBe(1170);
      await expect.poll(() => isWatchStageUncut(page)).toBe(true);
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
    await expect.poll(() => pageShift(page)).toBeCloseTo(-1, 2);
  });

  test.describe('스크립트가 뜨기 전', () => {
    test.use({ javaScriptEnabled: false });

    test('처음부터 고정하지 않는다', async ({ page }) => {
      await page.goto(PATH);
      const stage = page.getByTestId('watch-pin').locator('> div');
      const [stageBox, pinBox] = [
        await stage.boundingBox(),
        await page.getByTestId('watch-pin').boundingBox(),
      ];
      expect(stageBox?.height).toBeGreaterThan(331);
      expect(pinBox?.height).toBe(stageBox?.height);
    });
  });
});

test('마무리 링크는 마우스와 키보드에 반응한다', async ({ page }) => {
  await page.goto(PATH);
  const link = page.getByRole('link', { name: 'Support' });

  await expect(link).toHaveCSS('color', 'rgb(174, 172, 160)');
  await link.hover();
  await expect(link).toHaveCSS('color', 'rgb(245, 243, 236)');

  await page.mouse.move(0, 0);
  await expect(link).toHaveCSS('color', 'rgb(174, 172, 160)');
  await page.getByRole('link', { name: 'Privacy Policy' }).focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Privacy Policy' })).toHaveCSS(
    'color',
    'rgb(245, 243, 236)'
  );
});

test.describe('움직임 줄이기', () => {
  test('칸과 워치 구간이 멈춘 그림으로 다 보인다', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(PATH);

    await expect(page.getByTestId('watch-pin')).toHaveAttribute(
      'data-static',
      'true'
    );
    await expect.poll(() => pageShift(page)).toBeCloseTo(-1, 2);
    await expect(page.getByTestId('cardio-fill')).toHaveCSS(
      'transform',
      'none'
    );

    const today = page.locator('[data-today]');
    await expect(today).toHaveCSS('animation-name', 'none');
    await expect(today).toHaveCSS('background-color', 'rgb(255, 142, 0)');
  });
});
