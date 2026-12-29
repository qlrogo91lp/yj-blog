'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { shouldStartProgress } from '@/components/navigation-progress';
import { setPopStateGuard } from '@/lib/popstate-guard';
import { LeaveConfirmDialog } from '../_components/leave-confirm-dialog';
import { selectHasUnsaved, useNewPostStore } from '../_store';

const hasUnsaved = () => selectHasUnsaved(useNewPostStore.getState());

/** 방문 기록에서 지금 몇 번째인지. Navigation API가 없는 브라우저에서는 null */
function getHistoryIndex(): number | null {
  const { navigation } = window as Window & {
    navigation?: { currentEntry: { index: number } | null };
  };
  return navigation?.currentEntry?.index ?? null;
}

/**
 * 저장하지 않은 내용이 있으면 링크, 뒤로 가기, 탭 닫기에서 나갈지 묻는다.
 *
 * App Router에는 이동을 막는 방법이 없어 Next.js보다 먼저 이벤트를 받는다. 클릭은 window의 capture
 * 단계에서, 뒤로 가기는 Next.js보다 먼저 등록해 둔 popstate-guard에서 받는다.
 */
export function LeaveGuardHandler() {
  const router = useRouter();
  const isUnsaved = useNewPostStore(selectHasUnsaved);
  const [isOpen, setIsOpen] = useState(false);
  /** "나가기"를 누르면 이어서 할 이동 */
  const leaveRef = useRef<() => void>(() => {});
  /** 확인을 받은 이동이 다시 막히지 않게 한다 */
  const isAllowedRef = useRef(false);

  useEffect(() => {
    if (!isUnsaved) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isUnsaved]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (isAllowedRef.current || !hasUnsaved()) return;
      const anchor =
        event.target instanceof Element ? event.target.closest('a') : null;
      // 새 탭, 다른 사이트, 같은 주소는 브라우저와 beforeunload에 맡긴다
      if (!shouldStartProgress(event, anchor, window.location.pathname)) return;
      // 본문과 미리보기 안의 링크는 눌러도 이동하지 않거나 beforeunload가 묻는다
      if (!anchor || anchor.closest('.prose')) return;

      event.preventDefault();
      event.stopPropagation();
      leaveRef.current = () => {
        if (!anchor.isConnected) {
          router.push(anchor.href);
          return;
        }
        isAllowedRef.current = true;
        anchor.click();
        isAllowedRef.current = false;
      };
      setIsOpen(true);
    };

    window.addEventListener('click', handleClick, { capture: true });
    return () =>
      window.removeEventListener('click', handleClick, { capture: true });
  }, [router]);

  useEffect(() => {
    const editorPath = window.location.pathname;
    /** 되돌아온 뒤 다시 떠날 때 움직일 칸 수. 되돌아오는 중이 아니면 null */
    let returningFrom: number | null = null;

    // popstate는 주소가 이미 바뀐 뒤에 온다. Next.js가 화면을 바꾸기 전에 원래 자리로 되돌리고 묻는다.
    const handlePopState = (event: PopStateEvent) => {
      if (returningFrom !== null) {
        event.stopImmediatePropagation();
        const delta = returningFrom;
        returningFrom = null;
        leaveRef.current = () => {
          isAllowedRef.current = true;
          window.history.go(delta);
        };
        setIsOpen(true);
        return;
      }
      if (isAllowedRef.current) {
        isAllowedRef.current = false;
        return;
      }
      if (window.location.pathname === editorPath || !hasUnsaved()) return;

      event.stopImmediatePropagation();
      const index = getHistoryIndex();
      // 어느 쪽으로 움직였는지 알 수 없으면 뒤로 가기로 본다
      returningFrom =
        index !== null && editorIndex !== null ? index - editorIndex : -1;
      window.history.go(-returningFrom);
    };

    const editorIndex = getHistoryIndex();
    return setPopStateGuard(handlePopState);
  }, []);

  const handleConfirm = () => {
    setIsOpen(false);
    leaveRef.current();
  };

  return (
    <LeaveConfirmDialog
      open={isOpen}
      onOpenChange={setIsOpen}
      onConfirm={handleConfirm}
    />
  );
}
