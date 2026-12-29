'use client';

import { useEffect, useRef } from 'react';
import type { Post } from '@/types';
import { selectHasUnsaved, useNewPostStore } from '../../../new/_store';

type Props = {
  post: Post;
  /** 편집기에 넣을 HTML. 마크다운 글이면 서버에서 변환된 값이 들어온다. */
  content: string;
  initialTagIds: number[];
};

export function PostInitHandler({ post, content, initialTagIds }: Props) {
  /** 이 화면이 스토어에 채운 글. openCount가 달라졌으면 그 뒤에 비워지거나 바뀐 것이다 */
  const openedRef = useRef<{ openCount: number; updatedAt: number } | null>(
    null
  );

  useEffect(() => {
    const store = useNewPostStore.getState();
    const opened = openedRef.current;
    const updatedAt = post.updatedAt.getTime();
    const server = {
      postId: post.id,
      title: post.title,
      content,
      categoryId: post.categoryId,
      seriesId: post.seriesId,
      tagIds: initialTagIds,
      slug: post.slug,
      excerpt: post.excerpt ?? '',
      metaTitle: post.metaTitle ?? '',
      thumbnailUrl: post.thumbnailUrl ?? null,
      status: post.status,
      publishedAt: post.publishedAt,
    };

    // 저장이 끝나면 같은 글이 다시 내려온다. 그때마다 채우면 저장하는 동안 쓴 글, 커서, 되돌리기 기록이
    // 사라지므로, 이 화면이 모르는 새 내용이 있고 저장하지 않은 내용이 없을 때만 다시 채운다.
    // (글을 저장하는 중에 나갔다가 다시 열면 옛 내용으로 먼저 열린 뒤 새 내용이 온다)
    if (opened && opened.openCount === store.openCount) {
      const isNewer = updatedAt > opened.updatedAt;
      if (isNewer) opened.updatedAt = updatedAt;
      const isBusy = store.saveStatus === 'saving' || selectHasUnsaved(store);
      if (!isNewer || isBusy || hasSameContent(store, server)) return;
    }

    store.initializePost(server);
    openedRef.current = {
      openCount: useNewPostStore.getState().openCount,
      updatedAt,
    };
  }, [post, content, initialTagIds]);

  useEffect(() => {
    return () => {
      useNewPostStore.getState().reset();
    };
  }, [post.id]);

  return null;
}

type EditableFields = Pick<
  ReturnType<typeof useNewPostStore.getState>,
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
