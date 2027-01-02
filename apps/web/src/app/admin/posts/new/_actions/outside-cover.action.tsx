'use client';

import { useState } from 'react';
import Image from 'next/image';
import { CoverConfirmDialog } from '../_components/cover-confirm-dialog';
import { EditorButton } from '../_components/editor-button';
import { useEditorDoc } from '../_hooks/useEditorDoc';
import { useEditorContext } from '../_providers/editor.provider';
import { selectLocale, useNewPostStore } from '../_store';
import { hasImage } from '../_utils/has-image';

/**
 * 본문에 없는 대표 사진을 본문 위에 한 줄로 보여 준다. 예전에 따로 올린 썸네일이거나, 대표 사진을 본문에서
 * 지운 경우다. 지워도 대표를 풀지 않아, 잘라내 옮기는 사이에 대표가 사라지지 않는다.
 */
export function OutsideCoverAction() {
  const { editor } = useEditorContext();
  const thumbnailUrl = useNewPostStore((s) => s.thumbnailUrl);
  const setThumbnailUrl = useNewPostStore((s) => s.setThumbnailUrl);
  const isEnglish = useNewPostStore((s) => selectLocale(s) === 'en');
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const doc = useEditorDoc(editor);

  if (isEnglish || !editor || !doc || !thumbnailUrl) return null;
  if (hasImage(doc, thumbnailUrl)) return null;

  const handleInsert = () => {
    editor
      .chain()
      .focus()
      .insertContentAt(0, { type: 'image', attrs: { src: thumbnailUrl } })
      .run();
  };

  return (
    <div className="bg-muted mt-4 flex flex-wrap items-center gap-x-3 rounded-md p-1 text-[15px]">
      <Image
        src={thumbnailUrl}
        alt="대표 사진"
        width={56}
        height={32}
        className="h-8 w-14 shrink-0 rounded-sm object-cover"
      />
      <span>본문에 없는 대표 사진</span>
      <span className="ml-auto flex">
        <EditorButton
          variant="ghost"
          className="hover:bg-foreground/10 px-3"
          onClick={handleInsert}
        >
          본문에 넣기
        </EditorButton>
        <EditorButton
          variant="ghost"
          className="hover:bg-foreground/10 px-3"
          onClick={() => setIsConfirmOpen(true)}
        >
          빼기
        </EditorButton>
      </span>
      <CoverConfirmDialog
        kind="remove"
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        onConfirm={() => setThumbnailUrl(null)}
      />
    </div>
  );
}
