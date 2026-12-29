'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PublishConfirmDialog } from '../_components/publish-confirm-dialog';
import { selectHasUnsaved, useNewPostStore } from '../_store';

export function PublishAction() {
  const router = useRouter();
  const title = useNewPostStore((s) => s.title);
  const content = useNewPostStore((s) => s.content);
  const status = useNewPostStore((s) => s.status);
  const saveStatus = useNewPostStore((s) => s.saveStatus);
  const submitPost = useNewPostStore((s) => s.submitPost);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const isPublished = status === 'published';
  const isSaving = saveStatus === 'saving';

  const publish = async () => {
    const result = await submitPost('published');
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    // 기다리는 사이 다른 글을 열었으면 그 화면에서 끌어내지 않는다
    if (!result.isCurrent) return;
    if (selectHasUnsaved(useNewPostStore.getState())) {
      toast.warning(
        '저장하는 동안 고친 내용이 남아 있어 글 화면으로 옮기지 않았습니다'
      );
      return;
    }
    router.push(`/posts/${result.slug}`);
  };

  const handleConfirm = async () => {
    setIsPublishing(true);
    await publish();
    setIsPublishing(false);
    setIsConfirmOpen(false);
  };

  return (
    <>
      <Button
        size="sm"
        onClick={isPublished ? publish : () => setIsConfirmOpen(true)}
        disabled={isSaving || !title || !content}
      >
        {isPublished ? '완료' : '발행'}
      </Button>
      <PublishConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        onConfirm={handleConfirm}
        isPublishing={isPublishing}
        isSaving={isSaving}
      />
    </>
  );
}
