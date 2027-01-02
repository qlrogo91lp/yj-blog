import { Editor } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { Gallery } from '@/app/admin/posts/new/_utils/gallery-extension';
import { ImageBlock } from '@/app/admin/posts/new/_utils/image-extension';
import { toSavedHtml } from '@/app/admin/posts/new/_utils/to-saved-html';
import { toSafePostHtml } from '@/lib/sanitize-html';

const host = 'https://assets.example.com';

/** 지금까지 쓴 key의 모양. 올린 때에 따라 다르다 */
export const keysByAge = {
  지금: 'images/post-1/image1-1767312000000-ab12cd34.png',
  '무작위 값이 없던 때': 'images/post-3/image12-1786300000000.webp',
  '시각이 없던 때': 'images/post-3/image1.jpg',
  '시각이 없던 때의 대표 사진': 'images/post-3/thumbnail.jpg',
  '파일 이름을 쓰던 때': 'images/1767312000000-세이코 (1)_50%&앞.png',
};

type PhotoUse = { content?: string; thumbnailUrl?: string };

/** 편집기가 저장하는 HTML */
function toEditorHtml(html: string): string {
  const editor = new Editor({
    extensions: [
      StarterKit,
      ImageBlock.extend({ addNodeView: undefined }),
      Gallery.extend({ addNodeView: undefined }),
    ],
    content: html,
  });
  const saved = toSavedHtml(editor.state.doc, {});
  editor.destroy();
  return saved;
}

const escapeHtml = (text: string) => text.replaceAll('&', '&amp;');
const img = (src: string) => `<img src="${escapeHtml(src)}" alt="사진">`;
const gallery = (src: string) =>
  `<div data-gallery><figure>${img(`${host}/images/other.png`)}</figure><figure>${img(src)}<figcaption>설명</figcaption></figure></div>`;
const resized = (url: string) =>
  `/_next/image?url=${encodeURIComponent(url)}&w=828&q=75`;

/** 사진 주소가 글에 저장되는 모양. 이 모양으로 쓰는 사진은 지우면 안 된다 */
export const photoUses: [
  string,
  (key: string) => PhotoUse | Promise<PhotoUse>,
][] = [
  [
    '편집기의 사진',
    (key) => ({ content: toEditorHtml(img(`${host}/${key}`)) }),
  ],
  [
    '편집기의 묶음',
    (key) => ({ content: toEditorHtml(gallery(`${host}/${key}`)) }),
  ],
  ['대표 사진', (key) => ({ thumbnailUrl: `${host}/${key}` })],
  [
    '인코딩한 대표 사진',
    (key) => ({ thumbnailUrl: encodeURI(`${host}/${key}`) }),
  ],
  [
    '공개 화면에서 복사한 크기 변환 주소',
    (key) => ({ content: toEditorHtml(img(resized(`${host}/${key}`))) }),
  ],
  [
    '두 번 인코딩한 크기 변환 주소',
    (key) => ({ content: img(resized(encodeURI(`${host}/${key}`))) }),
  ],
  [
    '봇이 보낸 HTML',
    async (key) => ({
      content: await toSafePostHtml(
        `<p>글</p>${gallery(`${host}/${key}`)}`,
        'html'
      ),
    }),
  ],
  [
    '봇이 보낸 마크다운',
    async (key) => ({
      content: await toSafePostHtml(
        `글\n\n![사진](<${host}/${key}>)`,
        'markdown'
      ),
    }),
  ],
  ['저장된 마크다운', (key) => ({ content: `![사진](${host}/${key})` })],
  ['인코딩한 주소', (key) => ({ content: img(encodeURI(`${host}/${key}`)) })],
  [
    '조각마다 인코딩한 주소',
    (key) => ({
      content: img(
        `${host}/${key.split('/').map(encodeURIComponent).join('/')}`
      ),
    }),
  ],
  [
    '소문자로 인코딩한 주소',
    (key) => ({
      content: img(
        encodeURIComponent(`${host}/${key}`).replace(/%../g, (code) =>
          code.toLowerCase()
        )
      ),
    }),
  ],
  [
    '숫자 엔티티로 적은 주소',
    (key) => ({
      content: `<img src="${`${host}/${key}`.replace(/[^A-Za-z0-9]/gu, (char) => `&#x${char.codePointAt(0)!.toString(16)};`)}">`,
    }),
  ],
];
