'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  ImageIcon,
  Images,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  SquareCode,
  Strikethrough,
  Type,
  Underline as UnderlineIcon,
  Undo2,
  Youtube,
} from 'lucide-react';
import { Select, SelectContent, SelectValue } from '@/components/ui/select';
import { ColorPicker } from '../_components/color-picker';
import {
  EditorSelectItem,
  EditorSelectTrigger,
} from '../_components/editor-select';
import { ToolbarButton } from '../_components/toolbar-button';
import { useEditorContext } from '../_providers/editor.provider';
import { ImageUploadDialogAction } from './_image-upload/image-upload.action';
import { LinkDialogAction } from './_link/link.action';
import { YoutubeEmbedDialogAction } from './_youtube/youtube.action';
import { TableInsertAction } from './table-insert.action';

function useForceUpdate() {
  const [, setState] = useState(0);
  return useCallback(() => setState((n) => n + 1), []);
}

export function EditorToolbarAction() {
  const { editor, uploadFiles } = useEditorContext();
  const forceUpdate = useForceUpdate();
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // editor 내부 상태 변경(커서 이동, 서식 적용 등) 시 리렌더링 트리거
  useEffect(() => {
    if (!editor) return;
    editor.on('transaction', forceUpdate);
    return () => {
      editor.off('transaction', forceUpdate);
    };
  }, [editor, forceUpdate]);
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [isYoutubeOpen, setIsYoutubeOpen] = useState(false);

  return (
    <div className="bg-background sticky top-0 z-10 -mx-8 flex items-center gap-x-3 gap-y-1 overflow-x-auto border-b px-4 py-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible">
      {/* 제목 스타일 */}
      <Select
        value={
          editor?.isActive('heading', { level: 1 })
            ? 'h1'
            : editor?.isActive('heading', { level: 2 })
              ? 'h2'
              : editor?.isActive('heading', { level: 3 })
                ? 'h3'
                : 'paragraph'
        }
        onValueChange={(value) => {
          if (!editor) return;
          if (value === 'paragraph') {
            editor.chain().focus().setParagraph().run();
          } else {
            const level = Number(value.replace('h', '')) as 1 | 2 | 3;
            editor.chain().focus().toggleHeading({ level }).run();
          }
        }}
      >
        <EditorSelectTrigger className="w-32 shrink-0">
          <SelectValue />
        </EditorSelectTrigger>
        <SelectContent>
          <EditorSelectItem value="paragraph">
            <div className="flex items-center gap-2">
              <Type size={16} /> 본문
            </div>
          </EditorSelectItem>
          <EditorSelectItem value="h1">
            <div className="flex items-center gap-2">
              <Heading1 size={16} /> 제목 1
            </div>
          </EditorSelectItem>
          <EditorSelectItem value="h2">
            <div className="flex items-center gap-2">
              <Heading2 size={16} /> 제목 2
            </div>
          </EditorSelectItem>
          <EditorSelectItem value="h3">
            <div className="flex items-center gap-2">
              <Heading3 size={16} /> 제목 3
            </div>
          </EditorSelectItem>
        </SelectContent>
      </Select>

      <div className="flex shrink-0 items-center gap-0.5">
        {/* 서식 */}
        <ToolbarButton
          icon={Bold}
          tooltip="굵게"
          isActive={editor?.isActive('bold')}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        />
        <ToolbarButton
          icon={Italic}
          tooltip="기울임"
          isActive={editor?.isActive('italic')}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        />
        <ToolbarButton
          icon={UnderlineIcon}
          tooltip="밑줄"
          isActive={editor?.isActive('underline')}
          onClick={() => editor?.chain().focus().toggleUnderline().run()}
        />
        <ToolbarButton
          icon={Strikethrough}
          tooltip="취소선"
          isActive={editor?.isActive('strike')}
          onClick={() => editor?.chain().focus().toggleStrike().run()}
        />

        <ColorPicker editor={editor} />

        <ToolbarButton
          icon={Highlighter}
          tooltip="형광펜"
          isActive={editor?.isActive('highlight')}
          onClick={() => editor?.chain().focus().toggleHighlight().run()}
        />
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        {/* 정렬 */}
        <ToolbarButton
          icon={AlignLeft}
          tooltip="왼쪽 정렬"
          isActive={editor?.isActive({ textAlign: 'left' })}
          onClick={() => editor?.chain().focus().setTextAlign('left').run()}
        />
        <ToolbarButton
          icon={AlignCenter}
          tooltip="가운데 정렬"
          isActive={editor?.isActive({ textAlign: 'center' })}
          onClick={() => editor?.chain().focus().setTextAlign('center').run()}
        />
        <ToolbarButton
          icon={AlignRight}
          tooltip="오른쪽 정렬"
          isActive={editor?.isActive({ textAlign: 'right' })}
          onClick={() => editor?.chain().focus().setTextAlign('right').run()}
        />
        <ToolbarButton
          icon={AlignJustify}
          tooltip="양쪽 정렬"
          isActive={editor?.isActive({ textAlign: 'justify' })}
          onClick={() => editor?.chain().focus().setTextAlign('justify').run()}
        />
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        {/* 블록 */}
        <ToolbarButton
          icon={Quote}
          tooltip="인용"
          isActive={editor?.isActive('blockquote')}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        />
        <ToolbarButton
          icon={List}
          tooltip="순서 없는 목록"
          isActive={editor?.isActive('bulletList')}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        />
        <ToolbarButton
          icon={ListOrdered}
          tooltip="순서 있는 목록"
          isActive={editor?.isActive('orderedList')}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        />
        <ToolbarButton
          icon={Code}
          tooltip="코드"
          isActive={editor?.isActive('code')}
          onClick={() => editor?.chain().focus().toggleCode().run()}
        />
        <ToolbarButton
          icon={SquareCode}
          tooltip="코드 블록"
          isActive={editor?.isActive('codeBlock')}
          onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
        />
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        {/* 삽입 */}
        <ToolbarButton
          icon={LinkIcon}
          tooltip="링크"
          isActive={editor?.isActive('link')}
          onClick={() => setIsLinkOpen(true)}
        />
        <ToolbarButton
          icon={ImageIcon}
          tooltip="이미지"
          onClick={() => setIsImageOpen(true)}
        />
        <ToolbarButton
          icon={Images}
          tooltip="갤러리"
          onClick={() => galleryInputRef.current?.click()}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length > 0) uploadFiles?.(files);
            e.target.value = '';
          }}
        />
        <ToolbarButton
          icon={Youtube}
          tooltip="YouTube 영상"
          onClick={() => setIsYoutubeOpen(true)}
        />
        <TableInsertAction editor={editor} />
        <ToolbarButton
          icon={Minus}
          tooltip="구분선"
          onClick={() => editor?.chain().focus().setHorizontalRule().run()}
        />
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        {/* 실행취소/다시실행 */}
        <ToolbarButton
          icon={Undo2}
          tooltip="실행 취소"
          onClick={() => editor?.chain().focus().undo().run()}
        />
        <ToolbarButton
          icon={Redo2}
          tooltip="다시 실행"
          onClick={() => editor?.chain().focus().redo().run()}
        />
      </div>

      {/* 다이얼로그 */}
      <LinkDialogAction
        editor={editor}
        open={isLinkOpen}
        onOpenChange={setIsLinkOpen}
      />
      <ImageUploadDialogAction
        editor={editor}
        open={isImageOpen}
        onOpenChange={setIsImageOpen}
      />
      <YoutubeEmbedDialogAction
        editor={editor}
        open={isYoutubeOpen}
        onOpenChange={setIsYoutubeOpen}
      />
    </div>
  );
}
