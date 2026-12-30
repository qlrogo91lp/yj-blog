import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Post } from '@/types';
import { useNewPostStore } from '../../../new/_store';
import { PostInitHandler } from './post-init.handler';

vi.mock('../../../new/_services/save-post', () => ({ savePost: vi.fn() }));

const store = () => useNewPostStore.getState();

function buildPost(overrides: Partial<Post> = {}): Post {
  return {
    id: 1,
    title: '제목',
    slug: 'post',
    content: '<p>본문</p>',
    contentFormat: 'html',
    excerpt: null,
    thumbnailUrl: null,
    status: 'published',
    views: 0,
    categoryId: null,
    seriesId: null,
    metaTitle: null,
    publishedAt: new Date('2026-01-01T00:00:00Z'),
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

const view = (post: Post, tagIds: number[] = []) => (
  <PostInitHandler post={post} content={post.content} initialTagIds={tagIds} />
);

describe('PostInitHandler', () => {
  beforeEach(() => {
    store().reset();
  });

  it('글을 열면 스토어를 채우고, 나가면 비운다', () => {
    const { unmount } = render(
      view(buildPost({ thumbnailUrl: 'https://cdn/cover.png' }), [3])
    );
    expect(store()).toMatchObject({
      postId: 1,
      title: '제목',
      tagIds: [3],
      thumbnailUrl: 'https://cdn/cover.png',
    });

    unmount();
    expect(store()).toMatchObject({ postId: null, title: '' });
  });

  it('저장한 글이 다시 내려와도 그 사이 쓴 글과 만든 태그를 지우지 않는다', () => {
    const { rerender } = render(view(buildPost()));
    act(() => {
      store().setContent('<p>저장한 본문</p> 이어 씀');
      store().setTagIds([9]);
    });
    const before = store();

    rerender(
      view(
        buildPost({
          content: '<p>저장한 본문</p>',
          updatedAt: new Date('2026-01-01T00:01:00Z'),
        })
      )
    );

    expect(store()).toBe(before);
  });

  it('내용이 같으면 저장 표시와 이미 연 글을 그대로 둔다', () => {
    const { rerender } = render(view(buildPost(), [1, 2]));
    act(() => store().setSaveStatus('saved'));
    const before = store();

    rerender(
      view(buildPost({ updatedAt: new Date('2026-01-01T00:01:00Z') }), [2, 1])
    );

    expect(store()).toBe(before);
  });

  it('저장하지 않은 내용이 없고 서버의 글이 더 새것이면 다시 채운다', () => {
    const { rerender } = render(view(buildPost()));
    rerender(
      view(
        buildPost({
          content: '<p>먼저 보낸 저장</p>',
          updatedAt: new Date('2026-01-01T00:01:00Z'),
        })
      )
    );

    expect(store().content).toBe('<p>먼저 보낸 저장</p>');
  });

  it('늦게 온 옛 글로는 다시 채우지 않는다', () => {
    const { rerender } = render(
      view(buildPost({ updatedAt: new Date('2026-01-01T00:01:00Z') }))
    );
    rerender(view(buildPost({ content: '<p>옛 본문</p>' })));

    expect(store().content).toBe('<p>본문</p>');
  });

  it('다른 글을 열면 저장하지 않은 내용이 있어도 그 글로 채운다', () => {
    const { rerender } = render(view(buildPost()));
    act(() => store().setTitle('고친 제목'));
    const { openCount } = store();

    rerender(view(buildPost({ id: 2, title: '둘째 글' })));

    expect(store()).toMatchObject({ postId: 2, title: '둘째 글' });
    expect(store().openCount).toBeGreaterThan(openCount);
  });
});
