'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PublishConfirmDialog } from '../_components/publish-confirm-dialog';
import { useNewPostStore } from '../_store';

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
    if (result.success) {
      router.push(`/posts/${result.slug}`);
    } else {
      toast.error(result.error);
    }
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
