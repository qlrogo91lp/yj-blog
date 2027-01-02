'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EditorButton } from '../_components/editor-button';
import { useNewPostStore } from '../_store';
import { reportSaveFailure } from '../_utils/report-save-failure';

/** 영어판만 내리거나 지운다. 아직 저장한 적이 없으면 내리거나 지울 것이 없어 보이지 않는다 */
export function EnglishManageAction() {
  const router = useRouter();
  const title = useNewPostStore((s) => s.title);
  const status = useNewPostStore((s) => s.status);
  const isSaved = useNewPostStore((s) => s.english?.isSaved ?? false);
  const isBusy = useNewPostStore((s) => s.saveStatus === 'saving');
  const revertToDraft = useNewPostStore((s) => s.revertToDraft);
  const removeEnglish = useNewPostStore((s) => s.removeEnglish);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isSaved) return null;

  const handleRevert = async () => {
    const result = await revertToDraft();
    if (result.success) toast.success('영어판을 초안으로 되돌렸습니다');
    else toast.error(result.error);
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    const result = await removeEnglish();
    setIsDeleting(false);
    if (!result.success) {
      // 어느 글을 남길지 고르는 창이 이어서 뜬다. 이 창이 남아 있으면 그 위에 겹친다
      if (result.conflict) setIsDeleteOpen(false);
      reportSaveFailure({ ...result, isConflict: !!result.conflict });
      return;
    }
    toast.success('영어판을 지웠습니다');
    router.push('/admin/posts');
  };

  // 지우는 요청이 나간 뒤에는 되돌릴 수 없으므로 결과가 올 때까지 창을 닫지 않는다
  const handleOpenChange = (open: boolean) => {
    if (!isDeleting) setIsDeleteOpen(open);
  };

  return (
    <section className="border-border mt-4 rounded-md border">
      <h2 className="px-4 py-3 text-sm font-medium">영어판 관리</h2>

      {status === 'published' && (
        <div className="flex items-center gap-4 border-t px-4 py-3">
          <div className="flex-1 text-sm">
            <p>초안으로 되돌리기</p>
            <p className="text-muted-foreground mt-0.5 text-xs">
              영어 주소가 닫힙니다. 쓴 내용은 남고, 한국어판은 그대로입니다.
            </p>
          </div>
          <EditorButton
            variant="outline"
            onClick={handleRevert}
            disabled={isBusy}
          >
            되돌리기
          </EditorButton>
        </div>
      )}

      <div className="flex items-center gap-4 border-t px-4 py-3">
        <div className="flex-1 text-sm">
          <p>영어판 지우기</p>
          <p className="text-muted-foreground mt-0.5 text-xs">
            영어 제목, 본문, 태그가 지워집니다. 한국어판과 댓글은 그대로입니다.
          </p>
        </div>
        <EditorButton
          variant="outline"
          className="text-destructive"
          onClick={() => setIsDeleteOpen(true)}
          disabled={isBusy}
        >
          지우기
        </EditorButton>
      </div>

      <Dialog open={isDeleteOpen} onOpenChange={handleOpenChange}>
        <DialogContent showCloseButton={!isDeleting}>
          <DialogHeader>
            <DialogTitle>영어판 지우기</DialogTitle>
            <DialogDescription className="wrap-anywhere">
              &ldquo;{title || '(제목 없음)'}&rdquo;를 지울까요? 되돌릴 수
              없습니다. 한국어판과 댓글은 그대로 남습니다.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <EditorButton
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isDeleting}
            >
              취소
            </EditorButton>
            <EditorButton
              variant="destructive"
              onClick={handleDelete}
              disabled={isBusy}
            >
              {isDeleting ? '지우는 중...' : '영어판 지우기'}
            </EditorButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
