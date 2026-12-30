'use client';

import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { selectLocale, useNewPostStore } from '../_store';

export function SaveStatusAction() {
  const saveStatus = useNewPostStore((s) => s.saveStatus);
  const lastSavedAt = useNewPostStore((s) => s.lastSavedAt);
  const isEnglish = useNewPostStore((s) => selectLocale(s) === 'en');

  return (
    <span className="text-xs text-muted-foreground">
      {saveStatus === 'saving' && '저장 중...'}
      {saveStatus === 'saved' && lastSavedAt && (
        <>
          {isEnglish && '영어판 '}저장됨{' '}
          {format(lastSavedAt, 'HH:mm:ss', { locale: ko })}
        </>
      )}
      {saveStatus === 'error' && '저장 실패'}
    </span>
  );
}
