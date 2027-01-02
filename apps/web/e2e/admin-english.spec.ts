import { expect, test } from './fixtures';

/**
 * 관리자 화면에서 영어판을 만들고, 발행하고, 한국어판만 내리고, 영어판을 지운다.
 *
 * 글을 실제로 바꾸므로 시험용 DB에서만 돌린다. 관리자 세션 토큰(`E2E_ADMIN_TOKEN`)이 있고, 연결된 DB에
 * 아래 제목의 발행된 글이 영어판 없이 있을 때만 돈다. 둘 중 하나라도 없으면 아무것도 쓰기 전에 건너뛴다.
 */
const adminToken = process.env.E2E_ADMIN_TOKEN;
const postTitle = 'E2E 영어판 시험 글';
const englishTitle = 'E2E English version';

test.skip(!adminToken, '관리자 세션 토큰이 없습니다');

test('영어판을 만들고 발행한 뒤 한국어판만 내리고, 영어판을 지운다', async ({
  page,
  baseURL,
}) => {
  test.slow();
  // 토큰이 바깥 주소로 나가지 않게 이 서버로 가는 요청에만 붙인다
  await page.route(`${baseURL}/**`, (route) =>
    route.request().url().endsWith('/api/track')
      ? route.fallback()
      : route.continue({
          headers: {
            ...route.request().headers(),
            authorization: `Bearer ${adminToken}`,
          },
        })
  );

  const row = page.getByRole('listitem').filter({ hasText: postTitle });
  const makeLink = row.getByRole('link', { name: '영어판 만들기' });
  const openList = async () => {
    await page.goto('/admin/posts');
    await expect(
      page.getByRole('heading', { level: 1, name: '글 관리' })
    ).toBeVisible();
  };

  await openList();
  test.skip(
    (await makeLink.count()) !== 1,
    `연결된 DB에 영어판이 없는 "${postTitle}"이 없습니다`
  );
  const koreanPath = await row
    .getByRole('link', { name: postTitle })
    .getAttribute('href');
  const englishPath = `/en${koreanPath}`;
  const statusOf = async (path: string) =>
    (await page.request.get(path)).status();

  await test.step('만들기를 눌러도 고치기 전에는 저장하지 않는다', async () => {
    await makeLink.click();
    // 개발 서버는 이 화면을 처음 열 때 만드느라 늦다
    await expect(page).toHaveURL(/\/admin\/posts\/\d+\/edit\/en$/, {
      timeout: 30_000,
    });
    // 한국어 본문이 채워져 있다
    await expect(page.locator('.ProseMirror')).not.toBeEmpty();
    await expect(
      page.getByRole('button', { name: '발행', exact: true })
    ).toBeDisabled();

    await openList();
    await expect(makeLink).toBeVisible();
  });

  await test.step('저장하면 초안이고, 발행하면 영어 글이 열린다', async () => {
    await makeLink.click();
    await page.getByPlaceholder('제목을 입력하세요').fill(englishTitle);
    await page.getByRole('button', { name: '임시저장' }).click();
    await expect(page.getByText(/^영어판 저장됨/)).toBeVisible();
    expect(await statusOf(englishPath)).toBe(404);

    await page.getByRole('button', { name: '발행', exact: true }).click();
    await page
      .getByRole('dialog', { name: '영어판을 발행할까요?' })
      .getByRole('button', { name: '발행' })
      .click();
    await expect(page).toHaveURL(new RegExp(`${englishPath}$`));
    await expect(
      page.getByRole('heading', { level: 1, name: englishTitle })
    ).toBeVisible();
    // 이 화면은 한국어 글을 미리 읽는다. 사람보다 빨리 다음 단계에서 글을 내리면, 내리기 전에 읽기 시작한
    // 화면이 늦게 저장되므로 끝날 때까지 기다린다
    await page.waitForLoadState('networkidle');
  });

  await test.step('한국어판만 내리면 영어 글은 그대로 열린다', async () => {
    await openList();
    await row.getByRole('switch', { name: '한국어판 비공개로 전환' }).click();
    await expect(row.getByText('영어판만 공개 중')).toBeVisible();
    expect(await statusOf(koreanPath!)).toBe(404);
    expect(await statusOf(englishPath)).toBe(200);
  });

  await test.step('영어판을 지우면 다시 만들 수 있고 한국어판은 남는다', async () => {
    await row.getByRole('button', { name: '수정' }).click();
    await page.getByRole('menuitem', { name: '영어판 고치기' }).click();
    await page.getByRole('button', { name: '지우기' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '영어판 지우기' })
      .click();
    await expect(page).toHaveURL(/\/admin\/posts$/);
    await expect(makeLink).toBeVisible();
    expect(await statusOf(englishPath)).toBe(404);
  });

  await test.step('다시 돌릴 수 있게 한국어판을 공개한다', async () => {
    await row.getByRole('switch', { name: '한국어판 발행' }).click();
    await page
      .getByRole('dialog', { name: '지금 발행할까요?' })
      .getByRole('button', { name: '발행' })
      .click();
    await expect(
      row.getByRole('switch', { name: '한국어판 비공개로 전환' })
    ).toBeVisible();
    expect(await statusOf(koreanPath!)).toBe(200);
  });
});
