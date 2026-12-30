'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { PostLocale } from '@/lib/post-locale';
import {
  type CommentFormValues,
  createCommentFormSchema,
} from '@/types/comment';
import { addComment } from '../_services/add-comment';
import { postCopy } from '../_utils/post-copy';

type Props = {
  postId: number;
  postSlug: string;
  locale: PostLocale;
  parentId?: number;
  onSuccess?: () => void;
};

export function CommentFormAction({
  postId,
  postSlug,
  locale,
  parentId,
  onSuccess,
}: Props) {
  const copy = postCopy[locale];
  const form = useForm<CommentFormValues>({
    resolver: zodResolver(createCommentFormSchema(locale)),
    defaultValues: {
      authorName: '',
      email: '',
      password: '',
      content: '',
      parentId,
    },
  });

  const onSubmit = async (data: CommentFormValues) => {
    const result = await addComment(postId, postSlug, data, locale);
    if (result.success) {
      form.reset();
      onSuccess?.();
    } else {
      form.setError('root', { message: result.error });
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor={`authorName-${parentId ?? 'root'}`}>
            {copy.name}
          </Label>
          <Input
            id={`authorName-${parentId ?? 'root'}`}
            placeholder={copy.namePlaceholder}
            {...form.register('authorName')}
          />
          {form.formState.errors.authorName && (
            <p className="text-sm text-destructive">
              {form.formState.errors.authorName.message}
            </p>
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`password-${parentId ?? 'root'}`}>
            {copy.password}
          </Label>
          <Input
            id={`password-${parentId ?? 'root'}`}
            type="password"
            placeholder={copy.passwordPlaceholder}
            {...form.register('password')}
          />
          {form.formState.errors.password && (
            <p className="text-sm text-destructive">
              {form.formState.errors.password.message}
            </p>
          )}
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`email-${parentId ?? 'root'}`}>{copy.email}</Label>
        <Input
          id={`email-${parentId ?? 'root'}`}
          type="email"
          placeholder={copy.emailPlaceholder}
          {...form.register('email')}
        />
        {form.formState.errors.email && (
          <p className="text-sm text-destructive">
            {form.formState.errors.email.message}
          </p>
        )}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`content-${parentId ?? 'root'}`}>{copy.comment}</Label>
        <Textarea
          id={`content-${parentId ?? 'root'}`}
          placeholder={copy.commentPlaceholder}
          rows={4}
          {...form.register('content')}
        />
        {form.formState.errors.content && (
          <p className="text-sm text-destructive">
            {form.formState.errors.content.message}
          </p>
        )}
      </div>
      {form.formState.errors.root && (
        <p className="text-sm text-destructive">
          {form.formState.errors.root.message}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? copy.submitting : copy.submit}
        </Button>
      </div>
    </form>
  );
}
