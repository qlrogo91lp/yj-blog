import { create } from 'zustand';
import { getContentKey } from '@/lib/content-key';
import type { PostLocale } from '@/lib/post-locale';
import { generateSlug } from '@/lib/slugify';
import type { EnglishDraft } from '@/types';
import {
  type Photo,
  type PhotoState,
  emptyPhotoState,
  revokePhotos,
  selectFailedPhotoCount,
  selectFailedPhotoIds,
  toPhotoBatch,
} from './_utils/photo-state';
import { createRequestQueue } from './_utils/request-queue';
import { sendPhoto } from './_utils/send-photo';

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
  | {
      success: false;
      error: string;
      /** 영어판이 다른 곳에서 바뀌어, 어느 글을 남길지 골라야 하는지 */
      isConflict?: true;
      /** 발행을 확인한 뒤 올리지 못한 사진이 생겨, 빼고 발행할지 다시 물어야 하는지 */
      isPhotoMissing?: true;
    };

type UploadPhotoResult =
  | { url: string }
  | {
      error: string;
      /** 제한 시간이 지나도록 답이 없어 끊었는지 */
      isNoAnswer?: true;
    };

type ManageResult =
  | { success: true }
  | {
      success: false;
      error: string;
      /** 다른 곳에서 바뀌어 지우지 않았을 때, 지금 저장돼 있는 영어판 */
      conflict?: EnglishDraft;
    };

/** 영어판을 고칠 때만 쓰는 값 */
type EnglishState = {
  /** 저장된 영어판이 있는지. 없으면 첫 저장이 새로 만든다 */
  isSaved: boolean;
  /** 이 화면이 아는 영어판의 표시. 여기에 없는 내용은 서버가 덮어쓰지 않는다 */
  seen: string[];
  /** 저장하지 못했을 때 서버에 저장돼 있던 다른 내용. 고를 때까지 자동 저장을 멈춘다 */
  conflict: EnglishDraft | null;
  isConflictOpen: boolean;
};

type State = PhotoState & {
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
  /** 마지막 저장이 실패한 까닭. 자동 저장의 실패도 화면에 남긴다 */
  saveError: string | null;
  lastSavedAt: Date | null;
  changeCount: number;
  savedChangeCount: number;
  /** 화면에 글을 새로 열 때마다 늘어난다. 늦게 온 답이 지금 글의 것인지 확인하는 데 쓴다 */
  openCount: number;
  /** 답을 기다리는 사진·태그 작업 수. 저장은 이 작업이 글에 반영된 뒤 내용을 읽는다 */
  pendingEditCount: number;
  /** 한국어판을 고치는 중이면 null */
  english: EnglishState | null;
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
    /** 영어판을 열 때만 준다 */
    english?: Pick<EnglishState, 'isSaved' | 'seen'>;
  }) => void;
  /**
   * 서버의 답을 받아 글에 반영하는 작업(사진·태그)을 실행한다.
   * 그 사이 다른 글을 열었으면 isCurrent()가 false가 되므로 답을 반영하지 않는다.
   */
  runEdit: <T>(edit: (isCurrent: () => boolean) => Promise<T>) => Promise<T>;
  /** runEdit 안에서 사진을 올린다. 그 사이 다른 글을 열었으면 null */
  uploadPhoto: (
    file: File,
    isCurrent: () => boolean
  ) => Promise<UploadPhotoResult | null>;
  /** 본문에 넣을 사진을 둔다. 다른 글을 열면 비우고 임시 주소를 해제한다 */
  addPhotos: (photos: Record<string, Photo>) => void;
  patchPhoto: (id: string, patch: Partial<Photo>) => void;
  /** 사진을 올릴 차례를 기다리게 한다 */
  startPhotos: (ids: string[]) => void;
  setPhotoIds: (ids: string[]) => void;
  /** save는 지금 발행 상태를 유지한 채 저장하고, publish는 공개한다 */
  /** isManual은 직접 누른 저장. 공개된 글이면 서버가 안 쓰는 사진을 지우므로 자동 저장에는 주지 않는다 */
  submitPost: (
    intent: 'save' | 'publish',
    options?: { isManual: boolean }
  ) => Promise<SubmitResult>;
  /** 어느 글을 남길지 고르는 창을 열고 닫는다. 닫아도 두 글은 그대로다 */
  openConflict: () => void;
  closeConflict: () => void;
  /** 이 화면에서 쓴 내용을 버리고 저장돼 있는 영어판을 연다 */
  openSavedDraft: () => void;
  /** 저장돼 있는 영어판을 이 화면의 내용으로 바꾼다. 발행을 누른 뒤였어도 저장만 한다 */
  keepMyDraft: () => Promise<SubmitResult>;
  revertToDraft: () => Promise<ManageResult>;
  removeEnglish: () => Promise<ManageResult>;
};

export const selectLocale = (s: { english: object | null }): PostLocale =>
  s.english ? 'en' : 'ko';

export const selectIsDirty = (s: {
  changeCount: number;
  savedChangeCount: number;
}) => s.changeCount !== s.savedChangeCount;

/** 나가면 사라질 것이 있는지. 올리는 중이거나 올리지 못한 사진과 만드는 중인 태그도 센다 */
export const selectHasUnsaved = (
  s: {
    changeCount: number;
    savedChangeCount: number;
    pendingEditCount: number;
  } & Pick<PhotoState, 'photos' | 'photoIds'>
) =>
  selectIsDirty(s) || s.pendingEditCount > 0 || selectFailedPhotoCount(s) > 0;

const enqueueRequest = createRequestQueue();

type PostContent = Pick<
  State,
  | 'title'
  | 'content'
  | 'categoryId'
  | 'seriesId'
  | 'tagIds'
  | 'excerpt'
  | 'metaTitle'
  | 'thumbnailUrl'
>;

type SaveResult =
  | {
      success: true;
      postId: number;
      status: PostStatus;
      publishedAt: Date | null;
      /** 영어판을 저장했을 때만 온다 */
      slug?: string;
      seen?: string[];
    }
  | { success: false; error: string; conflict?: EnglishDraft };

/** 보내고 답을 기다리는 저장 */
type SendingPost = {
  content: Partial<PostContent & Pick<State, 'slug'>>;
  /** 영어판을 보낸 화면이 알던 표시와 보낸 내용의 표시 */
  seen: string[];
  /** 서버가 답했거나 응답이 끊기면 끝난다 */
  settled: Promise<unknown>;
  /** 답을 기다리는 사이 같은 글을 다시 열었으면 그 화면의 openCount */
  reopenCount: number | null;
};

/**
 * 답을 기다리는 저장을 언어판과 글 번호로 찾는다. 저장하자마자 나갔다가 같은 글을 다시 열면 서버는 아직 옛
 * 내용을 주므로, 보낸 내용으로 열고 다음 요청은 앞의 저장이 끝난 뒤에 보낸다.
 */
const sendingPosts = new Map<string, SendingPost>();
const getSendingKey = (locale: PostLocale, postId: number) =>
  `${locale}:${postId}`;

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
  saveError: null,
  lastSavedAt: null,
  changeCount: 0,
  savedChangeCount: 0,
  openCount: 0,
  pendingEditCount: 0,
  english: null,
  ...emptyPhotoState,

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
  reset: () => {
    revokePhotos(get().photos);
    set((s) => ({
      ...emptyPhotoState,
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
      saveError: null,
      lastSavedAt: null,
      changeCount: 0,
      savedChangeCount: 0,
      openCount: s.openCount + 1,
      pendingEditCount: 0,
      english: null,
    }));
  },
  initializePost: ({ english, ...data }) => {
    revokePhotos(get().photos);
    const sending = sendingPosts.get(
      getSendingKey(english ? 'en' : 'ko', data.postId)
    );
    set((s) => ({
      ...emptyPhotoState,
      ...data,
      ...sending?.content,
      english: english
        ? {
            ...english,
            // 보낸 내용으로 열 때 서버가 새로 준 표시를 쓰면, 이 화면에 보이지 않은 다른 곳의 내용까지
            // 아는 것이 되어 다음 저장이 묻지 않고 덮어쓴다
            seen: sending?.seen ?? english.seen,
            conflict: null,
            isConflictOpen: false,
          }
        : null,
      isGeneratingExcerpt: false,
      saveStatus: 'idle',
      saveError: null,
      lastSavedAt: null,
      changeCount: sending ? reopenedChangeCount : 0,
      savedChangeCount: 0,
      openCount: s.openCount + 1,
      pendingEditCount: 0,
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
  uploadPhoto: async (file, isCurrent) => {
    if (!isCurrent()) return null;
    return enqueueRequest(get().openCount, async () => {
      await waitForSendingPost(get());
      if (!isCurrent()) return null;
      try {
        const result = await sendPhoto(file, get().postId);
        if (!isCurrent()) return null;
        if ('error' in result) return { error: result.error };
        // 새 글의 첫 사진이면 서버가 만든 초안에 이어서 저장한다
        if (get().postId === null) set({ postId: result.postId });
        return { url: result.url };
      } catch (error) {
        if (!isCurrent()) return null;
        const isNoAnswer =
          error instanceof DOMException && error.name === 'AbortError';
        return {
          error: '업로드에 실패했습니다',
          ...(isNoAnswer && { isNoAnswer }),
        };
      }
    });
  },
  addPhotos: (photos) => set((s) => ({ photos: { ...s.photos, ...photos } })),
  patchPhoto: (id, patch) =>
    // 다른 글을 연 뒤에 온 답이면 그 사진은 이미 없다
    set((s) =>
      s.photos[id]
        ? { photos: { ...s.photos, [id]: { ...s.photos[id], ...patch } } }
        : s
    ),
  startPhotos: (ids) => {
    set((s) => ({ photoBatch: toPhotoBatch(s, ids) }));
    ids.forEach((id) => get().patchPhoto(id, { status: 'waiting' }));
  },
  setPhotoIds: (photoIds) => set({ photoIds }),
  submitPost: async (intent, { isManual } = { isManual: false }) => {
    // 이미 저장이 진행 중이면 새 요청을 받지 않는다 — 자동저장과 수동 저장/발행이
    // 동시에 서버로 나가 발행 글이 임시저장으로 되돌아가는 레이스를 막는 단일 관문.
    if (get().saveStatus === 'saving') {
      return { success: false, error: '이미 저장 중입니다' };
    }
    const { openCount, saveStatus: previousStatus } = get();
    const isCurrent = () => get().openCount === openCount;
    /** 빠진다고 이미 알린 사진 */
    const knownFailedIds = selectFailedPhotoIds(get());
    // 첫 await 전에 잠근다 — 그 뒤에 잠그면 같은 순간의 두 호출이 모두 위 검사를 지난다
    set({ saveStatus: 'saving', saveError: null });

    try {
      const send = await loadSender(selectLocale(get()));
      await waitForPendingEdits(openCount);
      // 앞 글의 openCount로 줄을 부르면 새로 연 글의 줄이 끊긴다
      if (!isCurrent()) return notSentResult;

      // 확인한 뒤에 빠진 사진이 생겼으면 그대로 공개하지 않는다
      const isPhotoMissing = selectFailedPhotoIds(get()).some(
        (id) => !knownFailedIds.includes(id)
      );
      if (intent === 'publish' && isPhotoMissing) {
        set({ saveStatus: previousStatus });
        return {
          success: false,
          error: '올리지 못한 사진이 있어 발행을 멈췄습니다',
          isPhotoMissing,
        };
      }

      return await enqueueRequest(
        openCount,
        async (): Promise<SubmitResult> => {
          await waitForSendingPost(get());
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
            state,
            // 비워 둔 slug에 자동으로 만든 값은 거절되면 버리므로, 다시 연 글에 옮기지 않는다
            isSlugKept ? content : { ...content, slug },
            () => send(state, { ...content, slug }, intent, isManual)
          );

          // 답을 기다리는 사이 다른 글을 열었다. 이 답을 반영하면 새로 연 글이 앞 글의 번호로
          // 저장돼 앞 글을 덮어쓴다
          if (!isCurrent()) {
            return result.success
              ? {
                  success: true,
                  slug: result.slug ?? slug,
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
              ...toSavedState(result),
              postId: result.postId,
              savedChangeCount: changeCountAtStart,
              saveStatus: 'saved',
              lastSavedAt: new Date(),
            });
            const isChanged =
              intent === 'save' && result.status !== state.status;
            return {
              success: true,
              slug: result.slug ?? slug,
              isCurrent: true,
              status: result.status,
              changedStatus: isChanged ? result.status : null,
            };
          }

          // 저장되지 않았다는 답을 받았으므로, 다음 저장은 고친 제목으로 slug를 다시 만든다. 시각으로 만든
          // slug는 다른 글과 겹칠 일이 없으므로, 거절됐다면 브라우저가 스스로 다시 보낸 요청이고 앞의 요청은
          // 저장됐을 수 있다. 그때 비우면 다음 저장에서 글이 하나 더 생긴다
          const isMaybeSaved = /^post-\d{13}$/.test(slug);
          const shouldClearSlug =
            isSlugKept && !isMaybeSaved && get().slug === slug;
          if (shouldClearSlug) set({ slug: '' });
          set({ saveStatus: 'error', saveError: result.error });
          const { conflict } = result;
          if (conflict) {
            set((s) => ({ english: s.english && { ...s.english, conflict } }));
            return { success: false, error: result.error, isConflict: true };
          }
          return { success: false, error: result.error };
        }
      );
    } catch {
      // 연결 끊김·서버 오류·새 배포처럼 응답을 받지 못한 경우. 잠근 채 두면 다시 저장할 수 없다.
      // 서버에는 저장됐을 수 있으므로 실패했다고 단정하지 않는다
      const error =
        '응답을 받지 못했습니다. 저장됐을 수 있으니 글 목록에서 확인해 주세요';
      if (isCurrent()) set({ saveStatus: 'error', saveError: error });
      return { success: false, error };
    }
  },
  openConflict: () =>
    set((s) => ({
      english: s.english && { ...s.english, isConflictOpen: true },
    })),
  closeConflict: () =>
    set((s) => ({
      english: s.english && { ...s.english, isConflictOpen: false },
    })),
  openSavedDraft: () => {
    const { postId, slug, categoryId, seriesId, thumbnailUrl, english } = get();
    if (postId === null || !english?.conflict) return;
    const { title, content, excerpt, metaTitle, tagIds, status, publishedAt } =
      english.conflict;
    get().initializePost({
      postId,
      slug,
      categoryId,
      seriesId,
      thumbnailUrl,
      title,
      content,
      excerpt,
      metaTitle,
      tagIds,
      status,
      publishedAt,
      english: { isSaved: true, seen: english.conflict.seen },
    });
  },
  keepMyDraft: () => {
    set((s) => ({
      english: s.english?.conflict
        ? {
            isSaved: true,
            seen: [...s.english.seen, ...s.english.conflict.seen],
            conflict: null,
            isConflictOpen: false,
          }
        : s.english,
    }));
    return get().submitPost('save', { isManual: true });
  },
  revertToDraft: () =>
    manageEnglish(async (postId) => {
      const { editTranslationStatus } =
        await import('../_services/edit-translation-status');
      const result = await editTranslationStatus(postId, 'draft');
      if (!result.success) return { result };
      // 버전은 바뀌어도 내용이 같아 seen은 그대로 둔다. 새 버전을 더하면 그 사이 다른 곳에서 바뀐 내용까지
      // 아는 것이 되어 다음 저장이 덮어쓴다
      const { status, publishedAt } = result;
      return {
        result: { success: true },
        toState: () => ({ status, publishedAt }),
      };
    }),
  removeEnglish: () =>
    manageEnglish(async (postId) => {
      const { removeTranslation } =
        await import('../_services/remove-translation');
      return {
        result: await removeTranslation(postId, get().english?.seen ?? []),
        // 남은 내용을 저장하지 않은 것으로 세면 나가기 전에 묻거나 다시 저장한다
        toState: ({ changeCount }) => ({
          savedChangeCount: changeCount,
          status: 'draft',
          publishedAt: null,
          english: {
            isSaved: false,
            seen: [],
            conflict: null,
            isConflictOpen: false,
          },
        }),
      };
    }),
}));

/**
 * 영어판의 상태를 바꾸거나 지운다. 저장과 같은 잠금과 줄을 써서, 먼저 보낸 저장의 답이 나중에 와 상태를
 * 되돌리거나 지운 영어판을 저장하려는 일이 없게 한다.
 */
async function manageEnglish(
  request: (postId: number) => Promise<{
    result: ManageResult;
    /** 성공했을 때 반영할 값 */
    toState?: (state: State) => Partial<State>;
  }>
): Promise<ManageResult> {
  const { getState: get, setState: set } = useNewPostStore;
  const { postId, saveStatus, openCount } = get();
  if (postId === null) return { success: false, error: '저장된 글이 없습니다' };
  if (saveStatus === 'saving') {
    return { success: false, error: '이미 저장 중입니다' };
  }

  const isCurrent = () => get().openCount === openCount;
  set({ saveStatus: 'saving' });
  try {
    return await enqueueRequest(openCount, async () => {
      await waitForSendingPost(get());
      const { result, toState } = await request(postId);
      if (!isCurrent()) return result;
      if (result.success) {
        if (toState) set(toState(get()));
      } else if (result.conflict) {
        const { conflict, error } = result;
        set((s) => ({
          saveError: error,
          english: s.english && { ...s.english, conflict },
        }));
      }
      return result;
    });
  } catch {
    return {
      success: false,
      error:
        '응답을 받지 못했습니다. 바뀌었을 수 있으니 새로 고침해 확인해 주세요',
    };
  } finally {
    if (isCurrent()) set({ saveStatus });
  }
}

type SendPost = (
  state: State,
  content: PostContent & Pick<State, 'slug'>,
  intent: 'save' | 'publish',
  isManual: boolean
) => Promise<SaveResult>;

/**
 * 언어판에 맞는 저장을 불러온다.
 *
 * 동적 import: 'use server' 파일이 db/index.ts(neon 호출)를 정적 참조하므로, 정적으로 부르면
 * DATABASE_URL 없는 Vitest 환경에서 스토어 import만으로도 크래시난다.
 */
async function loadSender(locale: PostLocale): Promise<SendPost> {
  if (locale === 'ko') {
    const { savePost } = await import('./_services/save-post');
    return ({ postId }, content, intent, isManual) =>
      savePost({ ...content, postId, intent, isManual });
  }

  const { saveTranslation } = await import('./_services/save-translation');
  return async ({ postId, english }, content, intent, isManual) => {
    if (postId === null || !english) throw new Error('영어판이 아닙니다');
    const { title, content: body, excerpt, metaTitle, tagIds } = content;
    const values = { title, content: body, excerpt, metaTitle, tagIds };
    try {
      return await saveTranslation({
        ...values,
        postId,
        isSaved: english.isSaved,
        seen: english.seen,
        intent,
        isManual,
      });
    } catch (error) {
      // 저장됐을 수도 있다. 다음 저장이 이 내용을 다른 곳에서 바뀐 것으로 보지 않게 한다
      useNewPostStore.setState((s) =>
        s.postId === postId && s.english
          ? {
              english: {
                ...s.english,
                seen: [...s.english.seen, getContentKey(values)],
              },
            }
          : {}
      );
      throw error;
    }
  };
}

/** 저장된 뒤 화면에 반영할 값 */
function toSavedState(
  result: Extract<SaveResult, { success: true }>
): Partial<State> {
  const { status, publishedAt, slug, seen } = result;
  if (slug === undefined || !seen) return { status, publishedAt };
  return {
    status,
    publishedAt,
    slug,
    english: { isSaved: true, seen, conflict: null, isConflictOpen: false },
  };
}

/** 저장을 보내고, 답이 올 때까지 보낸 내용을 sendingPosts에 둔다. */
async function trackSending(
  state: State,
  content: SendingPost['content'],
  send: () => Promise<SaveResult>
) {
  const { postId } = state;
  // 새 글은 저장이 끝나야 번호가 생겨, 그 전에는 다시 열 수 없다
  if (postId === null) return send();

  let settle = () => {};
  const settled = new Promise<void>((resolve) => (settle = resolve));
  const sending: SendingPost = {
    content,
    seen: state.english ? [...state.english.seen, getContentKey(state)] : [],
    settled,
    reopenCount: null,
  };
  const key = getSendingKey(selectLocale(state), postId);
  sendingPosts.set(key, sending);
  try {
    const result = await send();
    if (
      result.success &&
      useNewPostStore.getState().openCount === sending.reopenCount
    ) {
      useNewPostStore.setState({
        ...toSavedState(result),
        savedChangeCount: reopenedChangeCount,
      });
    }
    return result;
  } finally {
    sendingPosts.delete(key);
    settle();
  }
}

/**
 * 같은 글의 앞선 저장이 끝날 때까지 기다린다. 화면을 옮긴 뒤의 요청은 앞의 요청과 동시에 나가므로,
 * 기다리지 않으면 서버가 옛 내용을 나중에 받아 새 내용을 덮는다.
 */
async function waitForSendingPost(state: State) {
  if (state.postId === null) return;
  const key = getSendingKey(selectLocale(state), state.postId);
  await sendingPosts.get(key)?.settled;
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
