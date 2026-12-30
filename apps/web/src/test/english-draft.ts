import type { EnglishDraft } from '@/types';

/** 테스트에서 여는 영어판 */
export const openedEnglish = {
  postId: 1,
  title: 'Title',
  content: '<p>Body</p>',
  categoryId: null,
  seriesId: null,
  tagIds: [],
  slug: 'my-post',
  excerpt: '',
  metaTitle: '',
  thumbnailUrl: null,
  status: 'draft' as const,
  publishedAt: null,
  english: { isSaved: true, seen: ['v1'] },
};

/** 그 사이 Writer가 고친 내용 */
export const writerDraft: EnglishDraft = {
  title: 'By Writer',
  content: '<p>Writer body</p>',
  excerpt: '',
  metaTitle: '',
  tagIds: [5],
  status: 'draft',
  publishedAt: null,
  updatedAt: new Date('2026-01-02T00:00:00Z'),
  seen: ['w1', 'wk'],
};

export const conflicted = {
  success: false as const,
  error: '영어판이 다른 곳에서 바뀌어 저장하지 않았습니다',
  conflict: writerDraft,
};

export const savedEnglish = {
  success: true as const,
  postId: 1,
  slug: 'my-post',
  status: 'draft' as const,
  publishedAt: null,
  seen: ['v2', 'k2'],
};
