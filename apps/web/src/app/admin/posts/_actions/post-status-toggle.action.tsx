'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import type { PostLocale } from '@/lib/post-locale';
import { editPostStatus } from '../_services/edit-post-status';
import { editTranslationStatus } from '../_services/edit-translation-status';
import { PublishConfirmDialog } from '../new/_components/publish-confirm-dialog';

type Props = {
  locale: PostLocale;
  postId: number;
  status: 'draft' | 'published';
};

export function PostStatusToggleAction({ locale, postId, status }: Props) {
  const [isPending, startTransition] = useTransition();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const isPublished = status === 'published';
  const label = locale === 'en' ? '영어' : '한국어';
  const editStatus = locale === 'en' ? editTranslationStatus : editPostStatus;

  const changeStatus = (next: 'draft' | 'published') => {
    startTransition(async () => {
      const result = await editStatus(postId, next).catch(() => ({
        success: false as const,
        error:
          '응답을 받지 못했습니다. 바뀌었을 수 있으니 새로 고침해 확인해 주세요',
      }));

      if (!result.success) {
        toast.error(result.error);
      }
      setIsConfirmOpen(false);
    });
  };

  const handleChange = (checked: boolean) => {
    if (checked) setIsConfirmOpen(true);
    else changeStatus('draft');
  };

  return (
    <div className="flex w-14 flex-col items-center gap-1">
      <span className="text-xs font-medium">{label}</span>
      <Switch
        checked={isPublished}
        disabled={isPending}
        onCheckedChange={handleChange}
        aria-label={`${label}판 ${isPublished ? '비공개로 전환' : '발행'}`}
        className="data-[state=checked]:bg-status-published"
      />
      <span className="text-muted-foreground text-xs">
        {isPublished ? '발행 중' : '비공개'}
      </span>
      <PublishConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        onConfirm={() => changeStatus('published')}
        isPublishing={isPending}
        isSaving={isPending}
        locale={locale}
      />
    </div>
  );
}
