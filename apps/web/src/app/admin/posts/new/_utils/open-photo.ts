/** 형식을 알려 주지 않는 브라우저도 있어 HEIC는 이름으로도 가린다 */
export function isHeic(file: File): boolean {
  return (
    /^image\/hei[cf]/.test(file.type) ||
    (!file.type && /\.hei[cf]$/i.test(file.name))
  );
}

export function isPhotoFile(file: File): boolean {
  return file.type.startsWith('image/') || isHeic(file);
}

export type OpenedPhoto = {
  /** 화면에 바로 보여 줄 임시 주소. 다 쓰면 URL.revokeObjectURL로 해제한다 */
  previewUrl: string;
  /** 원본의 픽셀 크기. 크기가 적혀 있지 않은 SVG는 0일 수 있다 */
  width: number;
  height: number;
};

/** 사진을 브라우저가 열 수 있는지 보고 크기를 읽는다. 열 수 없으면 null */
export function openPhoto(file: File): Promise<OpenedPhoto | null> {
  return new Promise((resolve) => {
    const previewUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () =>
      resolve({
        previewUrl,
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
    image.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      resolve(null);
    };
    image.src = previewUrl;
  });
}
