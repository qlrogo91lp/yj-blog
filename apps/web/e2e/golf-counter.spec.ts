import { type Page, expect, test } from './fixtures';

const PATH = '/apps/golf-counter';
const APP_STORE_URL =
  'https://apps.apple.com/us/app/golfcounter-with-watch/id6448967372';
const headings = [
  'Every stroke, right on your wrist.',
  'One tap. One stroke.',
  'The full scorecard, a turn away.',
  'A round is a workout — logged automatically.',
  'Every round adds up.',
  'Play the round. Not your phone.',
];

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

/** 화면이 몇 장 넘어갔는지. 0은 타수, 1은 1–9홀, 2는 10–18홀이다. */
function watchPage(page: Page) {
  return page.getByTestId('watch-pages').evaluate((el) => {
    const { m42 } = new DOMMatrix(getComputedStyle(el).transform);
    return (
      Math.round((Math.abs(m42) / el.getBoundingClientRect().height) * 100) /
      100
    );
  });
}

function crownY(page: Page) {
  return page
    .getByTestId('watch-crown')
    .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42);
}

const currentName = (page: Page) =>
  page.getByTestId('screen-names').locator('[aria-current="step"]');

const title = (page: Page, watch: 'hero-watch' | 'count-watch') =>
  page.getByTestId(watch).getByTestId('counter-title');

test('여섯 구간이 모두 보인다', async ({ page }) => {
  await page.goto(PATH);

  for (const name of headings) {
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }
});

test('검색과 공유에 쓰는 정보가 있다', async ({ page }) => {
  await page.goto(PATH);

  await expect(page).toHaveTitle(
    'GolfCounter – Golf Stroke Counter for Apple Watch'
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/apps\/golf-counter$/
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
    /\/golf-counter\/og-/
  );
  await expect(page.locator('#golf-counter')).toHaveAttribute('lang', 'en');

  const jsonLd = JSON.parse(
    (await page
      .locator('script[type="application/ld+json"]')
      .first()
      .textContent()) ?? '{}'
  );
  expect(jsonLd).toMatchObject({
    '@type': 'SoftwareApplication',
    name: 'GolfCounter',
    operatingSystem: 'iOS 17.0 or later, watchOS 10.0 or later',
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
  await expect(page).toHaveURL('/apps/golf-counter/privacy');
  await expect(
    page.getByRole('heading', { name: 'Privacy Policy', level: 1 })
  ).toBeVisible();
});

test('앱 목록 카드에 워치 화면이 보이고 소개페이지로 이어진다', async ({
  page,
}) => {
  await page.goto('/apps');

  const card = page.getByRole('link', { name: /GolfCounter/ });
  await expect(card.getByAltText('GolfCounter 워치 화면')).toHaveAttribute(
    'src',
    /watch-cover-counter-en/
  );
  await card.click();
  await expect(page).toHaveURL(PATH);
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
]) {
  test(`폭 ${viewport.width}px 첫 화면에서 글과 버튼이 워치와 겹치지 않는다`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto(PATH);

    const overlaps = await page.locator('.golf-hero').evaluate((hero) => {
      const watch = hero
        .querySelector('[data-testid="hero-watch"]')!
        .getBoundingClientRect();
      return [...hero.querySelectorAll('h1, p, a, a + span')]
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return (
            box.right > watch.left &&
            box.left < watch.right &&
            box.bottom > watch.top &&
            box.top < watch.bottom
          );
        })
        .map((el) => el.textContent);
    });
    expect(overlaps).toEqual([]);
  });
}

test('첫 화면의 링이 저절로 차고 총타수와 오버파가 함께 바뀐다', async ({
  page,
}) => {
  await page.goto(PATH);
  const watch = page.getByTestId('hero-watch');

  for (const [total, overPar] of [
    [51, '+5'],
    [47, '+5'],
    [48, '+2'],
    [49, '+3'],
    [50, '+4'],
    [51, '+5'],
  ] as const) {
    await expect(title(page, 'hero-watch')).toHaveText(`Hole 12 · ${total}`);
    await expect(watch.getByText(overPar, { exact: true })).toBeVisible();
  }
});

test('타수를 세는 대로 맞는 항목이 켜진다', async ({ page }) => {
  await page.goto(PATH);
  await page.getByTestId('count-watch').scrollIntoViewIfNeeded();
  const green = 'rgb(52, 199, 89)';

  await expect(page.getByTestId('par-screen')).toBeVisible();
  await expect(page.getByText(/^Nine or eighteen holes/)).toHaveCSS(
    'color',
    green
  );
  await expect(title(page, 'count-watch')).toHaveText('Hole 4 · 16', {
    timeout: 10_000,
  });
  await expect(page.getByText('Count swings and putts separately')).toHaveCSS(
    'color',
    green
  );
  await expect(title(page, 'count-watch')).toHaveText('Hole 4 · 19', {
    timeout: 10_000,
  });
  await expect(title(page, 'count-watch')).toHaveText('Hole 4 · 18');
  await expect(page.getByText('Undo a miscount with one tap')).toHaveCSS(
    'color',
    green
  );
});

test('스크롤하면 크라운이 돌며 스코어카드로 넘어가고, 올리면 돌아온다', async ({
  page,
}) => {
  await page.goto(PATH);

  await scrollWatchTo(page, 0);
  await expect.poll(() => watchPage(page)).toBe(0);
  await expect(currentName(page)).toHaveText('Counter');
  const start = await crownY(page);

  await scrollWatchTo(page, 0.47);
  await expect.poll(() => watchPage(page)).toBe(1);
  await expect(currentName(page)).toHaveText('Holes 1–9');
  const middle = await crownY(page);
  expect(middle).toBeLessThan(start);

  await scrollWatchTo(page, 1);
  await expect.poll(() => watchPage(page)).toBe(2);
  await expect(currentName(page)).toHaveText('Holes 10–18');
  expect(await crownY(page)).toBeLessThan(middle);

  // 여러 화면을 한꺼번에 되감아도 처음으로 돌아온다
  await scrollWatchTo(page, 0);
  await expect.poll(() => watchPage(page)).toBe(0);
  await expect(currentName(page)).toHaveText('Counter');
});

test.describe('밝은 설정', () => {
  test.use({ colorScheme: 'light' });

  test('저작권 줄은 이 페이지에서도 어둡다', async ({ page }) => {
    await page.goto(PATH);
    await expect
      .poll(() =>
        page.evaluate(() => getComputedStyle(document.body).backgroundColor)
      )
      .toBe('rgb(5, 10, 6)');
    await expect(page.locator('footer')).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)'
    );
  });
});

/** 워치 구간의 글·워치·화면 이름가 메뉴 줄 아래부터 화면 끝 사이에 다 들어오는지 본다. */
function isWatchStageUncut(page: Page) {
  return page.getByTestId('watch-pin').evaluate((el) => {
    const boxOf = (node?: Element | null) => node?.getBoundingClientRect();
    const header = boxOf(document.querySelector('header'));
    const heading = boxOf(el.querySelector('h2'));
    const text = boxOf(el.querySelector('h2 + p'));
    const watch = boxOf(el.querySelector('[role="img"]'));
    const names = boxOf(el.querySelector('[data-testid="screen-names"]'));
    if (!header || !heading || !text || !watch || !names) return false;
    return (
      heading.top >= header.bottom &&
      text.bottom <= watch.top &&
      watch.bottom <= names.top &&
      names.bottom <= window.innerHeight &&
      names.right <= document.documentElement.clientWidth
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
      await scrollWatchTo(page, 0.47);

      await expect(pin).toHaveAttribute('data-static', 'false');
      // 화면 높이만큼만 달라지고, 움직임의 길이(1470px)는 그대로다
      await expect
        .poll(async () => ((await pin.boundingBox())?.height ?? 0) - height)
        .toBe(1470);
      await expect.poll(() => isWatchStageUncut(page)).toBe(true);
      await expect.poll(() => watchPage(page)).toBe(1);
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
    expect(await watchPage(page)).toBe(1);
    await expect(currentName(page)).toHaveText('Holes 1–9');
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
    expect(await watchPage(page)).toBe(1);
    await expect(currentName(page)).toHaveText('Holes 1–9');
    await expect(title(page, 'hero-watch')).toHaveText('Hole 12 · 51');
    await expect(title(page, 'count-watch')).toHaveText('Hole 4 · 18');
    await expect(page.getByTestId('tap-dot')).toHaveCount(0);

    // toBeVisible()은 opacity:0을 감지하지 못하므로 조상까지 곱한 값을 본다
    for (const name of headings) {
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
