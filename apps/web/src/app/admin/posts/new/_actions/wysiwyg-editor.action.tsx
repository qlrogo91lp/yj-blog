'use client';

import { useEffect } from 'react';
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight';
import { Color } from '@tiptap/extension-color';
import { Highlight } from '@tiptap/extension-highlight';
import { Link } from '@tiptap/extension-link';
import { Placeholder } from '@tiptap/extension-placeholder';
import { Table } from '@tiptap/extension-table';
import { TableCell } from '@tiptap/extension-table-cell';
import { TableHeader } from '@tiptap/extension-table-header';
import { TableRow } from '@tiptap/extension-table-row';
import { TextAlign } from '@tiptap/extension-text-align';
import { TextStyle } from '@tiptap/extension-text-style';
import { Underline } from '@tiptap/extension-underline';
import { Youtube } from '@tiptap/extension-youtube';
import { EditorContent, useEditor } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import { common, createLowlight } from 'lowlight';
import { useEditorContext } from '../_providers/editor.provider';
import { useNewPostStore } from '../_store';
import { Gallery } from '../_utils/gallery-extension';
import { ImageBlock } from '../_utils/image-extension';
import { isPhotoFile } from '../_utils/open-photo';
import { insertPhotos, syncContent } from '../_utils/upload-photos';
import { ImageBubbleMenuAction } from './image-bubble-menu.action';

const lowlight = createLowlight(common);

export function WysiwygEditorAction() {
  const openCount = useNewPostStore((s) => s.openCount);
  const { setEditor, setUploadFiles } = useEditorContext();

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: false,
        underline: false,
        codeBlock: false,
      }),
      CodeBlockLowlight.configure({ lowlight }),
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Highlight.configure({ multicolor: true }),
      Color,
      TextStyle,
      Link.configure({ openOnClick: false }),
      ImageBlock,
      Gallery,
      Youtube.configure({
        nocookie: true,
        allowFullscreen: true,
        width: 640,
        height: 360,
      }),
      Table.configure({ resizable: true }),
      TableRow,
      TableCell,
      TableHeader,
      Placeholder.configure({ placeholder: '내용을 입력하세요...' }),
    ],
    editorProps: {
      attributes: {
        class:
          'prose prose-neutral dark:prose-invert max-w-none min-h-[500px] outline-none',
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved || !event.dataTransfer?.files.length) return false;
        const files = Array.from(event.dataTransfer.files);
        if (!files.some(isPhotoFile)) return false;
        event.preventDefault();
        const dropped = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        if (editor) insertPhotos(editor, files, dropped?.pos);
        return true;
      },
      handlePaste: (_view, event) => {
        const fileList = event.clipboardData?.files;
        if (!fileList?.length) return false;
        const files = Array.from(fileList);
        if (!files.some(isPhotoFile)) return false;
        event.preventDefault();
        if (editor) insertPhotos(editor, files);
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      syncContent(editor);
    },
  });

  // context에 editor 인스턴스 공유
  useEffect(() => {
    setEditor(editor);
    setUploadFiles(
      editor ? (files: File[]) => insertPhotos(editor, files) : null
    );
    return () => {
      setEditor(null);
      setUploadFiles(null);
    };
  }, [editor, setEditor, setUploadFiles]);

  // 글을 열 때마다 본문을 채우고 되돌리기 기록을 비운다. 기록이 남으면 끝까지 되돌렸을 때 채우기 전의 빈
  // 본문이 저장되거나, 앞 본문에서 지운 문단이 새 본문에 들어온다.
  // emitUpdate: false — onUpdate를 타지 않게 해서 초기화가 dirty(changeCount)를 올리지 않도록 한다.
  useEffect(() => {
    if (!editor) return;
    const { content } = useNewPostStore.getState();
    editor.commands.setContent(content, { emitUpdate: false });
    // 플러그인을 모두 뺐다가 다시 넣으면 기록이 처음 상태로 돌아간다
    const { state } = editor;
    editor.view.updateState(
      state.reconfigure({ plugins: [] }).reconfigure({ plugins: state.plugins })
    );
  }, [openCount, editor]);

  return (
    <>
      <EditorContent editor={editor} />
      <ImageBubbleMenuAction editor={editor} />
    </>
  );
}
