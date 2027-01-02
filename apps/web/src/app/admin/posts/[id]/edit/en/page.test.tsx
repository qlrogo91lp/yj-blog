import { act, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { EnglishVersion } from '@/db/queries/post-translations';
import { requireAdmin } from '@/lib/admin-auth';
import { writerDraft } from '@/test/english-draft';
import type { Post } from '@/types';
import { selectIsDirty, useNewPostStore } from '../../../new/_store';
import EditEnglishPostPage from './page';

const { selectPostById, selectEnglishVersion } = vi.hoisted(() => ({
  selectPostById: vi.fn(),
  selectEnglishVersion: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('notFound');
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/db/queries/posts', () => ({ selectPostById }));
vi.mock('@/db/queries/post-translations', () => ({ selectEnglishVersion }));
vi.mock('@/db/queries/categories', () => ({
  getCategories: async () => [{ id: 3, name: '시계', nameEn: 'Watches' }],
}));
vi.mock('@/db/queries/series', () => ({
  selectSeriesList: async () => [{ id: 4, name: '세이코' }],
}));
vi.mock('@/db/queries/tags', () => ({
  getAllTags: async () => [{ id: 5, name: 'watch', slug: 'watch' }],
}));
vi.mock('../../../new/_actions/editor-toolbar.action', () => ({
  EditorToolbarAction: () => null,
}));
vi.mock('../../../new/_actions/wysiwyg-editor.action', () => ({
  WysiwygEditorAction: () => null,
}));
vi.mock('../../../new/_actions/seo-section.action', () => ({
  SeoSectionAction: () => null,
}));
vi.mock('../../../new/_providers/editor.provider', () => ({
  EditorProvider: ({ children }: { children: React.ReactNode }) => children,
  useEditorContext: () => ({ editor: null }),
}));
vi.mock('../../../new/_providers/auto-save.provider', () => ({
  AutoSaveProvider: () => null,
}));
vi.mock('../../../new/_handlers/leave-guard.handler', () => ({
  LeaveGuardHandler: () => null,
}));
vi.mock('../../../new/_services/add-tag', () => ({ addTag: vi.fn() }));

const post: Post = {
  id: 1,
  title: '한국어 제목',
  slug: 'post',
  content: '<p>한국어 본문</p><img src="/a.webp">',
  contentFormat: 'html',
  excerpt: '한국어 요약',
  thumbnailUrl: null,
  status: 'published',
  views: 0,
  categoryId: 3,
  seriesId: 4,
  metaTitle: '한국어 SEO',
  publishedAt: new Date('2026-01-01T00:00:00Z'),
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};
const english: EnglishVersion = {
  title: 'English title',
  content: '<p>English</p>',
  contentFormat: 'html',
  excerpt: null,
  metaTitle: null,
  tagIds: [5],
  status: 'published',
  views: 0,
  publishedAt: new Date('2026-01-02T00:00:00Z'),
  updatedAt: new Date('2026-01-02T00:00:00Z'),
  version: 'v1',
};

const store = () => useNewPostStore.getState();
const open = async (id = '1') =>
  EditEnglishPostPage({ params: Promise.resolve({ id }) });

beforeEach(() => {
  store().reset();
  selectPostById.mockResolvedValue(post);
  selectEnglishVersion.mockResolvedValue({ slug: 'post', english: null });
});

it('영어판이 없으면 한국어 본문과 사진만 채우고 저장할 것이 없는 상태로 연다', async () => {
  render(await open());

  expect(requireAdmin).toHaveBeenCalled();
  expect(store()).toMatchObject({
    postId: 1,
    slug: 'post',
    title: '',
    content: post.content,
    excerpt: '',
    metaTitle: '',
    tagIds: [],
    status: 'draft',
    english: { isSaved: false, seen: [] },
  });
  expect(selectIsDirty(store())).toBe(false);
  expect(screen.getByText('한국어 제목')).toBeInTheDocument();
  expect(
    screen.getByText('시계(Watches) · 세이코 · 대표 사진 없음')
  ).toBeInTheDocument();
});

it('영어판이 있으면 그 내용과 태그와 버전으로 연다', async () => {
  selectEnglishVersion.mockResolvedValue({ slug: 'post', english });
  render(await open());

  expect(store()).toMatchObject({
    title: 'English title',
    content: '<p>English</p>',
    tagIds: [5],
    status: 'published',
    english: { isSaved: true, seen: ['v1', expect.any(String)] },
  });
  expect(screen.getByText('watch')).toBeInTheDocument();
});

it('다시 내려온 영어판이 쓰던 글을 지우지 않고, 쓴 것이 없으면 새 내용으로 연다', async () => {
  selectEnglishVersion.mockResolvedValue({ slug: 'post', english });
  const { rerender } = render(await open());

  const byWriter = (title: string, time: string) =>
    selectEnglishVersion.mockResolvedValue({
      slug: 'post',
      english: { ...english, title, version: time, updatedAt: new Date(time) },
    });
  byWriter('By Writer', '2026-01-03T00:00:00Z');
  rerender(await open());
  expect(store()).toMatchObject({
    title: 'By Writer',
    english: { seen: ['2026-01-03T00:00:00Z', expect.any(String)] },
  });

  act(() => store().setTitle('Mine'));
  const before = store();
  byWriter('By Writer 2', '2026-01-04T00:00:00Z');
  rerender(await open());
  // 이 화면이 모르는 버전을 아는 것으로 치지 않아야 저장할 때 막힌다
  expect(store()).toBe(before);
});

it('저장된 글을 연 뒤 이어 쓴 글은 목록을 다시 받아도 남는다', async () => {
  selectEnglishVersion.mockResolvedValue({ slug: 'post', english });
  const { rerender } = render(await open());
  act(() => {
    useNewPostStore.setState((s) => ({
      english: s.english && { ...s.english, conflict: writerDraft },
    }));
    store().openSavedDraft();
    store().setTitle('Mine');
  });

  selectEnglishVersion.mockResolvedValue({
    slug: 'post',
    english: { ...english, ...writerDraft, version: 'w1' },
  });
  rerender(await open());
  expect(store()).toMatchObject({
    title: 'Mine',
    content: writerDraft.content,
    english: { seen: writerDraft.seen },
  });
});

it('없는 글이면 404', async () => {
  selectPostById.mockResolvedValue(undefined);
  selectEnglishVersion.mockResolvedValue(null);
  await expect(open()).rejects.toThrow('notFound');
  await expect(open('abc')).rejects.toThrow('notFound');
});
