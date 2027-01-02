'use client';

import { useState } from 'react';
import type { Editor } from '@tiptap/react';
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

type Props = {
  editor: Editor | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function YoutubeEmbedDialogAction({
  editor,
  open,
  onOpenChange,
}: Props) {
  const [url, setUrl] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor || !url) return;
    editor.commands.setYoutubeVideo({ src: url });
    setUrl('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>YouTube 영상 삽입</DialogTitle>
          <DialogDescription className="sr-only">
            YouTube URL을 입력해 영상을 삽입합니다
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="youtube-url">YouTube URL</Label>
              <EditorInput
                id="youtube-url"
                placeholder="https://www.youtube.com/watch?v=VIDEO_ID"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <EditorButton type="submit" disabled={!url}>
              삽입
            </EditorButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
