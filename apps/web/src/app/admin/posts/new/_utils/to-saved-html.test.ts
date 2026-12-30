import { Editor } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNewPostStore } from '../_store';
import { Gallery } from './gallery-extension';
import { ImageBlock } from './image-extension';
import {
  type Photo,
  selectFailedPhotoIds,
  selectPhotoProgress,
} from './photo-state';
import { collectPhotoIds, toSavedHtml } from './to-saved-html';

const store = () => useNewPostStore.getState();
const url = (id: string) => `https://assets.yjlogs.com/${id}.png`;
const photo = (status: Photo['status'], id: string): Photo => ({
  file: null,
  previewUrl: `blob:${id}`,
  width: 100,
  height: 50,
  status,
  url: status === 'uploaded' ? url(id) : null,
  isRemoteReady: false,
  isJustUploaded: false,
});

let editor: Editor;
const image = (uploadId: string) => ({ type: 'image', attrs: { uploadId } });
const slide = (uploadId: string) => ({
  src: '',
  alt: '',
  caption: '',
  width: 100,
  height: 50,
  uploadId,
});
const text = { type: 'paragraph', content: [{ type: 'text', text: '글' }] };
const save = (...content: object[]) => {
  editor.commands.setContent({ type: 'doc', content });
  return toSavedHtml(editor.state.doc, store().photos);
};

beforeEach(() => {
  URL.revokeObjectURL = vi.fn();
  store().reset();
  store().addPhotos({
    done: photo('uploaded', 'done'),
    busy: photo('uploading', 'busy'),
    wait: photo('waiting', 'wait'),
    bad: photo('failed', 'bad'),
  });
  editor = new Editor({
    extensions: [
      StarterKit.configure({ trailingNode: false }),
      ImageBlock.extend({ addNodeView: undefined }),
      Gallery.extend({ addNodeView: undefined }),
    ],
  });
});
afterEach(() => editor.destroy());

describe('toSavedHtml', () => {
  it('올라간 사진은 주소만 남긴다', () => {
    const html = save(image('done'));
    expect(html).toContain(`src="${url('done')}"`);
    expect(html).not.toMatch(/upload-id|blob:/);
  });

  it.each(['busy', 'wait', 'bad'])('%s 사진은 뺀다', (id) => {
    expect(save(text, image(id))).toBe('<p>글</p>');
  });

  it('묶음에서는 올라간 사진만 남기고, 하나도 없으면 묶음도 뺀다', () => {
    const images = ['bad', 'done', 'busy'].map(slide);
    const html = save({ type: 'gallery', attrs: { images } });
    expect(html.match(/<img[^>]*>/g)).toEqual([
      `<img src="${url('done')}" alt="" width="100" height="50">`,
    ]);
    expect(
      save(text, { type: 'gallery', attrs: { images: [slide('bad')] } })
    ).toBe('<p>글</p>');
  });

  it('사진만 있던 인용문이나 본문은 빈 문단을 남긴다', () => {
    expect(save({ type: 'blockquote', content: [image('bad')] })).toBe(
      '<blockquote><p></p></blockquote>'
    );
    expect(save(image('bad'))).toBe('<p></p>');
  });

  it('다른 화면에서 복사한 임시 주소는 뺀다', () => {
    editor.commands.setContent(
      '<p>글</p><img src="blob:https://yjlogs.com/1"><img src=" BLOB:x"><div data-gallery><figure><img src="blob:x"></figure></div>'
    );
    expect(toSavedHtml(editor.state.doc, store().photos)).toBe('<p>글</p>');
  });

  it('이 화면에서 넣지 않은 본문은 편집기의 HTML과 같다', () => {
    editor.commands.setContent(
      '<h2>제목</h2><ul><li><p>가</p></li></ul><img src="a.png"><div data-gallery><figure><img src="b.png" width="10" height="5"></figure></div>'
    );
    expect(toSavedHtml(editor.state.doc, {})).toBe(editor.getHTML());
  });
});

describe('사진 상태', () => {
  it('본문에 있는 사진만 차례대로 한 번씩 센다', () => {
    save(
      image('done'),
      { type: 'gallery', attrs: { images: ['busy', 'done'].map(slide) } },
      image('bad')
    );
    expect(collectPhotoIds(editor.state.doc)).toEqual(['done', 'busy', 'bad']);
  });

  it('함께 올리는 사진 중 몇 장째인지 센다. 지운 사진은 세지 않는다', () => {
    const start = (...ids: string[]) => store().startPhotos(ids);
    store().setPhotoIds(['done', 'busy', 'wait', 'bad']);
    expect(selectPhotoProgress(store())).toBeNull();
    start('wait');
    expect(selectPhotoProgress(store())).toBe('');
    start('busy', 'bad');
    expect(selectPhotoProgress(store())).toBe('1/3');
    store().patchPhoto('wait', { status: 'uploaded' });
    expect(selectPhotoProgress(store())).toBe('2/3');
    store().patchPhoto('busy', { status: 'failed' });
    expect(selectPhotoProgress(store())).toBe('3/3');
    expect(selectFailedPhotoIds(store())).toEqual(['busy']);
    store().setPhotoIds(['wait', 'bad']);
    expect(selectPhotoProgress(store())).toBe('2/2');
    expect(selectFailedPhotoIds(store())).toEqual([]);

    store().patchPhoto('bad', { status: 'uploaded' });
    expect(selectPhotoProgress(store())).toBeNull();
    start('wait');
    expect(selectPhotoProgress(store())).toBe('');
  });
});
