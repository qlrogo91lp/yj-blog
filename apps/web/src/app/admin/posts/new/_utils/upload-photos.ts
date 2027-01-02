import type { Editor } from '@tiptap/core';
import { Fragment, Slice } from '@tiptap/pm/model';
import { NodeSelection, Selection, type Transaction } from '@tiptap/pm/state';
import { dropPoint } from '@tiptap/pm/transform';
import { toast } from 'sonner';
import { useNewPostStore } from '../_store';
import { compressImage, getUploadSize } from './compress-image';
import type { GalleryImage } from './gallery-extension';
import { isPhotoFile, openPhoto } from './open-photo';
import type { Photo } from './photo-state';
import { createRequestQueue } from './request-queue';
import { collectPhotoIds, toSavedHtml } from './to-saved-html';

const maxFileBytes = 10 * 1024 * 1024;
const uploadedNoticeMs = 1000;
const defaultUploadError = '업로드에 실패했습니다';

/** 서버가 사진의 순번을 정하므로 여러 번 나눠 넣어도 한 장씩 올린다 */
const enqueueUpload = createRequestQueue();

const store = () => useNewPostStore.getState();

/** 편집기의 본문을 store에 옮긴다. 본문이 바뀌거나 사진이 다 올라갔을 때 부른다 */
export function syncContent(editor: Editor) {
  const { doc } = editor.state;
  store().setPhotoIds(collectPhotoIds(doc));
  store().setContent(toSavedHtml(doc, store().photos));
}

/**
 * 사진을 본문에 넣고 올린다. 붙여넣기, 끌어 놓기, 이미지·갤러리 버튼이 모두 이것을 쓴다.
 * dropPos를 주면 고른 자리 대신 거기에 넣는다.
 */
export function insertPhotos(editor: Editor, files: File[], dropPos?: number) {
  const target = trackRange(editor, dropPos);
  // 본문에 들어가 다 올라갈 때까지 하나의 작업으로 묶는다. 그 사이의 저장은 이 작업을 기다린다
  void store().runEdit(async (isCurrent) => {
    const photos = await openPhotos(files);
    const range = target.stop();
    if (!isCurrent() || editor.isDestroyed) {
      photos.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl));
      return;
    }
    if (photos.length === 0) return;

    const entries = photos.map(
      (photo) => [crypto.randomUUID(), photo] as const
    );
    const ids = entries.map(([id]) => id);
    store().addPhotos(Object.fromEntries(entries));
    store().startPhotos(ids);
    insertNode(editor, entries, range, dropPos !== undefined);
    requestAnimationFrame(() => scrollToPhoto(editor, ids[0]));
    await uploadAll(editor, ids, isCurrent);
  });
}

/** 올리지 못한 사진을 다시 올린다 */
export function retryPhoto(editor: Editor, id: string) {
  store().startPhotos([id]);
  void store().runEdit((isCurrent) => uploadAll(editor, [id], isCurrent));
}

/** 사진이 화면 밖에 있으면 보이는 곳까지 옮긴다. 묶음이면 옆으로도 넘긴다 */
export function scrollToPhoto(editor: Editor, id: string) {
  if (editor.isDestroyed) return;
  const photo = editor.view.dom.querySelector(`[data-photo-id="${id}"]`);
  photo?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return photo;
}

/** 본문에 포커스를 준다. 사진을 고른 채면 이어 친 글자가 사진을 지우므로 커서를 사진 뒤로 옮긴다 */
export function focusEditor({ state, view }: Editor) {
  if (state.selection instanceof NodeSelection) {
    const after = Selection.findFrom(state.selection.$to, 1, true);
    if (after) view.dispatch(state.tr.setSelection(after));
  }
  view.focus();
}

/** 넣을 수 있는 사진만 연다. 뺀 사진은 알린다 */
async function openPhotos(files: File[]): Promise<Photo[]> {
  const images = files.filter(isPhotoFile);
  const withinLimit = images.filter((file) => file.size <= maxFileBytes);
  const tooLargeCount = images.length - withinLimit.length;
  if (tooLargeCount > 0) {
    toast.error(`${tooLargeCount}장이 10MB를 넘어 제외됐습니다`);
  }

  const opened = await Promise.all(
    withinLimit.map(async (file): Promise<Photo | null> => {
      const photo = await openPhoto(file);
      return (
        photo && {
          file,
          previewUrl: photo.previewUrl,
          ...getUploadSize(file, photo),
          status: 'waiting',
          url: null,
          isRemoteReady: false,
          isJustUploaded: false,
        }
      );
    })
  );
  const photos = opened.filter((photo) => photo !== null);
  const unopenedCount = opened.length - photos.length;
  if (unopenedCount > 0) {
    toast.error(
      opened.length === 1
        ? '열 수 없는 사진이라 넣지 않았습니다. JPG나 PNG로 바꿔 주세요.'
        : `열 수 없는 사진 ${unopenedCount}장은 넣지 않았습니다. JPG나 PNG로 바꿔 주세요.`
    );
  }
  return photos;
}

/** 사진을 읽는 사이 본문이 바뀌어도 처음 고른 자리를 따라간다 */
function trackRange(editor: Editor, pos?: number) {
  const { selection } = editor.state;
  let from = pos ?? selection.from;
  let to = pos ?? selection.to;

  const handleTransaction = ({
    transaction,
    appendedTransactions,
  }: {
    transaction: Transaction;
    appendedTransactions: Transaction[];
  }) => {
    for (const { mapping } of [transaction, ...appendedTransactions]) {
      from = mapping.map(from, -1);
      to = Math.max(from, mapping.map(to, -1));
    }
  };
  editor.on('transaction', handleTransaction);
  return {
    stop: () => {
      editor.off('transaction', handleTransaction);
      return { from, to };
    },
  };
}

function insertNode(
  editor: Editor,
  entries: (readonly [string, Photo])[],
  range: { from: number; to: number },
  isDrop: boolean
) {
  const [firstId] = entries[0];
  const node =
    entries.length === 1
      ? { type: 'image', attrs: { uploadId: firstId } }
      : {
          type: 'gallery',
          attrs: {
            images: entries.map(
              ([uploadId, { width, height }]): GalleryImage => ({
                src: '',
                alt: '',
                caption: '',
                width,
                height,
                uploadId,
              })
            ),
          },
        };

  editor
    .chain()
    .command(({ tr, commands }) => {
      const { doc } = tr;
      const $pos = doc.resolve(range.from);
      const isEmptyLine = $pos.parent.isTextblock && !$pos.parent.childCount;
      // 글 중간에 놓으면 문단을 쪼개지 않고 가까운 문단 사이에 넣는다. 본문 안에서 옮길 때와 같다
      const slice = new Slice(
        Fragment.from(editor.schema.nodeFromJSON(node)),
        0,
        0
      );
      const target =
        isDrop && !isEmptyLine
          ? (dropPoint(doc, range.from, slice) ?? range.from)
          : range;
      return commands.insertContentAt(target, node, { updateSelection: false });
    })
    .command(({ tr }) => {
      // 사진을 고른 채 두면 캡션 칸이 떴다가 사라지면서 아래 글이 움직인다
      placeCursorAfter(tr, firstId);
      return true;
    })
    .run();
  editor.view.focus();
}

function placeCursorAfter(tr: Transaction, uploadId: string) {
  let end: number | null = null;
  tr.doc.descendants((node, pos) => {
    if (end !== null) return false;
    const images: GalleryImage[] = node.attrs.images ?? [];
    const isTarget =
      node.attrs.uploadId === uploadId ||
      images.some((image) => image.uploadId === uploadId);
    if (isTarget) end = pos + node.nodeSize;
  });
  if (end === null) return;

  const $end = tr.doc.resolve(end);
  const paragraph = tr.doc.type.schema.nodes.paragraph;
  if (
    // 인용문·목록·표 칸 끝이면 커서가 그 밖으로 나가지 않게 빈 줄을 만든다
    !$end.nodeAfter &&
    $end.parent.canReplaceWith($end.index(), $end.index(), paragraph)
  ) {
    tr.insert(end, paragraph.create());
  }
  const selection = Selection.findFrom(tr.doc.resolve(end), 1, true);
  if (selection) tr.setSelection(selection);
}

async function uploadAll(
  editor: Editor,
  ids: string[],
  isCurrent: () => boolean
) {
  const { openCount } = store();
  await Promise.all(
    ids.map((id) =>
      enqueueUpload(openCount, () => uploadOne(editor, id, isCurrent))
    )
  );
}

async function uploadOne(editor: Editor, id: string, isCurrent: () => boolean) {
  if (!isCurrent()) return;
  const { file, status } = store().photos[id];
  if (status !== 'waiting') return;
  // 차례가 오기 전에 지웠다. 되돌리면 "다시 시도"가 보인다
  if (!file || !store().photoIds.includes(id)) {
    store().patchPhoto(id, { status: 'failed' });
    return;
  }

  store().patchPhoto(id, { status: 'uploading' });
  const compressed = await compressImage(file).catch(() => null);
  const result = compressed
    ? await store().uploadPhoto(compressed, isCurrent)
    : { error: defaultUploadError };
  if (!result || !isCurrent() || editor.isDestroyed) return;

  if ('error' in result) {
    store().patchPhoto(id, { status: 'failed' });
    // 답이 없으면 뒤의 사진도 그럴 것이다. 장마다 기다리면 그동안 저장과 발행이 멈춘다
    if (result.isNoAnswer) failWaitingPhotos();
    // 로그인이 풀린 것처럼 다시 시도해도 안 되는 까닭은 알려 준다
    if (result.error !== defaultUploadError) toast.error(result.error);
    return;
  }

  store().patchPhoto(id, {
    status: 'uploaded',
    url: result.url,
    file: null,
    isJustUploaded: true,
  });
  // 본문의 노드는 그대로 두고 저장할 내용만 바꾼다. 노드를 바꾸면 되돌리기가 올리는 중으로 돌아간다
  syncContent(editor);
  setTimeout(
    () => store().patchPhoto(id, { isJustUploaded: false }),
    uploadedNoticeMs
  );
  showRemote(id, result.url);
}

function failWaitingPhotos() {
  for (const [id, { status }] of Object.entries(store().photos)) {
    if (status === 'waiting') store().patchPhoto(id, { status: 'failed' });
  }
}

/** 올라간 사진을 다 받으면 임시 주소 대신 보여 준다. 받지 못하면 붙여넣은 사진을 계속 보여 준다 */
function showRemote(id: string, url: string) {
  const image = new Image();
  image.onload = () => {
    const previewUrl = store().photos[id]?.previewUrl;
    if (!previewUrl) return;
    store().patchPhoto(id, { isRemoteReady: true, previewUrl: '' });
    URL.revokeObjectURL(previewUrl);
  };
  image.src = url;
}
