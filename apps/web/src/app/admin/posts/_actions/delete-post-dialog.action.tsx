'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { removePost } from '../_services/remove-post';

type Props = {
  postId: number;
  postTitle: string;
  hasEnglish: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function DeletePostDialogAction({
  postId,
  postTitle,
  hasEnglish,
  open,
  onOpenChange,
}: Props) {
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    startTransition(async () => {
      const result = await removePost(postId).catch(() => ({
        success: false as const,
        error:
          '응답을 받지 못했습니다. 지워졌을 수 있으니 새로 고침해 확인해 주세요',
      }));
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      if (result.warning) toast.warning(result.warning, { duration: 10_000 });
      onOpenChange(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>글 삭제</DialogTitle>
          <DialogDescription>
            {hasEnglish ? (
              <>
                &ldquo;{postTitle || '(제목 없음)'}&rdquo;의 한국어판과 영어판을
                모두 삭제할까요? 되돌릴 수 없으며, 이 글에서만 쓴 사진과 댓글도
                함께 삭제됩니다.
              </>
            ) : (
              <>
                &ldquo;{postTitle}&rdquo;을(를) 삭제하시겠습니까? 이 작업은
                되돌릴 수 없으며, 관련 댓글도 함께 삭제됩니다.
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            취소
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={isPending}
          >
            {isPending ? '삭제 중...' : hasEnglish ? '모두 삭제' : '삭제'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
