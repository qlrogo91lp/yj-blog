import type { GalleryImage } from './gallery-extension';

/** 이 화면에서 넣은 사진. 본문에는 uploadId만 적고 나머지는 여기에 둔다 */
export type Photo = {
  /** 다 올라가면 null */
  file: File | null;
  /** 화면에만 쓰는 임시 주소(blob:). 본문에 넣지 않는다 */
  previewUrl: string;
  /** 올라갈 사진의 크기. 알 수 없으면 0 */
  width: number;
  height: number;
  status: 'waiting' | 'uploading' | 'uploaded' | 'failed';
  /** 올라간 주소 */
  url: string | null;
  /** 올라간 사진을 다 받아, 임시 주소 없이 보여 줄 수 있는지 */
  isRemoteReady: boolean;
  /** "올렸습니다"를 보여 주는 동안 */
  isJustUploaded: boolean;
};

export type Photos = Record<string, Photo>;

export type PhotoState = {
  photos: Photos;
  /** 지금 본문에 있는 사진. 지웠다가 되돌릴 수 있어 photos에서는 빼지 않는다 */
  photoIds: string[];
  /** "2/4"를 셀 때 함께 세는 사진. 올리는 것이 없을 때 새로 넣으면 다시 센다 */
  photoBatch: string[];
};

export const emptyPhotoState: PhotoState = {
  photos: {},
  photoIds: [],
  photoBatch: [],
};

const isActive = (photo: Photo) =>
  photo.status === 'waiting' || photo.status === 'uploading';

/** 올리는 사진이 없으면 null, 한 장이면 빈 글자, 여러 장이면 "2/4" */
export function selectPhotoProgress(s: PhotoState): string | null {
  const photos = s.photoBatch
    .filter((id) => s.photoIds.includes(id))
    .map((id) => s.photos[id]);
  const activeCount = photos.filter(isActive).length;
  if (activeCount === 0) return null;
  if (photos.length === 1) return '';
  return `${photos.length - activeCount + 1}/${photos.length}`;
}

/** 본문에 남아 있는 올리지 못한 사진. 저장하면 빠진다 */
export function selectFailedPhotoIds(
  s: Pick<PhotoState, 'photos' | 'photoIds'>
): string[] {
  return s.photoIds.filter((id) => s.photos[id]?.status === 'failed');
}

export const selectFailedPhotoCount = (
  s: Pick<PhotoState, 'photos' | 'photoIds'>
) => selectFailedPhotoIds(s).length;

/** 세는 사진에 더한다. 이미 다 끝났으면 새로 세기 시작한다 */
export function toPhotoBatch(s: PhotoState, ids: string[]): string[] {
  const isBusy = s.photoBatch.some((id) => isActive(s.photos[id]));
  return isBusy ? [...new Set([...s.photoBatch, ...ids])] : ids;
}

export function revokePhotos(photos: Photos) {
  for (const { previewUrl } of Object.values(photos)) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }
}

type PhotoAttrs = Pick<GalleryImage, 'uploadId'> & { src?: string | null };

/** 저장할 수 있는 사진 주소. 아직 올라가지 않았으면 null */
export function getPhotoSrc(attrs: PhotoAttrs, photos: Photos): string | null {
  const uploaded = attrs.uploadId ? photos[attrs.uploadId]?.url : null;
  return uploaded ?? (attrs.src || null);
}
