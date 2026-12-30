import { type Page, expect, test } from './fixtures';

/**
 * 새 글 화면에서 사진을 붙여넣고, 올리고, 실패한 사진을 다시 올린다.
 *
 * 사진 저장소와 DB에 쓰지 않게 업로드에는 여기서 답하고 저장 요청은 막는다. 관리자 세션
 * 토큰(`E2E_ADMIN_TOKEN`)이 있을 때만 돈다.
 */
const adminToken = process.env.E2E_ADMIN_TOKEN;
const uploadedUrl = 'https://assets.yjlogs.com/images/e2e.png';

test.skip(!adminToken, '관리자 세션 토큰이 없습니다');

/** 글 두 문단 사이에 가로 400, 세로 300인 사진을 붙여넣는다 */
async function pastePhotos(page: Page, count: number) {
  await page.locator('.ProseMirror').click();
  await page.keyboard.type('앞 글');
  await page.keyboard.press('Enter');
  await page.keyboard.type('뒷글');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('End');
  await page.evaluate(async (photoCount) => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 300;
    canvas.getContext('2d')!.fillRect(0, 0, 400, 300);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done));
    const clipboardData = new DataTransfer();
    for (let i = 0; i < photoCount; i++) {
      clipboardData.items.add(
        new File([blob!], `${i}.png`, { type: 'image/png' })
      );
    }
    document
      .querySelector('.ProseMirror')!
      .dispatchEvent(
        new ClipboardEvent('paste', { clipboardData, bubbles: true })
      );
  }, count);
}

/** 업로드마다 답을 정한다. 저장하려고 보낸 본문은 savedBodies에 모은다 */
async function openNewPost(
  page: Page,
  baseURL: string,
  answerUpload: (count: number) => Promise<object>
) {
  const savedBodies: string[] = [];
  let uploadCount = 0;
  await page.route(`${baseURL}/**`, async (route) => {
    const request = route.request();
    if (request.url().endsWith('/api/track')) return route.fallback();
    if (request.url().endsWith('/admin/posts/images')) {
      return route.fulfill({ json: await answerUpload(++uploadCount) });
    }
    if (request.method() === 'POST') {
      savedBodies.push(request.postData() ?? '');
      return route.abort();
    }
    // 토큰이 바깥 주소로 나가지 않게 이 서버로 가는 요청에만 붙인다
    return route.continue({
      headers: {
        ...request.headers(),
        authorization: `Bearer ${adminToken}`,
      },
    });
  });
  await page.route(uploadedUrl, (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"/>',
    })
  );
  await page.goto('/admin/posts/new');
  await page.getByPlaceholder('제목을 입력하세요').fill('사진 시험');
  return savedBodies;
}

const uploaded = { url: uploadedUrl, postId: 1 };

test('붙여넣은 사진을 바로 보여 주고, 다 올라가도 아래 글이 움직이지 않는다', async ({
  page,
  baseURL,
}) => {
  let finishUpload!: () => void;
  const isFinished = new Promise<void>((done) => (finishUpload = done));
  await openNewPost(page, baseURL!, async () => {
    await isFinished;
    return uploaded;
  });
  await pastePhotos(page, 1);

  const photo = page.locator('[data-photo-id] img');
  const next = page.getByText('뒷글', { exact: true });
  await expect(page.getByText('올리는 중', { exact: true })).toBeVisible();
  await expect(photo).toHaveAttribute('src', /^blob:/);
  // CSP가 임시 주소를 막으면 사진이 비어 있다
  expect(await photo.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(
    400
  );
  // 넣은 자리가 화면 밖이면 보이는 곳까지 한 번 스크롤한다. 그 뒤부터 잰다
  await expect(photo).toBeInViewport({ ratio: 1 });
  const before = await next.boundingBox();

  finishUpload();
  await expect(photo).toHaveAttribute('src', uploadedUrl);
  await expect(page.getByText('올렸습니다')).toHaveCount(0);
  expect(await next.boundingBox()).toEqual(before);
});

test('실패한 사진은 저장할 내용에서 빠지고, 다시 올리면 들어간다', async ({
  page,
  baseURL,
}) => {
  const savedBodies = await openNewPost(page, baseURL!, async (count) =>
    count === 2 ? { error: '업로드에 실패했습니다' } : uploaded
  );
  await pastePhotos(page, 2);
  await expect(page.getByText('못 올린 사진 1장')).toBeVisible();

  const save = async () => {
    const count = savedBodies.length;
    await page.getByRole('button', { name: '임시저장' }).click();
    await expect.poll(() => savedBodies.length).toBeGreaterThan(count);
    return savedBodies.at(-1)!;
  };
  const failedBody = await save();
  expect(failedBody.split(uploadedUrl)).toHaveLength(2);
  expect(failedBody).not.toContain('blob:');

  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(page.getByText('못 올린 사진 1장')).toHaveCount(0);
  const retriedBody = await save();
  expect(retriedBody.split(uploadedUrl)).toHaveLength(3);
  expect(retriedBody).not.toContain('blob:');
});
