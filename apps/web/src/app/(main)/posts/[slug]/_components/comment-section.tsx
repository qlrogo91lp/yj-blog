import { ArticleContainer } from '@/components/layout/article-container';
import type { PostLocale } from '@/lib/post-locale';
import type { CommentWithReplies } from '@/types';
import { CommentFormAction } from '../_actions/comment-form.action';
import { postCopy } from '../_utils/post-copy';
import { CommentList } from './comment-list';

type Props = {
  comments: CommentWithReplies[];
  postId: number;
  postSlug: string;
  locale: PostLocale;
};

export function CommentSection({ comments, postId, postSlug, locale }: Props) {
  const copy = postCopy[locale];

  return (
    <section>
      <ArticleContainer className="py-8">
        <div className="border-t pt-8">
          <h2 className="mb-6 text-xl font-bold">
            {copy.commentCount(comments.length)}
          </h2>

          <div className="mb-8 rounded-2xl border bg-card p-5">
            <h3 className="mb-4 text-base font-semibold">
              {copy.writeComment}
            </h3>
            <CommentFormAction
              postId={postId}
              postSlug={postSlug}
              locale={locale}
            />
          </div>

          <CommentList
            comments={comments}
            postSlug={postSlug}
            locale={locale}
          />
        </div>
      </ArticleContainer>
    </section>
  );
}
