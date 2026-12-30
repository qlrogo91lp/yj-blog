'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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
  /** 창을 닫으면 초점을 되돌릴 곳. 글을 이어서 쓸 수 있게 한다 */
  const focusRef = useRef<Element | null>(null);

  const askToLeave = useCallback(
    (focused: Element | null, leave: () => void) => {
      leaveRef.current = leave;
      // 창이 떠 있는 동안 다시 물으면 처음 자리를 지킨다
      focusRef.current ??= focused;
      setIsOpen(true);
    },
    []
  );

  useEffect(() => {
    if (!isUnsaved) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isUnsaved]);

  useEffect(() => {
    // 마우스로 누르면 click이 오기 전에 초점이 링크로 옮겨 가므로, 누르는 순간의 초점을 기억한다
    let focusedBeforePress: Element | null = null;
    const handlePointerDown = () => {
      focusedBeforePress = document.activeElement;
    };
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
      const isKeyboard = event.detail === 0;
      askToLeave(isKeyboard ? anchor : focusedBeforePress, () => {
        if (!anchor.isConnected) {
          router.push(anchor.href);
          return;
        }
        isAllowedRef.current = true;
        anchor.click();
        isAllowedRef.current = false;
      });
    };

    const options = { capture: true };
    window.addEventListener('pointerdown', handlePointerDown, options);
    window.addEventListener('click', handleClick, options);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, options);
      window.removeEventListener('click', handleClick, options);
    };
  }, [router, askToLeave]);

  useEffect(() => {
    const editorPath = window.location.pathname;
    const editorIndex = getHistoryIndex();
    /** 되돌아온 뒤 다시 떠날 때 움직일 칸 수. 되돌아오는 중이 아니면 null */
    let leavingDelta: number | null = null;

    // popstate는 주소가 이미 바뀐 뒤에 온다. Next.js가 화면을 바꾸기 전에 원래 자리로 되돌리고 묻는다.
    const handlePopState = (event: PopStateEvent) => {
      if (isAllowedRef.current) {
        isAllowedRef.current = false;
        return;
      }
      if (window.location.pathname === editorPath) {
        if (leavingDelta === null) return;
        event.stopImmediatePropagation();
        const delta = leavingDelta;
        leavingDelta = null;
        askToLeave(document.activeElement, () => {
          isAllowedRef.current = true;
          window.history.go(delta);
        });
        return;
      }
      // 되돌아오는 사이 한 번 더 움직였으면(화면이 멈춘 동안 뒤로 가기를 두 번 누름) 닿은 자리에서 다시 되돌린다
      if (leavingDelta === null && !hasUnsaved()) return;

      event.stopImmediatePropagation();
      const index = getHistoryIndex();
      // 어느 쪽으로 움직였는지 알 수 없으면 뒤로 가기로 본다
      const delta =
        index !== null && editorIndex !== null ? index - editorIndex : -1;
      // 되돌아오다 지나친 자리는 떠나려던 곳이 아니다
      const isFarther = leavingDelta === null || delta / leavingDelta > 1;
      if (isFarther) leavingDelta = delta;
      window.history.go(-delta);
    };

    return setPopStateGuard(handlePopState);
  }, [askToLeave]);

  const handleConfirm = () => {
    setIsOpen(false);
    // 창이 닫히는 동안 한 번 더 눌러도 두 번 옮기지 않는다
    const leave = leaveRef.current;
    leaveRef.current = () => {};
    leave();
  };

  const handleCloseAutoFocus = (event: Event) => {
    event.preventDefault();
    if (focusRef.current instanceof HTMLElement) {
      focusRef.current.focus({ preventScroll: true });
    }
    focusRef.current = null;
  };

  return (
    <LeaveConfirmDialog
      open={isOpen}
      onOpenChange={setIsOpen}
      onConfirm={handleConfirm}
      onCloseAutoFocus={handleCloseAutoFocus}
    />
  );
}
