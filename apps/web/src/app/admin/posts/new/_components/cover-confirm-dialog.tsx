import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EditorButton } from './editor-button';

const copy = {
  replace: {
    title: '대표 사진을 바꿀까요?',
    description: '지금 대표 사진은 본문에 없어서, 바꾸면 이 글에서 빠집니다.',
    confirm: '바꾸기',
  },
  remove: {
    title: '대표 사진을 뺄까요?',
    description: '빼면 이 글에서 빠집니다.',
    confirm: '빼기',
  },
};

type Props = {
  kind: keyof typeof copy;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

/** 본문에 없는 대표 사진은 바꾸거나 빼면 글에서 사라지므로 먼저 묻는다 */
export function CoverConfirmDialog({
  kind,
  open,
  onOpenChange,
  onConfirm,
}: Props) {
  const { title, description, confirm } = copy[kind];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <EditorButton variant="outline" onClick={() => onOpenChange(false)}>
            취소
          </EditorButton>
          <EditorButton
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            {confirm}
          </EditorButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
