import type { PostLocale } from '@/lib/post-locale';
import type { CommentWithReplies } from '@/types';
import { CommentItemAction } from '../_actions/comment-item.action';
import { postCopy } from '../_utils/post-copy';

type Props = {
  comments: CommentWithReplies[];
  postSlug: string;
  locale: PostLocale;
};

export function CommentList({ comments, postSlug, locale }: Props) {
  if (comments.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {postCopy[locale].noComments}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {comments.map((comment) => (
        <CommentItemAction
          key={comment.id}
          comment={comment}
          postSlug={postSlug}
          locale={locale}
        />
      ))}
    </div>
  );
}
