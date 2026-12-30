'use client';

import { useState } from 'react';
import { Eye } from 'lucide-react';
import { EditorButton } from '../_components/editor-button';
import { PreviewDialogAction } from './_preview/preview.action';

export function PreviewButtonAction() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <EditorButton
        variant="outline"
        aria-label="미리보기"
        className="w-10 has-[>svg]:px-0 sm:w-auto sm:has-[>svg]:px-4"
        onClick={() => setIsOpen(true)}
      >
        <Eye />
        <span className="hidden sm:inline">미리보기</span>
      </EditorButton>
      <PreviewDialogAction open={isOpen} onOpenChange={setIsOpen} />
    </>
  );
}
