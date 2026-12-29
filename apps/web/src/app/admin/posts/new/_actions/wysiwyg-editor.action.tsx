'use client';

import { useCallback, useEffect } from 'react';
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
import { type Editor, EditorContent, useEditor } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import { common, createLowlight } from 'lowlight';
import { toast } from 'sonner';
import { useEditorContext } from '../_providers/editor.provider';
import { useNewPostStore } from '../_store';
import { compressImage } from '../_utils/compress-image';
import { Gallery, type GalleryImage } from '../_utils/gallery-extension';
import { ImageBlock } from '../_utils/image-extension';
import { ImageUploading } from '../_utils/image-uploading-extension';
import { readImageSize } from '../_utils/read-image-size';
import { replaceUploadingNode } from '../_utils/replace-uploading-node';
import { ImageBubbleMenuAction } from './image-bubble-menu.action';

const lowlight = createLowlight(common);

export function WysiwygEditorAction() {
  const setContent = useNewPostStore((s) => s.setContent);
  const runEdit = useNewPostStore((s) => s.runEdit);
  const uploadPhoto = useNewPostStore((s) => s.uploadPhoto);
  const openCount = useNewPostStore((s) => s.openCount);
  const { setEditor, setUploadFiles } = useEditorContext();

  const uploadAndInsert = useCallback(
    async (editorInstance: Editor, file: File, isCurrent: () => boolean) => {
      if (!file.type.startsWith('image/')) return false;

      if (file.size > 10 * 1024 * 1024) {
        toast.error('파일 크기는 10MB 이하여야 합니다');
        return true;
      }

      const id = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(file);

      editorInstance
        .chain()
        .focus()
        .insertContent({
          type: 'imageUploading',
          attrs: { id, previewUrl },
        })
        .run();

      const result = await uploadPhoto(
        await compressImage(file),
        'content',
        isCurrent
      );
      if (!result) return true;

      if ('url' in result) {
        replaceUploadingNode(editorInstance, id, {
          type: 'image',
          attrs: { src: result.url },
        });
      } else {
        replaceUploadingNode(editorInstance, id, null);
        toast.error(result.error);
      }

      return true;
    },
    [uploadPhoto]
  );

  const uploadFiles = useCallback(
    async (
      editorInstance: Editor,
      fileList: File[],
      isCurrent: () => boolean
    ) => {
      const images = fileList.filter((f) => f.type.startsWith('image/'));
      const withinLimit = images.filter((f) => f.size <= 10 * 1024 * 1024);
      const rejected = images.length - withinLimit.length;
      if (rejected > 0) {
        toast.error(`${rejected}장이 10MB를 넘어 제외됐습니다`);
      }
      if (withinLimit.length === 0) return true;
      if (withinLimit.length === 1) {
        await uploadAndInsert(editorInstance, withinLimit[0], isCurrent);
        return true;
      }

      const id = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(withinLimit[0]);
      editorInstance
        .chain()
        .focus()
        .insertContent({
          type: 'imageUploading',
          attrs: { id, previewUrl, total: withinLimit.length },
        })
        .run();

      const uploaded: GalleryImage[] = [];
      let failed = 0;

      // R2 키의 index를 서버가 순차 계산하므로 병렬 호출 시 충돌한다
      for (const file of withinLimit) {
        const uploadFile = await compressImage(file);
        const size = await readImageSize(uploadFile);
        const result = await uploadPhoto(uploadFile, 'content', isCurrent);
        if (!result) return true;
        if ('url' in result) {
          uploaded.push({
            src: result.url,
            alt: '',
            caption: '',
            width: size.width,
            height: size.height,
          });
        } else {
          failed += 1;
        }
      }

      if (uploaded.length === 0) {
        replaceUploadingNode(editorInstance, id, null);
        toast.error('업로드에 모두 실패했습니다');
        return true;
      }

      replaceUploadingNode(editorInstance, id, {
        type: 'gallery',
        attrs: { images: uploaded },
      });
      if (failed > 0) toast.error(`${failed}장 업로드에 실패했습니다`);
      return true;
    },
    [uploadAndInsert, uploadPhoto]
  );

  // 사진이 본문에 들어갈 때까지 하나의 작업으로 묶는다 — 그 사이에 저장하면 자리 표시만 저장되고,
  // 올린 사진은 안 쓰는 사진으로 지워진다
  const startUpload = useCallback(
    (editorInstance: Editor, files: File[]) => {
      void runEdit((isCurrent) =>
        uploadFiles(editorInstance, files, isCurrent)
      );
    },
    [runEdit, uploadFiles]
  );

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
      ImageUploading,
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
      handleDrop: (_view, event, _slice, moved) => {
        if (moved || !event.dataTransfer?.files.length) return false;
        const files = Array.from(event.dataTransfer.files);
        if (!files.some((f) => f.type.startsWith('image/'))) return false;
        event.preventDefault();
        if (editor) startUpload(editor, files);
        return true;
      },
      handlePaste: (_view, event) => {
        const fileList = event.clipboardData?.files;
        if (!fileList?.length) return false;
        const files = Array.from(fileList);
        if (!files.some((f) => f.type.startsWith('image/'))) return false;
        event.preventDefault();
        if (editor) startUpload(editor, files);
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      setContent(editor.getHTML());
    },
  });

  // context에 editor 인스턴스 공유
  useEffect(() => {
    setEditor(editor);
    setUploadFiles(
      editor ? (files: File[]) => startUpload(editor, files) : null
    );
    return () => {
      setEditor(null);
      setUploadFiles(null);
    };
  }, [editor, setEditor, setUploadFiles, startUpload]);

  // 글을 열 때마다 본문을 채우고 되돌리기 기록을 비운다. 기록이 남으면 끝까지 되돌렸을 때 채우기 전의 빈
  // 본문이 저장되어 사진까지 지워지거나, 앞 본문에서 지운 문단이 새 본문에 들어온다.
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
