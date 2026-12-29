import { create } from 'zustand';
import { generateSlug } from '@/lib/slugify';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

type State = {
  postId: number | null;
  title: string;
  content: string;
  categoryId: number | null;
  seriesId: number | null;
  tagIds: number[];
  slug: string;
  excerpt: string;
  metaTitle: string;
  isGeneratingExcerpt: boolean;
  thumbnailUrl: string | null;
  status: 'draft' | 'published';
  publishedAt: Date | null;
  saveStatus: SaveStatus;
  lastSavedAt: Date | null;
  changeCount: number;
  savedChangeCount: number;
};

type Action = {
  setPostId: (id: number) => void;
  setTitle: (title: string) => void;
  setContent: (content: string) => void;
  setCategoryId: (id: number | null) => void;
  setSeriesId: (id: number | null) => void;
  setTagIds: (ids: number[]) => void;
  setSlug: (slug: string) => void;
  setExcerpt: (excerpt: string) => void;
  setMetaTitle: (metaTitle: string) => void;
  setIsGeneratingExcerpt: (isGeneratingExcerpt: boolean) => void;
  setThumbnailUrl: (url: string | null) => void;
  setStatus: (status: 'draft' | 'published') => void;
  setPublishedAt: (date: Date | null) => void;
  setSaveStatus: (status: SaveStatus) => void;
  setLastSavedAt: (date: Date) => void;
  reset: () => void;
  initializePost: (data: {
    postId: number;
    title: string;
    content: string;
    categoryId: number | null;
    seriesId: number | null;
    tagIds: number[];
    slug: string;
    excerpt: string;
    metaTitle: string;
    thumbnailUrl: string | null;
    status: 'draft' | 'published';
    publishedAt: Date | null;
  }) => void;
  submitPost: (
    status: 'draft' | 'published'
  ) => Promise<
    { success: true; slug: string } | { success: false; error: string }
  >;
};

export const selectIsDirty = (s: {
  changeCount: number;
  savedChangeCount: number;
}) => s.changeCount !== s.savedChangeCount;

export const useNewPostStore = create<State & Action>((set, get) => ({
  postId: null,
  title: '',
  content: '',
  categoryId: null,
  seriesId: null,
  tagIds: [],
  slug: '',
  excerpt: '',
  metaTitle: '',
  isGeneratingExcerpt: false,
  thumbnailUrl: null,
  status: 'draft',
  publishedAt: null,

  saveStatus: 'idle',
  lastSavedAt: null,
  changeCount: 0,
  savedChangeCount: 0,

  setPostId: (postId) => set({ postId }),
  setTitle: (title) => set((s) => ({ title, changeCount: s.changeCount + 1 })),
  setContent: (content) =>
    set((s) => ({ content, changeCount: s.changeCount + 1 })),
  setCategoryId: (categoryId) =>
    set((s) => ({ categoryId, changeCount: s.changeCount + 1 })),
  setSeriesId: (seriesId) =>
    set((s) => ({ seriesId, changeCount: s.changeCount + 1 })),
  setTagIds: (tagIds) =>
    set((s) => ({ tagIds, changeCount: s.changeCount + 1 })),
  setSlug: (slug) => set((s) => ({ slug, changeCount: s.changeCount + 1 })),
  setExcerpt: (excerpt) =>
    set((s) => ({ excerpt, changeCount: s.changeCount + 1 })),
  setMetaTitle: (metaTitle) =>
    set((s) => ({ metaTitle, changeCount: s.changeCount + 1 })),
  setIsGeneratingExcerpt: (isGeneratingExcerpt) => set({ isGeneratingExcerpt }),
  setThumbnailUrl: (thumbnailUrl) =>
    set((s) => ({ thumbnailUrl, changeCount: s.changeCount + 1 })),
  setStatus: (status) => set({ status }),
  setPublishedAt: (publishedAt) => set({ publishedAt }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  setLastSavedAt: (lastSavedAt) => set({ lastSavedAt }),
  reset: () =>
    set({
      postId: null,
      title: '',
      content: '',
      categoryId: null,
      seriesId: null,
      tagIds: [],
      slug: '',
      excerpt: '',
      metaTitle: '',
      isGeneratingExcerpt: false,
      thumbnailUrl: null,
      status: 'draft',
      publishedAt: null,
      saveStatus: 'idle',
      lastSavedAt: null,
      changeCount: 0,
      savedChangeCount: 0,
    }),
  initializePost: (data) =>
    set({
      ...data,
      isGeneratingExcerpt: false,
      saveStatus: 'idle',
      lastSavedAt: null,
      changeCount: 0,
      savedChangeCount: 0,
    }),
  submitPost: async (status) => {
    // 이미 저장이 진행 중이면 새 요청을 받지 않는다 — 자동저장과 수동 저장/발행이
    // 동시에 서버로 나가 발행 글이 임시저장으로 되돌아가는 레이스를 막는 단일 관문.
    if (get().saveStatus === 'saving') {
      return { success: false, error: '이미 저장 중입니다' };
    }
    // 첫 await 전에 잠근다 — 그 뒤에 잠그면 같은 순간의 두 호출이 모두 위 검사를 지난다
    set({ saveStatus: 'saving' });

    try {
      // 동적 import: save-post.ts는 'use server' 파일로 db/index.ts(neon 호출)를 정적 참조하면
      // DATABASE_URL 없는 Vitest 환경에서 스토어 import만으로도 크래시난다.
      const { savePost } = await import('./_services/save-post');
      const state = get();
      const changeCountAtStart = state.changeCount;
      const slug = state.slug || generateSlug(state.title);
      // 새로 만든 slug는 보내기 전에 남긴다 — 한글 제목은 부를 때마다 다른 slug가 나와, 응답이 끊긴
      // 뒤 다시 저장하면 글이 하나 더 생긴다. 제목·본문이 빈 요청은 저장될 수 없으므로 남기지 않는다
      const isSlugKept = !state.slug && !!state.title && !!state.content;
      if (isSlugKept) set({ slug });

      const result = await savePost({
        postId: state.postId,
        title: state.title,
        slug,
        content: state.content,
        excerpt: state.excerpt,
        metaTitle: state.metaTitle,
        categoryId: state.categoryId,
        seriesId: state.seriesId,
        tagIds: state.tagIds,
        thumbnailUrl: state.thumbnailUrl,
        status,
      });

      if (result.success) {
        set({
          postId: result.postId,
          slug,
          status: result.status,
          publishedAt: result.publishedAt,
          savedChangeCount: changeCountAtStart,
          saveStatus: 'saved',
          lastSavedAt: new Date(),
        });
        return { success: true, slug };
      } else {
        // 저장되지 않았다는 답을 받았으므로, 다음 저장은 고친 제목으로 slug를 다시 만든다.
        // 요청할 때와 글 번호가 다르면 그 사이에 연 다른 글이므로 건드리지 않는다. 시각으로 만든
        // slug는 다른 글과 겹칠 일이 없으므로, 발행이 거절됐다면 브라우저가 스스로 다시 보낸 요청일 수
        // 있다. 그때 비우면 다음 발행에서 공개 글이 하나 더 생긴다
        const current = get();
        const isMaybePublished =
          status === 'published' && /^post-\d{13}$/.test(slug);
        const shouldClearSlug =
          isSlugKept &&
          !isMaybePublished &&
          current.postId === state.postId &&
          current.slug === slug;
        if (shouldClearSlug) set({ slug: '' });
        set({ saveStatus: 'error' });
        return { success: false, error: result.error };
      }
    } catch {
      // 연결 끊김·서버 오류·새 배포처럼 응답을 받지 못한 경우. 잠근 채 두면 다시 저장할 수 없다.
      // 서버에는 저장됐을 수 있으므로 실패했다고 단정하지 않는다
      set({ saveStatus: 'error' });
      return {
        success: false,
        error:
          '응답을 받지 못했습니다. 저장됐을 수 있으니 글 목록에서 확인해 주세요',
      };
    }
  },
}));
