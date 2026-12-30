import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { PostLocale } from '@/lib/post-locale';
import { EditorButton } from './editor-button';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isPublishing: boolean;
  isSaving: boolean;
  locale?: PostLocale;
};

const copy = {
  ko: {
    title: '지금 발행할까요?',
    description: '발행하면 블로그에 바로 공개됩니다.',
  },
  en: {
    title: '영어판을 발행할까요?',
    description:
      '발행하면 영어 글이 블로그에 바로 공개됩니다. 한국어판은 그대로입니다.',
  },
} satisfies Record<PostLocale, object>;

export function PublishConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  isPublishing,
  isSaving,
  locale = 'ko',
}: Props) {
  // 발행 요청이 나간 뒤에는 되돌릴 수 없으므로 결과가 올 때까지 창을 닫지 않는다
  const handleOpenChange = (next: boolean) => {
    if (!isPublishing) onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={!isPublishing}>
        <DialogHeader>
          <DialogTitle>{copy[locale].title}</DialogTitle>
          <DialogDescription>{copy[locale].description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <EditorButton
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isPublishing}
          >
            취소
          </EditorButton>
          <EditorButton onClick={onConfirm} disabled={isSaving}>
            발행
          </EditorButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
