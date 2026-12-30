import { Resend } from 'resend';
import { SITE_NAME } from './constants';
import { escapeXml } from './escape-xml';
import { type PostLocale, getPostPath } from './post-locale';

const resend = new Resend(process.env.RESEND_API_KEY);

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://yjlogs.com';
const fromEmail = `noreply@${new URL(siteUrl).hostname}`;

const mailCopy = {
  ko: {
    subject: (title: string) => `[블로그] "${title}" 글에 답글이 달렸습니다`,
    /** 굵게 쓴 이름 바로 뒤에 붙는다 */
    replied: '님이 답글을 남겼습니다:',
    viewPost: '글 보러가기',
  },
  en: {
    subject: (title: string) => `[${SITE_NAME}] New reply on "${title}"`,
    replied: ' replied to your comment:',
    viewPost: 'View post',
  },
} satisfies Record<PostLocale, object>;

export async function sendReplyNotification({
  to,
  postTitle,
  postSlug,
  locale,
  authorName,
  replyContent,
}: {
  to: string;
  postTitle: string;
  postSlug: string;
  /** 제목과 주소가 가리키는 언어판. 메일의 문구도 이 언어로 쓴다 */
  locale: PostLocale;
  authorName: string;
  replyContent: string;
}) {
  const copy = mailCopy[locale];
  // 제목은 HTML이 아니라서 바꾸지 않고, HTML에 넣는 값만 글자로 바꾼다
  const subjectTitle = postTitle.replace(/[\r\n]+/g, ' ');
  const nameHtml = escapeXml(authorName);
  const contentHtml = escapeXml(replyContent).replace(/\r\n|\r|\n/g, '<br>');
  const postUrl = escapeXml(`${siteUrl}${getPostPath(postSlug, locale)}`);

  await resend.emails.send({
    from: fromEmail,
    to,
    subject: copy.subject(subjectTitle),
    html: `
      <div style="max-width: 600px; margin: 0 auto; font-size: 16px; line-height: 1.6; color: #333;">
        <p><strong>${nameHtml}</strong>${copy.replied}</p>
        <blockquote style="border-left: 4px solid #ccc; margin: 0; padding: 0 16px; color: #555;">${contentHtml}</blockquote>
        <p><a href="${postUrl}" style="color: #0070f3;">${copy.viewPost}</a></p>
      </div>
    `,
  });
}
