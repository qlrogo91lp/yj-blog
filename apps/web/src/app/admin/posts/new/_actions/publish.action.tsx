'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { getPostPath } from '@/lib/post-locale';
import { EditorButton } from '../_components/editor-button';
import { PublishConfirmDialog } from '../_components/publish-confirm-dialog';
import { selectIsDirty, selectLocale, useNewPostStore } from '../_store';
import { getStatusChangeMessage } from '../_utils/get-status-change-message';
import {
  selectFailedPhotoCount,
  selectPhotoProgress,
} from '../_utils/photo-state';
import { reportSaveFailure } from '../_utils/report-save-failure';

export function PublishAction() {
  const router = useRouter();
  const title = useNewPostStore((s) => s.title);
  const content = useNewPostStore((s) => s.content);
  const status = useNewPostStore((s) => s.status);
  const locale = useNewPostStore(selectLocale);
  const saveStatus = useNewPostStore((s) => s.saveStatus);
  const submitPost = useNewPostStore((s) => s.submitPost);
  const photoProgress = useNewPostStore(selectPhotoProgress);
  const failedPhotoCount = useNewPostStore(selectFailedPhotoCount);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const isPublished = status === 'published';
  const isSaving = saveStatus === 'saving';

  // 발행은 확인 창에서 확인했을 때만 한다. 공개된 글의 "완료"는 저장이라, 그 사이 비공개가 됐으면
  // 다시 공개하지 않는다
  const submit = async (intent: 'save' | 'publish') => {
    const result = await submitPost(intent, { isManual: true });
    if (!result.success) {
      reportSaveFailure(result);
      return result;
    }
    // 기다리는 사이 다른 글을 열었으면 그 화면에서 끌어내지 않는다
    if (!result.isCurrent) return result;
    const message = getStatusChangeMessage(result.changedStatus);
    if (message) toast.warning(message);
    if (result.status !== 'published') return result;
    const state = useNewPostStore.getState();
    if (selectIsDirty(state) || state.pendingEditCount > 0) {
      toast.warning(
        '저장하는 동안 고친 내용이 남아 있어 글 화면으로 옮기지 않았습니다'
      );
      return result;
    }
    // 발행은 확인 창에서 빠진다고 알렸지만, 공개된 글의 "완료"는 묻지 않으므로 다시 올릴 수 있게 남는다
    const failedCount = selectFailedPhotoCount(state);
    if (intent === 'save' && failedCount > 0) {
      toast.warning(
        `올리지 못한 사진 ${failedCount}장을 빼고 저장했습니다. 다시 올리거나 지운 뒤 완료를 눌러 주세요`
      );
      return result;
    }
    router.push(getPostPath(result.slug, locale));
    return result;
  };

  const handleConfirm = async () => {
    setIsPublishing(true);
    const result = await submit('publish');
    setIsPublishing(false);
    // 그 사이 올리지 못한 사진이 생겼으면 창에 남아, 빼고 발행할지 다시 묻는다
    if (result.success || !result.isPhotoMissing) setIsConfirmOpen(false);
  };

  return (
    <>
      <EditorButton
        onClick={
          isPublished ? () => submit('save') : () => setIsConfirmOpen(true)
        }
        disabled={isSaving || !title || !content}
      >
        {isPublished ? '완료' : '발행'}
      </EditorButton>
      <PublishConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        onConfirm={handleConfirm}
        isPublishing={isPublishing}
        isSaving={isSaving}
        locale={locale}
        photoProgress={photoProgress}
        failedPhotoCount={failedPhotoCount}
      />
    </>
  );
}
