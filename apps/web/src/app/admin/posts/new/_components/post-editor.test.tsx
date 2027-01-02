import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openedEnglish } from '@/test/english-draft';
import { useNewPostStore } from '../_store';
import { PostEditor } from './post-editor';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('../_actions/editor-toolbar.action', () => ({
  EditorToolbarAction: () => null,
}));
vi.mock('../_actions/image-bubble-menu.action', () => ({
  ImageBubbleMenuAction: () => null,
}));
vi.mock('../_handlers/leave-guard.handler', () => ({
  LeaveGuardHandler: () => null,
}));
vi.mock('../_services/save-post', () => ({ savePost: vi.fn() }));
vi.mock('../_services/add-tag', () => ({ addTag: vi.fn() }));
vi.mock('../_services/upload-image', () => ({ uploadImage: vi.fn() }));
vi.mock('../_services/generate-excerpt', () => ({ generateExcerpt: vi.fn() }));

const store = () => useNewPostStore.getState();

describe('PostEditor', () => {
  beforeEach(() => store().reset());

  it('대표 사진이 본문에 없으면 편집 화면에서 알려 준다', () => {
    render(<PostEditor init={null} classification={null} allTags={[]} />);
    act(() =>
      store().initializePost({
        ...openedEnglish,
        english: undefined,
        content: '<p>본문</p>',
        thumbnailUrl: 'https://assets.yjlogs.com/images/cover.png',
      })
    );
    expect(screen.getByText('본문에 없는 대표 사진')).toBeInTheDocument();
  });
});
