import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EditorButton } from './editor-button';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  /** 창이 닫힌 뒤 초점을 옮길 때 부른다 */
  onCloseAutoFocus: (event: Event) => void;
};

export function LeaveConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  onCloseAutoFocus,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>저장하지 않고 나갈까요?</DialogTitle>
          <DialogDescription>
            저장하지 않은 내용은 사라집니다.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <EditorButton variant="outline" onClick={() => onOpenChange(false)}>
            취소
          </EditorButton>
          <EditorButton onClick={onConfirm}>나가기</EditorButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
