'use client';

import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { EditorButton } from '../_components/editor-button';
import { useNewPostStore } from '../_store';
import { getStatusChangeMessage } from '../_utils/get-status-change-message';
import { reportSaveFailure } from '../_utils/report-save-failure';

export function DraftAction() {
  const status = useNewPostStore((s) => s.status);
  const saveStatus = useNewPostStore((s) => s.saveStatus);
  const submitPost = useNewPostStore((s) => s.submitPost);
  const isPublished = status === 'published';

  // 지금 발행 상태를 유지한 채 저장한다 — 저장이 발행이나 발행 취소로 동작하지 않도록.
  const handleClick = async () => {
    const result = await submitPost('save', { isManual: true });
    if (!result.success) {
      reportSaveFailure(result);
      return;
    }
    const message = getStatusChangeMessage(result.changedStatus);
    if (message) toast.warning(message);
  };

  return (
    <EditorButton
      variant="outline"
      onClick={handleClick}
      disabled={saveStatus === 'saving'}
    >
      <Save />
      {isPublished ? '저장' : '임시저장'}
    </EditorButton>
  );
}
