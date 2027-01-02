import { useCallback, useSyncExternalStore } from 'react';
import type { Editor } from '@tiptap/core';

/**
 * 편집기의 지금 본문. 본문이 바뀔 때마다 다시 그린다.
 *
 * tiptap의 useEditorState는 편집기가 나중에 준비되면 다음 입력이 있을 때까지 옛 값을 주므로 쓰지 않는다.
 */
export function useEditorDoc(editor: Editor | null) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      editor?.on('transaction', onChange);
      return () => {
        editor?.off('transaction', onChange);
      };
    },
    [editor]
  );
  return useSyncExternalStore(
    subscribe,
    () => editor?.state.doc ?? null,
    () => null
  );
}
