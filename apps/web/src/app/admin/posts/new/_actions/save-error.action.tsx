'use client';

import { EditorButton } from '../_components/editor-button';
import { useNewPostStore } from '../_store';

/** 저장하지 못한 까닭. 자동 저장은 누른 사람이 없어 알림 대신 저장될 때까지 남겨 둔다 */
export function SaveErrorAction() {
  const saveError = useNewPostStore((s) => s.saveError);
  const hasConflict = useNewPostStore((s) => !!s.english?.conflict);
  const openConflict = useNewPostStore((s) => s.openConflict);
  if (!saveError) return null;

  return (
    <div className="text-destructive flex flex-wrap items-center gap-2 pt-3 text-xs">
      <p role="status">{saveError}</p>
      {hasConflict && (
        <EditorButton
          variant="outline"
          className="text-foreground"
          onClick={openConflict}
        >
          어느 글을 남길지 고르기
        </EditorButton>
      )}
    </div>
  );
}
