'use client';

import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { useEditorContext } from '../_providers/editor.provider';
import { selectLocale, useNewPostStore } from '../_store';
import {
  selectFailedPhotoCount,
  selectFailedPhotoIds,
  selectPhotoProgress,
} from '../_utils/photo-state';
import { scrollToPhoto } from '../_utils/upload-photos';

export function SaveStatusAction() {
  const { editor } = useEditorContext();
  const saveStatus = useNewPostStore((s) => s.saveStatus);
  const lastSavedAt = useNewPostStore((s) => s.lastSavedAt);
  const isEnglish = useNewPostStore((s) => selectLocale(s) === 'en');
  const photoProgress = useNewPostStore(selectPhotoProgress);
  const failedPhotoCount = useNewPostStore(selectFailedPhotoCount);
  const isSaving = saveStatus === 'saving';

  if (photoProgress !== null) {
    return (
      <span role="status" className="text-muted-foreground text-xs">
        {isSaving ? '사진 올린 뒤 저장' : '사진 올리는 중'} {photoProgress}
      </span>
    );
  }

  const hasFailedPhoto = failedPhotoCount > 0 && !isSaving;
  const handleFailedClick = () => {
    const [firstId] = selectFailedPhotoIds(useNewPostStore.getState());
    if (!editor || !firstId) return;
    scrollToPhoto(editor, firstId)
      ?.querySelector('button')
      ?.focus({ preventScroll: true });
  };

  return (
    <>
      {hasFailedPhoto && (
        <button
          type="button"
          onClick={handleFailedClick}
          className="text-destructive h-10 cursor-pointer text-xs underline underline-offset-4"
        >
          못 올린 사진 {failedPhotoCount}장
        </button>
      )}
      {/* 좁은 화면에는 둘 다 들어가지 않아 못 올린 사진만 보인다 */}
      <span
        className={cn(
          'text-muted-foreground text-xs',
          hasFailedPhoto && 'hidden sm:inline'
        )}
      >
        {isSaving && '저장 중...'}
        {saveStatus === 'saved' && lastSavedAt && (
          <>
            {isEnglish && '영어판 '}저장됨{' '}
            {format(lastSavedAt, 'HH:mm:ss', { locale: ko })}
          </>
        )}
        {saveStatus === 'error' && '저장 실패'}
      </span>
    </>
  );
}
