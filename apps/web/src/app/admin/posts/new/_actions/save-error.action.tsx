'use client';

import { useNewPostStore } from '../_store';

/** 저장하지 못한 까닭. 자동 저장은 누른 사람이 없어 알림 대신 저장될 때까지 남겨 둔다 */
export function SaveErrorAction() {
  const saveError = useNewPostStore((s) => s.saveError);
  if (!saveError) return null;

  return (
    <p role="status" className="text-destructive pt-3 text-xs">
      {saveError}
    </p>
  );
}
