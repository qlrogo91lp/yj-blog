import { create } from 'zustand';
import { generateSlug } from '@/lib/slugify';
import type { savePost } from './_services/save-post';
import { createRequestQueue } from './_utils/request-queue';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

type PostStatus = 'draft' | 'published';

type SubmitResult =
  | {
      success: true;
      slug: string;
      /** 답이 왔을 때 화면에 아직 같은 글이 열려 있는지 */
      isCurrent: boolean;
      status: PostStatus;
      /** 저장만 했는데 이 화면이 알던 발행 상태와 달라졌으면 그 상태 */
      changedStatus: PostStatus | null;
    }
  | { success: false; error: string };

type UploadPhotoResult = { url: string } | { error: string };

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
  /** 화면에 글을 새로 열 때마다 늘어난다. 늦게 온 답이 지금 글의 것인지 확인하는 데 쓴다 */
  openCount: number;
  /** 답을 기다리는 사진·태그 작업 수. 저장은 이 작업이 글에 반영된 뒤 내용을 읽는다 */
  pendingEditCount: number;
  /** 올렸지만 아직 본문에 넣지 않은 사진. 저장할 때 안 쓰는 사진으로 지워지지 않게 한다 */
  unplacedPhotoUrl: string | null;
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
  setUnplacedPhotoUrl: (url: string | null) => void;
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
  /**
   * 서버의 답을 받아 글에 반영하는 작업(사진·태그)을 실행한다.
   * 그 사이 다른 글을 열었으면 isCurrent()가 false가 되므로 답을 반영하지 않는다.
   */
  runEdit: <T>(edit: (isCurrent: () => boolean) => Promise<T>) => Promise<T>;
  /** runEdit 안에서 사진을 올린다. 그 사이 다른 글을 열었으면 null */
  uploadPhoto: (
    file: File,
    type: 'thumbnail' | 'content',
    isCurrent: () => boolean
  ) => Promise<UploadPhotoResult | null>;
  /** save는 지금 발행 상태를 유지한 채 저장하고, publish는 공개한다 */
  submitPost: (intent: 'save' | 'publish') => Promise<SubmitResult>;
};

export const selectIsDirty = (s: {
  changeCount: number;
  savedChangeCount: number;
}) => s.changeCount !== s.savedChangeCount;

/** 나가면 사라질 것이 있는지. 올리는 중인 사진과 만드는 중인 태그도 센다 */
export const selectHasUnsaved = (s: {
  changeCount: number;
  savedChangeCount: number;
  pendingEditCount: number;
}) => selectIsDirty(s) || s.pendingEditCount > 0;

const enqueueRequest = createRequestQueue();

/** 보내고 답을 기다리는 저장 */
type SendingPost = {
  content: Partial<
    Pick<
      State,
      | 'title'
      | 'content'
      | 'categoryId'
      | 'seriesId'
      | 'tagIds'
      | 'slug'
      | 'excerpt'
      | 'metaTitle'
      | 'thumbnailUrl'
    >
  >;
  /** 서버가 답했거나 응답이 끊기면 끝난다 */
  settled: Promise<unknown>;
  /** 답을 기다리는 사이 같은 글을 다시 열었으면 그 화면의 openCount */
  reopenCount: number | null;
};

/**
 * 답을 기다리는 저장을 글 번호로 찾는다. 저장하자마자 나갔다가 같은 글을 다시 열면 서버는 아직 옛 내용을
 * 주므로, 보낸 내용으로 열고 다음 요청은 앞의 저장이 끝난 뒤에 보낸다.
 */
const sendingPosts = new Map<number, SendingPost>();

/** 보낸 내용으로 다시 연 글의 changeCount. 거절될 수 있으므로 저장하지 않은 것으로 센다 */
const reopenedChangeCount = 1;

const notSentResult: SubmitResult = {
  success: false,
  error: '저장하기 전에 다른 화면으로 옮겨 저장하지 않았습니다',
};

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
  openCount: 0,
  pendingEditCount: 0,
  unplacedPhotoUrl: null,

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
  setUnplacedPhotoUrl: (unplacedPhotoUrl) => set({ unplacedPhotoUrl }),
  reset: () =>
    set((s) => ({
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
      openCount: s.openCount + 1,
      pendingEditCount: 0,
      unplacedPhotoUrl: null,
    })),
  initializePost: (data) => {
    const sending = sendingPosts.get(data.postId);
    set((s) => ({
      ...data,
      ...sending?.content,
      isGeneratingExcerpt: false,
      saveStatus: 'idle',
      lastSavedAt: null,
      changeCount: sending ? reopenedChangeCount : 0,
      savedChangeCount: 0,
      openCount: s.openCount + 1,
      pendingEditCount: 0,
      unplacedPhotoUrl: null,
    }));
    if (sending) sending.reopenCount = get().openCount;
  },
  runEdit: async (edit) => {
    const { openCount } = get();
    const isCurrent = () => get().openCount === openCount;
    set((s) => ({ pendingEditCount: s.pendingEditCount + 1 }));
    try {
      return await edit(isCurrent);
    } finally {
      if (isCurrent()) {
        set((s) => ({ pendingEditCount: s.pendingEditCount - 1 }));
      }
    }
  },
  uploadPhoto: async (file, type, isCurrent) => {
    if (!isCurrent()) return null;
    return enqueueRequest(get().openCount, async () => {
      await waitForSendingPost(get().postId);
      if (!isCurrent()) return null;
      try {
        const { uploadImage } = await import('./_services/upload-image');
        const formData = new FormData();
        formData.append('file', file);
        const result = await uploadImage(formData, get().postId, type);
        if (!isCurrent()) return null;
        if (result.error !== undefined) return { error: result.error };
        // 새 글의 첫 사진이면 서버가 만든 초안에 이어서 저장한다
        if (get().postId === null) set({ postId: result.postId });
        return { url: result.url };
      } catch {
        return isCurrent() ? { error: '업로드에 실패했습니다' } : null;
      }
    });
  },
  submitPost: async (intent) => {
    // 이미 저장이 진행 중이면 새 요청을 받지 않는다 — 자동저장과 수동 저장/발행이
    // 동시에 서버로 나가 발행 글이 임시저장으로 되돌아가는 레이스를 막는 단일 관문.
    if (get().saveStatus === 'saving') {
      return { success: false, error: '이미 저장 중입니다' };
    }
    const { openCount } = get();
    const isCurrent = () => get().openCount === openCount;
    // 첫 await 전에 잠근다 — 그 뒤에 잠그면 같은 순간의 두 호출이 모두 위 검사를 지난다
    set({ saveStatus: 'saving' });

    try {
      // 동적 import: save-post.ts는 'use server' 파일로 db/index.ts(neon 호출)를 정적 참조하면
      // DATABASE_URL 없는 Vitest 환경에서 스토어 import만으로도 크래시난다.
      const { savePost } = await import('./_services/save-post');
      await waitForPendingEdits(openCount);
      // 앞 글의 openCount로 줄을 부르면 새로 연 글의 줄이 끊긴다
      if (!isCurrent()) return notSentResult;

      return await enqueueRequest(
        openCount,
        async (): Promise<SubmitResult> => {
          await waitForSendingPost(get().postId);
          if (!isCurrent()) return notSentResult;
          const state = get();
          const changeCountAtStart = state.changeCount;
          const slug = state.slug || generateSlug(state.title);
          // 새로 만든 slug는 보내기 전에 남긴다 — 한글 제목은 부를 때마다 다른 slug가 나와, 응답이 끊긴
          // 뒤 다시 저장하면 글이 하나 더 생긴다. 제목·본문이 빈 요청은 저장될 수 없으므로 남기지 않는다
          const isSlugKept = !state.slug && !!state.title && !!state.content;
          if (isSlugKept) set({ slug });

          const content = {
            title: state.title,
            content: state.content,
            excerpt: state.excerpt,
            metaTitle: state.metaTitle,
            categoryId: state.categoryId,
            seriesId: state.seriesId,
            tagIds: state.tagIds,
            thumbnailUrl: state.thumbnailUrl,
          };
          const result = await trackSending(
            state.postId,
            // 비워 둔 slug에 자동으로 만든 값은 거절되면 버리므로, 다시 연 글에 옮기지 않는다
            isSlugKept ? content : { ...content, slug },
            () =>
              savePost({
                ...content,
                postId: state.postId,
                slug,
                unplacedPhotoUrl: state.unplacedPhotoUrl,
                intent,
              })
          );

          // 답을 기다리는 사이 다른 글을 열었다. 이 답을 반영하면 새로 연 글이 앞 글의 번호로
          // 저장돼 앞 글을 덮어쓴다
          if (!isCurrent()) {
            return result.success
              ? {
                  success: true,
                  slug,
                  isCurrent: false,
                  status: result.status,
                  changedStatus: null,
                }
              : {
                  success: false,
                  error: `"${state.title}" 글을 저장하지 못했습니다: ${result.error}`,
                };
          }

          if (result.success) {
            set({
              postId: result.postId,
              status: result.status,
              publishedAt: result.publishedAt,
              savedChangeCount: changeCountAtStart,
              saveStatus: 'saved',
              lastSavedAt: new Date(),
            });
            const isChanged =
              intent === 'save' && result.status !== state.status;
            return {
              success: true,
              slug,
              isCurrent: true,
              status: result.status,
              changedStatus: isChanged ? result.status : null,
            };
          }

          // 저장되지 않았다는 답을 받았으므로, 다음 저장은 고친 제목으로 slug를 다시 만든다. 시각으로 만든
          // slug는 다른 글과 겹칠 일이 없으므로, 발행이 거절됐다면 브라우저가 스스로 다시 보낸 요청일 수
          // 있다. 그때 비우면 다음 발행에서 공개 글이 하나 더 생긴다
          const isMaybePublished =
            intent === 'publish' && /^post-\d{13}$/.test(slug);
          const shouldClearSlug =
            isSlugKept && !isMaybePublished && get().slug === slug;
          if (shouldClearSlug) set({ slug: '' });
          set({ saveStatus: 'error' });
          return { success: false, error: result.error };
        }
      );
    } catch {
      // 연결 끊김·서버 오류·새 배포처럼 응답을 받지 못한 경우. 잠근 채 두면 다시 저장할 수 없다.
      // 서버에는 저장됐을 수 있으므로 실패했다고 단정하지 않는다
      if (isCurrent()) set({ saveStatus: 'error' });
      return {
        success: false,
        error:
          '응답을 받지 못했습니다. 저장됐을 수 있으니 글 목록에서 확인해 주세요',
      };
    }
  },
}));

/** 저장을 보내고, 답이 올 때까지 보낸 내용을 sendingPosts에 둔다. */
async function trackSending(
  postId: number | null,
  content: SendingPost['content'],
  send: () => ReturnType<typeof savePost>
) {
  // 새 글은 저장이 끝나야 번호가 생겨, 그 전에는 다시 열 수 없다
  if (postId === null) return send();

  let settle = () => {};
  const settled = new Promise<void>((resolve) => (settle = resolve));
  const sending: SendingPost = { content, settled, reopenCount: null };
  sendingPosts.set(postId, sending);
  try {
    const result = await send();
    if (
      result.success &&
      useNewPostStore.getState().openCount === sending.reopenCount
    ) {
      useNewPostStore.setState({
        status: result.status,
        publishedAt: result.publishedAt,
        savedChangeCount: reopenedChangeCount,
      });
    }
    return result;
  } finally {
    sendingPosts.delete(postId);
    settle();
  }
}

/**
 * 같은 글의 앞선 저장이 끝날 때까지 기다린다. 화면을 옮긴 뒤의 요청은 앞의 요청과 동시에 나가므로,
 * 기다리지 않으면 서버가 옛 내용을 나중에 받아 새 내용을 덮는다.
 */
async function waitForSendingPost(postId: number | null) {
  if (postId !== null) await sendingPosts.get(postId)?.settled;
}

/** 진행 중인 사진·태그 작업이 글에 반영되거나 다른 글을 열 때까지 기다린다. */
function waitForPendingEdits(openCount: number): Promise<void> {
  const isSettled = (s: State) =>
    s.pendingEditCount === 0 || s.openCount !== openCount;
  if (isSettled(useNewPostStore.getState())) return Promise.resolve();

  return new Promise((resolve) => {
    const unsubscribe = useNewPostStore.subscribe((s) => {
      if (!isSettled(s)) return;
      unsubscribe();
      resolve();
    });
  });
}
