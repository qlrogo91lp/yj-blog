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

describe('sendReplyNotification', () => {
  it('이름과 내용을 글자로 표시한다', async () => {
    const { doc } = await sendAndParse({
      authorName: markup,
      replyContent: markup,
    });

    expect(doc.querySelectorAll('a')).toHaveLength(1);
    expect(doc.querySelector('img')).toBeNull();
    expect(doc.querySelector('strong')?.textContent).toBe(markup);
    expect(doc.querySelector('blockquote')?.textContent).toBe(markup);
  });

  it('작은따옴표는 메일 앱이 모두 아는 숫자 표기로 쓴다', async () => {
    const { html, doc } = await sendAndParse({ replyContent: "it's" });

    expect(html).not.toContain('&apos;');
    expect(doc.querySelector('blockquote')?.textContent).toBe("it's");
  });

  it('여러 줄인 내용은 줄을 나눠 표시한다', async () => {
    const { doc } = await sendAndParse({
      replyContent: '첫 줄 🎉\r\n둘째 줄 & <끝>\n\n넷째 줄',
    });

    expect(doc.querySelectorAll('blockquote br')).toHaveLength(3);
    expect(readText(doc.querySelector('blockquote')!)).toBe(
      '첫 줄 🎉\n둘째 줄 & <끝>\n\n넷째 줄'
    );
  });

  it('글 주소는 속성 밖으로 나가지 않는다', async () => {
    const { doc } = await sendAndParse({ postSlug: 'a"><img src="x' });

    expect(doc.querySelector('img')).toBeNull();
    expect(doc.querySelectorAll('a')).toHaveLength(1);
  });

  it('영어판이면 주소만 바뀌고 나머지 문구는 그대로다', async () => {
    const ko = await sendAndParse();
    const en = await sendAndParse({ locale: 'en' });

    expect(ko.doc.querySelector('a')?.href).toMatch(/[^/]\/posts\/post$/);
    expect(en.doc.querySelector('a')?.href).toMatch(/\/en\/posts\/post$/);
    expect(en.subject).toBe(ko.subject);
    expect(en.doc.body.textContent).toBe(ko.doc.body.textContent);
  });

  it('제목은 글자를 바꾸지 않고 한 줄로 만든다', async () => {
    const { subject } = await sendAndParse({
      postTitle: 'A & <B> "C"\r\n둘째 줄',
    });

    expect(subject).toBe(
      '[블로그] "A & <B> "C" 둘째 줄" 글에 답글이 달렸습니다'
    );
  });
});
