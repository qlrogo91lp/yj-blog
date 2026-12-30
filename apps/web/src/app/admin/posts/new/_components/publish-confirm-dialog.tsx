import { LoaderCircle } from 'lucide-react';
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
  /** 발행 전에 올리는 사진이 있으면 몇 장째인지("2/4"). 한 장이면 빈 글자 */
  photoProgress?: string | null;
  /** 올리지 못해 빠지는 사진 수 */
  failedPhotoCount?: number;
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
  photoProgress = null,
  failedPhotoCount = 0,
}: Props) {
  // 발행 요청이 나간 뒤에는 되돌릴 수 없으므로 결과가 올 때까지 창을 닫지 않는다
  const handleOpenChange = (next: boolean) => {
    if (!isPublishing) onOpenChange(next);
  };

  const isWaitingPhotos = isPublishing && photoProgress !== null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={!isPublishing}>
        <DialogHeader>
          <DialogTitle>{copy[locale].title}</DialogTitle>
          <DialogDescription>
            {isWaitingPhotos ? (
              <>
                사진을 모두 올린 뒤 발행합니다.
                {photoProgress && ` (${photoProgress})`}
              </>
            ) : (
              copy[locale].description
            )}
            {!isPublishing && failedPhotoCount > 0 && (
              <>
                {' '}
                <br />
                올리지 못한 사진 {failedPhotoCount}장은 빠집니다.
              </>
            )}
          </DialogDescription>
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
            {isPublishing ? (
              <>
                <LoaderCircle className="animate-spin motion-reduce:animate-none" />
                발행 중
              </>
            ) : (
              '발행'
            )}
          </EditorButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
