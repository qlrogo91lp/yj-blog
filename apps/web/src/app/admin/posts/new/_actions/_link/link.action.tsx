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

export function LinkDialogAction({ editor, open, onOpenChange }: Props) {
  const [url, setUrl] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor || !url) return;
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    setUrl('');
    onOpenChange(false);
  };

  const handleRemove = () => {
    if (!editor) return;
    editor.chain().focus().unsetLink().run();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>링크 삽입</DialogTitle>
          <DialogDescription className="sr-only">
            URL을 입력해 링크를 삽입합니다
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="link-url">URL</Label>
              <EditorInput
                id="link-url"
                placeholder="https://example.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            {editor?.isActive('link') && (
              <EditorButton
                type="button"
                variant="outline"
                onClick={handleRemove}
              >
                링크 제거
              </EditorButton>
            )}
            <EditorButton type="submit">삽입</EditorButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
