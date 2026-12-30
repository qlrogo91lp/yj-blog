'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { editPostStatus } from '../_services/edit-post-status';
import { PublishConfirmDialog } from '../new/_components/publish-confirm-dialog';

type Props = {
  postId: number;
  status: 'draft' | 'published';
};

export function PostStatusToggleAction({ postId, status }: Props) {
  const [isPending, startTransition] = useTransition();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const isPublished = status === 'published';

  const changeStatus = (next: 'draft' | 'published') => {
    startTransition(async () => {
      const result = await editPostStatus(postId, next).catch(() => ({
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
      <Switch
        checked={isPublished}
        disabled={isPending}
        onCheckedChange={handleChange}
        aria-label={`${isPublished ? '비공개로 전환' : '발행'}`}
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
      />
    </div>
  );
}
