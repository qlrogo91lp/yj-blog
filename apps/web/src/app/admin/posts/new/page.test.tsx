import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import NewPostPage from './page';

vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/db/queries/categories', () => ({ getCategories: async () => [] }));
vi.mock('@/db/queries/series', () => ({ selectSeriesList: async () => [] }));
vi.mock('@/db/queries/tags', () => ({ getAllTags: async () => [] }));
vi.mock('./_actions/category-selector.action', () => ({
  CategorySelectorAction: () => null,
}));
vi.mock('./_actions/editor-toolbar.action', () => ({
  EditorToolbarAction: () => null,
}));
vi.mock('./_actions/seo-section.action', () => ({
  SeoSectionAction: () => null,
}));
vi.mock('./_actions/series-selector.action', () => ({
  SeriesSelectorAction: () => null,
}));
vi.mock('./_actions/tag-selector.action', () => ({
  TagSelectorAction: () => null,
}));
vi.mock('./_actions/thumbnail-upload.action', () => ({
  ThumbnailUploadAction: () => null,
}));
vi.mock('./_actions/title-input.action', () => ({
  TitleInputAction: () => null,
}));
vi.mock('./_actions/wysiwyg-editor.action', () => ({
  WysiwygEditorAction: () => null,
}));
vi.mock('./_actions/save-conflict.action', () => ({
  SaveConflictAction: () => null,
}));
vi.mock('./_components/bottom-bar', () => ({ BottomBar: () => null }));
vi.mock('./_providers/auto-save.provider', () => ({
  AutoSaveProvider: () => null,
}));
vi.mock('./_providers/editor.provider', () => ({
  EditorProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('./_handlers/leave-guard.handler', () => ({
  LeaveGuardHandler: () => <div data-testid="leave-guard" />,
}));

it('저장하지 않고 나갈 때 묻는 LeaveGuardHandler를 둔다', async () => {
  render(await NewPostPage());

  expect(screen.getByTestId('leave-guard')).toBeInTheDocument();
});
