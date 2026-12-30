'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { PostLocale } from '@/lib/post-locale';
import { type CommentWithReplies } from '@/types';
import { postCopy } from '../_utils/post-copy';
import { CommentFormAction } from './comment-form.action';
import { DeleteCommentDialogAction } from './delete-comment-dialog.action';

type Props = {
  comment: CommentWithReplies;
  postSlug: string;
  locale: PostLocale;
  isReply?: boolean;
};

export function CommentItemAction({
  comment,
  postSlug,
  locale,
  isReply = false,
}: Props) {
  const copy = postCopy[locale];
  const [isReplying, setIsReplying] = useState(false);

  const formattedDate = copy.formatDateTime(new Date(comment.createdAt));

  if (comment.isDeleted) {
    return (
      <div className={isReply ? 'mt-4 ml-4 border-l border-border pl-4' : ''}>
        <p className="text-sm text-muted-foreground italic">
          {copy.deletedComment}
        </p>
        {comment.replies.length > 0 && (
          <div className="space-y-4">
            {comment.replies.map((reply) => (
              <CommentItemAction
                key={reply.id}
                comment={reply}
                postSlug={postSlug}
                locale={locale}
                isReply
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={isReply ? 'mt-4 ml-4 border-l border-border pl-4' : ''}>
      <div className="flex items-center gap-2 mb-1">
        <span className="text-sm font-semibold">{comment.authorName}</span>
        {comment.isAuthor && (
          <Badge variant="secondary" className="text-xs">
            {copy.author}
          </Badge>
        )}
        <span className="text-xs text-muted-foreground">{formattedDate}</span>
      </div>
      <p className="text-sm whitespace-pre-wrap mb-2">{comment.content}</p>
      <div className="flex gap-2">
        {!isReply && (
          <Button
            variant="ghost"
            size="sm"
            className="text-xs h-7 px-2"
            onClick={() => setIsReplying(!isReplying)}
          >
            {isReplying ? copy.cancel : copy.reply}
          </Button>
        )}
        <DeleteCommentDialogAction
          commentId={comment.id}
          postSlug={postSlug}
          locale={locale}
        />
      </div>

      {isReplying && (
        <div className="mt-3 ml-8">
          <CommentFormAction
            postId={comment.postId}
            postSlug={postSlug}
            locale={locale}
            parentId={comment.id}
            onSuccess={() => setIsReplying(false)}
          />
        </div>
      )}

      {comment.replies.length > 0 && (
        <div className="space-y-4">
          {comment.replies.map((reply) => (
            <CommentItemAction
              key={reply.id}
              comment={reply}
              postSlug={postSlug}
              locale={locale}
              isReply
            />
          ))}
        </div>
      )}
    </div>
  );
}
