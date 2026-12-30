import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PostContentAction } from '@/app/(main)/posts/[slug]/_actions/post-content.action';
import { PostTocAction } from '@/app/(main)/posts/[slug]/_actions/post-toc.action';
import { ArticleJsonLd } from '@/app/(main)/posts/[slug]/_components/article-json-ld';
import { CommentSection } from '@/app/(main)/posts/[slug]/_components/comment-section';
import { PostHeader } from '@/app/(main)/posts/[slug]/_components/post-header';
import { buildPostMetadata } from '@/app/(main)/posts/[slug]/_utils/build-post-metadata';
import { ArticleContainer } from '@/components/layout/article-container';
import { selectCommentsByPostId } from '@/db/queries/comments';
import {
  selectEnglishPostBySlug,
  selectPublishedEnglishPosts,
} from '@/db/queries/post-translations';
import { getBlogSettings } from '@/db/queries/settings';
import { SITE_NAME } from '@/lib/constants';
import { htmlToHtmlWithToc, markdownToHtmlWithToc } from '@/lib/markdown';

type Props = {
  params: Promise<{ slug: string }>;
};

/** 발행된 영어판을 빌드 타임에 프리렌더한다. */
export async function generateStaticParams() {
  const items = await selectPublishedEnglishPosts();

  return items.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [post, settings] = await Promise.all([
    selectEnglishPostBySlug(slug),
    getBlogSettings().catch(() => null),
  ]);
  if (!post) return {};

  return buildPostMetadata({
    post,
    locale: 'en',
    hasOtherLocale: post.isKoreanPublished,
    siteName: settings?.blogName ?? SITE_NAME,
  });
}

/**
 * 영어 글. 시리즈와 이전/다음 글은 한국어 글로만 이어지므로 보여 주지 않는다.
 * `<html lang>`은 한국어 그대로라 글 영역에 언어를 따로 알린다.
 */
export default async function EnglishPostPage({ params }: Props) {
  const { slug } = await params;
  const [post, settings] = await Promise.all([
    selectEnglishPostBySlug(slug),
    getBlogSettings().catch(() => null),
  ]);

  if (!post) notFound();

  const [{ html: contentHtml, toc }, comments] = await Promise.all([
    post.contentFormat === 'html'
      ? htmlToHtmlWithToc(post.content)
      : markdownToHtmlWithToc(post.content),
    selectCommentsByPostId(post.id),
  ]);

  return (
    <div lang="en">
      <ArticleJsonLd
        post={post}
        blogName={settings?.blogName ?? SITE_NAME}
        baseUrl={process.env.NEXT_PUBLIC_SITE_URL ?? 'https://yjlogs.com'}
        locale="en"
      />
      <ArticleContainer className="relative py-8">
        <article>
          <PostHeader
            post={post}
            locale="en"
            hasOtherLocale={post.isKoreanPublished}
          />
          <PostContentAction html={contentHtml} locale="en" />
        </article>

        {toc.length > 0 && (
          <div className="absolute left-[calc(100%+((var(--content-width)-var(--article-width))/2)+2rem)] top-0 hidden h-full w-55 min-[1500px]:block">
            <PostTocAction toc={toc} locale="en" />
          </div>
        )}
      </ArticleContainer>

      <CommentSection
        comments={comments}
        postId={post.id}
        postSlug={post.slug}
        locale="en"
      />
    </div>
  );
}
