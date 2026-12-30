import { useEffect, useRef } from 'react';
import {
  selectHasUnsaved,
  selectLocale,
  useNewPostStore,
} from '../../../new/_store';

type Store = ReturnType<typeof useNewPostStore.getState>;
type OpenedPost = Parameters<Store['initializePost']>[0];

/**
 * 서버에서 받은 글을 편집 화면의 store에 채우고, 나가면 비운다. 두 언어판이 함께 쓴다.
 * server는 받은 값이 바뀔 때만 새로 만든다.
 */
export function useOpenPost(server: OpenedPost, updatedAt: Date) {
  /** 이 화면이 아는 가장 새로운 글의 시각 */
  const updatedAtRef = useRef<number | null>(null);

  useEffect(() => {
    const store = useNewPostStore.getState();
    const isOpen =
      updatedAtRef.current !== null &&
      store.postId === server.postId &&
      selectLocale(store) === (server.english ? 'en' : 'ko');

    // 저장이 끝나면 같은 글이 다시 내려온다. 그때마다 채우면 저장하는 동안 쓴 글, 커서, 되돌리기 기록이
    // 사라지므로, 이 화면이 모르는 새 내용이 있고 저장하지 않은 내용이 없을 때만 다시 채운다.
    if (isOpen) {
      const isNewer = updatedAt.getTime() > updatedAtRef.current!;
      if (isNewer) updatedAtRef.current = updatedAt.getTime();
      const isBusy = store.saveStatus === 'saving' || selectHasUnsaved(store);
      if (!isNewer || isBusy || hasSameContent(store, server)) return;
    }

    store.initializePost(server);
    updatedAtRef.current = updatedAt.getTime();
  }, [server, updatedAt]);

  useEffect(() => {
    return () => {
      useNewPostStore.getState().reset();
    };
  }, [server.postId]);
}

type EditableFields = Pick<
  Store,
  | 'title'
  | 'content'
  | 'categoryId'
  | 'seriesId'
  | 'tagIds'
  | 'slug'
  | 'excerpt'
  | 'metaTitle'
  | 'thumbnailUrl'
  | 'status'
>;

function hasSameContent(a: EditableFields, b: EditableFields): boolean {
  return (
    a.title === b.title &&
    a.content === b.content &&
    a.categoryId === b.categoryId &&
    a.seriesId === b.seriesId &&
    a.slug === b.slug &&
    a.excerpt === b.excerpt &&
    a.metaTitle === b.metaTitle &&
    a.thumbnailUrl === b.thumbnailUrl &&
    a.status === b.status &&
    // 태그는 읽는 순서가 정해져 있지 않다
    a.tagIds.length === b.tagIds.length &&
    a.tagIds.every((id) => b.tagIds.includes(id))
  );
}
