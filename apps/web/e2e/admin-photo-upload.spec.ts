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

/** 글을 쓰다가 사진을 붙여넣고 이어서 쓴다. 크기를 정하지 않으면 가로 400, 세로 300이다 */
async function pastePhotos(
  page: Page,
  count: number,
  size = { width: 400, height: 300 }
) {
  await page.locator('.ProseMirror').click();
  await page.keyboard.type('앞 글');
  await page.keyboard.press('Enter');
  await page.evaluate(
    async ({ photoCount, width, height }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d')!.fillRect(0, 0, width, height);
      const blob = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done)
      );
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
    },
    { photoCount: count, ...size }
  );
  await expect(page.locator('[data-photo-id]')).toHaveCount(count);
  await page.keyboard.type('뒷글');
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
  const before = await next.boundingBox();
  expect(before!.y).toBeGreaterThan((await photo.boundingBox())!.y + 300);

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

test('폰 세로 캡처 묶음에서도 표시와 도구가 서로 겹치지 않는다', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await openNewPost(page, baseURL!, async (count) => {
    if (count === 1) return { error: '업로드에 실패했습니다' };
    return new Promise(() => {});
  });
  await pastePhotos(page, 3, { width: 390, height: 844 });
  await expect(page.getByText('올리지 못했습니다')).toBeVisible();
  // 대기 중인 마지막 사진은 화면 밖이므로 첫 사진을 눌러 묶음을 고른다
  const [first] = await page.locator('[data-photo-id] img').all();
  await first.click({ position: { x: 60, y: 180 } });
  await expect(page.getByRole('toolbar')).not.toHaveCount(0);

  const overlaps = await page.evaluate(() => {
    const boxes = [
      ...document.querySelectorAll(
        '[data-photo-id] :is([role=status], [role=alert], [role=toolbar])'
      ),
    ].map((el) => ({
      name: el.textContent || '도구',
      rect: el.getBoundingClientRect(),
    }));
    return boxes.flatMap((a, i) =>
      boxes
        .slice(i + 1)
        .filter(
          (b) =>
            a.rect.left < b.rect.right &&
            b.rect.left < a.rect.right &&
            a.rect.top < b.rect.bottom &&
            b.rect.top < a.rect.bottom
        )
        .map((b) => `${a.name} / ${b.name}`)
    );
  });
  expect(overlaps).toEqual([]);
});

test('고르지 않은 묶음은 버튼이 뜨는 자리를 잡아도 끌린다', async ({
  page,
  baseURL,
}) => {
  // 놓을 자리가 아래 저장 줄에 가리지 않는 높이
  await page.setViewportSize({ width: 1280, height: 1300 });
  await openNewPost(page, baseURL!, async () => uploaded);
  await pastePhotos(page, 2);
  await page.keyboard.press('Enter');
  await page.keyboard.type('끝 글');
  await expect(page.locator('[data-photo-id] [role=status]')).toHaveCount(0);

  // 사진을 고르면 이 자리에 "대표" 버튼이 뜬다
  const photo = (await page.locator('[data-photo-id]').first().boundingBox())!;
  const end = (await page.getByText('끝 글', { exact: true }).boundingBox())!;
  await page.mouse.move(photo.x + 35, photo.y + 28);
  await page.mouse.down();
  await page.mouse.move(photo.x + 50, photo.y + 60, { steps: 5 });
  await page.mouse.move(end.x + 10, end.y + end.height - 3, { steps: 10 });
  await page.mouse.up();

  await expect
    .poll(async () => {
      const text = await page.getByText('뒷글', { exact: true }).boundingBox();
      const moved = await page.locator('[data-photo-id]').first().boundingBox();
      return moved!.y > text!.y;
    })
    .toBe(true);
});
