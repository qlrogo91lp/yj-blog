'use client';

import { useState } from 'react';
import type { Editor } from '@tiptap/react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { EditorButton } from '../../_components/editor-button';
import { EditorInput } from '../../_components/editor-input';
import { useNewPostStore } from '../../_store';
import { compressImage } from '../../_utils/compress-image';

type Props = {
  editor: Editor | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ImageUploadDialogAction({ editor, open, onOpenChange }: Props) {
  const [url, setUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const runEdit = useNewPostStore((s) => s.runEdit);
  const uploadPhoto = useNewPostStore((s) => s.uploadPhoto);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    await runEdit(async (isCurrent) => {
      const result = await uploadPhoto(
        await compressImage(file),
        'content',
        isCurrent
      );
      if (!result) return;
      if ('url' in result) {
        setUrl(result.url);
      } else {
        toast.error(result.error);
      }
    });
    setIsUploading(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor || !url) return;
    editor.chain().focus().setImage({ src: url }).run();
    setUrl('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>이미지 삽입</DialogTitle>
          <DialogDescription className="sr-only">
            파일을 업로드하거나 URL을 입력해 이미지를 삽입합니다
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>파일 업로드</Label>
              <EditorInput
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                disabled={isUploading}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="image-url">또는 URL 직접 입력</Label>
              <EditorInput
                id="image-url"
                placeholder="https://example.com/image.png"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <EditorButton type="submit" disabled={!url || isUploading}>
              {isUploading ? '업로드 중...' : '삽입'}
            </EditorButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
