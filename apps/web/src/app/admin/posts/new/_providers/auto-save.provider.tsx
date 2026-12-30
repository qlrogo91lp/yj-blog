'use client';

import { useEffect } from 'react';
import { toast } from 'sonner';
import { selectIsDirty, selectLocale, useNewPostStore } from '../_store';
import { getStatusChangeMessage } from '../_utils/get-status-change-message';

const intervalMs = 30000;

export function AutoSaveProvider() {
  const isDirty = useNewPostStore(selectIsDirty);
  const changeCount = useNewPostStore((s) => s.changeCount);
  const hasRequiredFields = useNewPostStore(
    (s) => s.title.trim().length > 0 && s.content.length > 0
  );
  const saveStatus = useNewPostStore((s) => s.saveStatus);
  /** 어느 글을 남길지 고르기 전에 다시 보내도 저장되지 않는다 */
  const hasConflict = useNewPostStore((s) => !!s.english?.conflict);
  const locale = useNewPostStore(selectLocale);
  const submitPost = useNewPostStore((s) => s.submitPost);

  // 마지막 편집(changeCount) 기준 30초 뒤 저장. dirty가 아니거나 필수값이 없거나
  // 이미 다른 저장(수동 저장/발행 포함)이 진행 중이면 걸지 않는다 — 자동저장이
  // 수동 저장과 겹쳐 서버로 동시에 나가는 것을 막는다(스토어 submitPost의 in-flight
  // 가드가 최종 방어선이지만, 여기서도 불필요한 타이머를 걸지 않는다).
  // saveStatus를 의존성에 포함해 두면, 진행 중이던 저장이 끝나(saving → saved/error)
  // 여전히 dirty인 상태로 남아 있을 때 타이머가 자동으로 다시 걸린다(실패한 자동저장 재시도 포함).
  useEffect(() => {
    if (!isDirty || !hasRequiredFields || hasConflict) return;
    if (saveStatus === 'saving') return;

    const timer = setTimeout(async () => {
      const result = await submitPost('save');
      if (!result.success) {
        // 글을 쓰는 도중이라 창을 띄우지 않는다. 고르는 버튼은 저장 줄에 남는다
        if (result.isConflict) {
          toast.warning(
            '영어판이 다른 곳에서 바뀌어 자동 저장을 멈췄습니다. 아래에서 어느 글을 남길지 골라 주세요'
          );
        }
        return;
      }
      const message = getStatusChangeMessage(result.changedStatus);
      if (message) toast.warning(message);
    }, intervalMs);

    return () => clearTimeout(timer);
  }, [
    changeCount,
    isDirty,
    hasRequiredFields,
    hasConflict,
    saveStatus,
    submitPost,
  ]);

  // 저장과 사진 업로드에 쓰는 파일은 처음 쓸 때 따로 받아진다. 화면을 열 때 받아 두지 않으면 끊긴 상태의
  // 첫 저장이 실패하고, 받기에 실패한 파일은 새로 고침 전까지 다시 받아지지 않는다.
  useEffect(() => {
    if (locale === 'en') {
      import('../_services/save-translation').catch(() => {});
    } else {
      import('../_services/save-post').catch(() => {});
    }
    import('../_services/upload-image').catch(() => {});
  }, [locale]);

  return null;
}
