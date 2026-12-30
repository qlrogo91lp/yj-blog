'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ImagePlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '@/components/ui/button';
import { useNewPostStore } from '../_store';
import { compressImage } from '../_utils/compress-image';

const THUMBNAIL_SIZE_LIMIT = 1 * 1024 * 1024; // 1MB

export function ThumbnailUploadAction() {
  const { thumbnailUrl, setThumbnailUrl, runEdit, uploadPhoto } =
    useNewPostStore(
      useShallow((state) => ({
        thumbnailUrl: state.thumbnailUrl,
        setThumbnailUrl: state.setThumbnailUrl,
        runEdit: state.runEdit,
        uploadPhoto: state.uploadPhoto,
      }))
    );
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const original = e.target.files?.[0];
    if (!original) return;

    setIsUploading(true);
    await runEdit(async (isCurrent) => {
      const file = await compressImage(original);
      if (file.size > THUMBNAIL_SIZE_LIMIT) {
        toast.error('썸네일은 1MB 이하만 업로드 가능합니다 (압축 후에도 초과)');
        return;
      }
      const result = await uploadPhoto(file, 'thumbnail', isCurrent);
      if (!result) return;
      if ('url' in result) setThumbnailUrl(result.url);
      else toast.error(result.error);
    });
    setIsUploading(false);
    e.target.value = '';
  };

  return (
    <div className="mb-4">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      {thumbnailUrl ? (
        <div className="relative aspect-video w-full max-w-sm overflow-hidden rounded-lg border">
          <Image
            src={thumbnailUrl}
            alt="썸네일"
            fill
            sizes="(max-width: 640px) calc(100vw - 2rem), 384px"
            className="object-cover"
          />
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="absolute right-2 top-2"
            onClick={() => setThumbnailUrl(null)}
          >
            <X size={16} />
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="w-30"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus size={16} />
          {isUploading ? '업로드 중...' : '썸네일 추가'}
        </Button>
      )}
    </div>
  );
}
