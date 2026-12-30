import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendReplyNotification } from './email';
import type { PostLocale } from './post-locale';

const send = vi.hoisted(() =>
  vi.fn<(mail: { subject: string; html: string }) => Promise<void>>()
);
vi.mock('resend', () => ({
  Resend: class {
    emails = { send };
  },
}));

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://yjlogs.com';

const base = {
  to: 'reader@example.com',
  postTitle: '제목',
  postSlug: 'post',
  locale: 'ko' as PostLocale,
  authorName: '독자',
  replyContent: '내용',
};

async function sendAndParse(values: Partial<typeof base> = {}) {
  await sendReplyNotification({ ...base, ...values });
  const { subject, html } = send.mock.lastCall![0];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return { subject, html, doc };
}

/** <br>을 줄바꿈으로 되돌려 메일에서 보이는 글자를 읽는다 */
function readText(element: Element) {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  return copy.textContent;
}

const markup =
  '<a href="https://example.com">링크</a><img src="x.png"> "큰" \'작은\' & &amp;';

beforeEach(() => send.mockClear());

describe.each(['ko', 'en'] as const)('%s 메일에 넣는 값', (locale) => {
  it('이름과 내용을 글자로 표시한다', async () => {
    const { doc } = await sendAndParse({
      locale,
      authorName: markup,
      replyContent: markup,
    });

    expect(doc.querySelectorAll('a')).toHaveLength(1);
    expect(doc.querySelector('img')).toBeNull();
    expect(doc.querySelector('strong')?.textContent).toBe(markup);
    expect(doc.querySelector('blockquote')?.textContent).toBe(markup);
  });

  it('작은따옴표는 메일 앱이 모두 아는 숫자 표기로 쓴다', async () => {
    const { html, doc } = await sendAndParse({ locale, replyContent: "it's" });

    expect(html).not.toContain('&apos;');
    expect(doc.querySelector('blockquote')?.textContent).toBe("it's");
  });

  it('여러 줄인 내용은 줄을 나눠 표시한다', async () => {
    const { doc } = await sendAndParse({
      locale,
      replyContent: '첫 줄 🎉\r\n둘째 줄 & <끝>\n\n넷째 줄',
    });

    expect(doc.querySelectorAll('blockquote br')).toHaveLength(3);
    expect(readText(doc.querySelector('blockquote')!)).toBe(
      '첫 줄 🎉\n둘째 줄 & <끝>\n\n넷째 줄'
    );
  });

  it('글 주소는 속성 밖으로 나가지 않는다', async () => {
    const { doc } = await sendAndParse({ locale, postSlug: 'a"><img src="x' });

    expect(doc.querySelector('img')).toBeNull();
    expect(doc.querySelectorAll('a')).toHaveLength(1);
  });
});

describe('메일의 문구', () => {
  const readMail = (path: string, replied: string, link: string) => `
      <div style="max-width: 600px; margin: 0 auto; font-size: 16px; line-height: 1.6; color: #333;">
        <p><strong>독자</strong>${replied}</p>
        <blockquote style="border-left: 4px solid #ccc; margin: 0; padding: 0 16px; color: #555;">첫 줄<br>둘째 줄</blockquote>
        <p><a href="${siteUrl}${path}" style="color: #0070f3;">${link}</a></p>
      </div>
    `;

  it('한국어 메일', async () => {
    const mail = await sendAndParse({ replyContent: '첫 줄\n둘째 줄' });

    expect(mail.subject).toBe('[블로그] "제목" 글에 답글이 달렸습니다');
    expect(mail.html).toBe(
      readMail('/posts/post', '님이 답글을 남겼습니다:', '글 보러가기')
    );
  });

  it('영어 메일은 문구와 주소만 다르고 답글 내용은 그대로다', async () => {
    const mail = await sendAndParse({
      locale: 'en',
      postTitle: 'Title',
      replyContent: '첫 줄\n둘째 줄',
    });

    expect(mail.subject).toBe('[YJlogs] New reply on "Title"');
    expect(mail.html).toBe(
      readMail('/en/posts/post', ' replied to your comment:', 'View post')
    );
  });

  it('제목은 글자를 바꾸지 않고, 줄바꿈이 여러 번 있어도 한 줄로 만든다', async () => {
    const { subject } = await sendAndParse({
      postTitle: 'A & <B> "C"\r\n둘째 줄\n\n셋째 줄\r넷째 줄',
    });

    expect(subject).toBe(
      '[블로그] "A & <B> "C" 둘째 줄 셋째 줄 넷째 줄" 글에 답글이 달렸습니다'
    );
  });
});
