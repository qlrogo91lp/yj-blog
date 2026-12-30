'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { getPostPath } from '@/lib/post-locale';
import { EditorButton } from '../_components/editor-button';
import { PublishConfirmDialog } from '../_components/publish-confirm-dialog';
import { selectHasUnsaved, selectLocale, useNewPostStore } from '../_store';
import { getStatusChangeMessage } from '../_utils/get-status-change-message';
import { reportSaveFailure } from '../_utils/report-save-failure';

export function PublishAction() {
  const router = useRouter();
  const title = useNewPostStore((s) => s.title);
  const content = useNewPostStore((s) => s.content);
  const status = useNewPostStore((s) => s.status);
  const locale = useNewPostStore(selectLocale);
  const saveStatus = useNewPostStore((s) => s.saveStatus);
  const submitPost = useNewPostStore((s) => s.submitPost);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const isPublished = status === 'published';
  const isSaving = saveStatus === 'saving';

  // 발행은 확인 창에서 확인했을 때만 한다. 공개된 글의 "완료"는 저장이라, 그 사이 비공개가 됐으면
  // 다시 공개하지 않는다
  const submit = async (intent: 'save' | 'publish') => {
    const result = await submitPost(intent);
    if (!result.success) {
      reportSaveFailure(result);
      return;
    }
    // 기다리는 사이 다른 글을 열었으면 그 화면에서 끌어내지 않는다
    if (!result.isCurrent) return;
    const message = getStatusChangeMessage(result.changedStatus);
    if (message) toast.warning(message);
    if (result.status !== 'published') return;
    if (selectHasUnsaved(useNewPostStore.getState())) {
      toast.warning(
        '저장하는 동안 고친 내용이 남아 있어 글 화면으로 옮기지 않았습니다'
      );
      return;
    }
    router.push(getPostPath(result.slug, locale));
  };

  const handleConfirm = async () => {
    setIsPublishing(true);
    await submit('publish');
    setIsPublishing(false);
    setIsConfirmOpen(false);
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
      />
    </>
  );
}
