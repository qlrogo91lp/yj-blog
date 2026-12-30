import { Resend } from 'resend';
import { escapeXml } from './escape-xml';
import { type PostLocale, getPostPath } from './post-locale';

const resend = new Resend(process.env.RESEND_API_KEY);

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://yjlogs.com';
const fromEmail = `noreply@${new URL(siteUrl).hostname}`;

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
  /** 제목과 주소가 가리키는 언어판. 나머지 문구는 언어와 상관없이 한국어다 */
  locale: PostLocale;
  authorName: string;
  replyContent: string;
}) {
  // 제목은 HTML이 아니라서 바꾸지 않고, HTML에 넣는 값만 글자로 바꾼다
  const subjectTitle = postTitle.replace(/[\r\n]+/g, ' ');
  const nameHtml = escapeXml(authorName);
  const contentHtml = escapeXml(replyContent).replace(/\r\n|\r|\n/g, '<br>');
  const postUrl = escapeXml(`${siteUrl}${getPostPath(postSlug, locale)}`);

  await resend.emails.send({
    from: fromEmail,
    to,
    subject: `[블로그] "${subjectTitle}" 글에 답글이 달렸습니다`,
    html: `
      <div style="max-width: 600px; margin: 0 auto; font-size: 16px; line-height: 1.6; color: #333;">
        <p><strong>${nameHtml}</strong>님이 답글을 남겼습니다:</p>
        <blockquote style="border-left: 4px solid #ccc; margin: 0; padding: 0 16px; color: #555;">${contentHtml}</blockquote>
        <p><a href="${postUrl}" style="color: #0070f3;">글 보러가기</a></p>
      </div>
    `,
  });
}
