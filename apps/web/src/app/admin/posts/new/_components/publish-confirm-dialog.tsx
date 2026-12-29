import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isPublishing: boolean;
  isSaving: boolean;
};

export function PublishConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  isPublishing,
  isSaving,
}: Props) {
  // 발행 요청이 나간 뒤에는 되돌릴 수 없으므로 결과가 올 때까지 창을 닫지 않는다
  const handleOpenChange = (next: boolean) => {
    if (!isPublishing) onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={!isPublishing}>
        <DialogHeader>
          <DialogTitle>지금 발행할까요?</DialogTitle>
          <DialogDescription>
            발행하면 블로그에 바로 공개됩니다.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isPublishing}
          >
            취소
          </Button>
          <Button onClick={onConfirm} disabled={isSaving}>
            발행
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
