'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { PostLocale } from '@/lib/post-locale';
import {
  type CommentPasswordValues,
  createCommentPasswordSchema,
} from '@/types';
import { removeComment } from '../_services/remove-comment';
import { postCopy } from '../_utils/post-copy';

type Props = {
  commentId: number;
  postSlug: string;
  locale: PostLocale;
};

export function DeleteCommentDialogAction({
  commentId,
  postSlug,
  locale,
}: Props) {
  const copy = postCopy[locale];
  const [isOpen, setIsOpen] = useState(false);

  const form = useForm<CommentPasswordValues>({
    resolver: zodResolver(createCommentPasswordSchema(locale)),
    defaultValues: { password: '' },
  });

  const onDelete = async (data: CommentPasswordValues) => {
    const result = await removeComment(commentId, postSlug, data, locale);
    if (result.success) {
      setIsOpen(false);
      form.reset();
    } else {
      form.setError('password', { message: result.error });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-xs h-7 px-2 text-destructive"
        >
          {copy.delete}
        </Button>
      </DialogTrigger>
      {/* 대화 상자는 글 영역 밖(body)에 그려지므로 언어를 따로 알린다 */}
      <DialogContent lang={locale}>
        <DialogHeader>
          <DialogTitle>{copy.deleteComment}</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onDelete)} className="grid gap-4">
          <Input
            type="password"
            placeholder={copy.deletePasswordPlaceholder}
            {...form.register('password')}
          />
          {form.formState.errors.password && (
            <p className="text-sm text-destructive">
              {form.formState.errors.password.message}
            </p>
          )}
          <Button
            type="submit"
            variant="destructive"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? copy.deleting : copy.delete}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
