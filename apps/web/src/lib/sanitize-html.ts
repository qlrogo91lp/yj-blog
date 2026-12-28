import type { Element, Root } from 'hast';
import rehypeParse from 'rehype-parse';
import rehypeSanitize, { type Options as Schema } from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { SKIP, visit } from 'unist-util-visit';
import { remarkYoutube } from './remark-youtube';

const youtubeHosts = [
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
];

/** 편집기(글자색·형광펜·정렬·표 너비)가 쓰는 style 속성만 남긴다. */
const allowedStyleProperties = [
  'color',
  'background-color',
  'text-align',
  'width',
  'min-width',
];

/**
 * 본문에 허용하는 태그와 속성. 여기에 없는 것은 모두 지운다.
 * 편집기에 새 블록이나 속성을 추가하면 이 목록에도 추가해야 한다.
 */
const postSchema: Schema = {
  tagNames: [
    ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'div', 'span'],
    ...['strong', 'b', 'em', 'i', 'u', 's', 'del', 'mark', 'sup', 'sub', 'kbd'],
    ...['blockquote', 'pre', 'code', 'ul', 'ol', 'li', 'input', 'a'],
    ...['img', 'figure', 'figcaption', 'iframe', 'details', 'summary'],
    ...[
      'table',
      'colgroup',
      'col',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'th',
      'td',
    ],
  ],
  attributes: {
    '*': ['style', 'title'],
    a: ['href', 'rel', ['target', '_blank']],
    code: [['className', /^language-./]],
    div: ['dataGallery', 'dataYoutubeVideo'],
    figure: [
      ['dataSize', 'small', 'default', 'full'],
      ['dataAlign', 'left', 'center', 'right'],
    ],
    iframe: ['src', 'width', 'height', 'allowFullScreen'],
    img: [
      'src',
      'alt',
      'width',
      'height',
      'dataCaption',
      ['dataSize', 'small', 'default', 'full'],
      ['dataAlign', 'left', 'center', 'right'],
    ],
    input: [['type', 'checkbox'], ['disabled', true], 'checked'],
    mark: ['dataColor'],
    ol: ['start', 'type'],
    td: ['align', 'colSpan', 'rowSpan', 'colwidth'],
    th: ['align', 'colSpan', 'rowSpan', 'colwidth'],
  },
  required: { input: { type: 'checkbox', disabled: true } },
  protocols: {
    href: ['http', 'https', 'mailto', 'tel'],
    src: ['http', 'https'],
  },
  // 태그만 벗기면 내용이 글자로 남는 것들은 내용까지 지운다
  strip: ['script', 'style', 'template', 'noscript', 'svg', 'math', 'object'],
};

function isYoutubeEmbed(src: unknown): boolean {
  if (typeof src !== 'string' || !URL.canParse(src)) return false;

  const url = new URL(src);
  return (
    url.protocol === 'https:' &&
    youtubeHosts.includes(url.host) &&
    url.pathname.startsWith('/embed/')
  );
}

function filterStyle(style: string): string {
  return style
    .split(';')
    .map((declaration) => declaration.trim())
    .filter((declaration) => {
      const colon = declaration.indexOf(':');
      const property = declaration.slice(0, colon);
      const value = declaration.slice(colon + 1);
      return (
        allowedStyleProperties.includes(property.trim().toLowerCase()) &&
        // 색상 함수까지만 허용한다. url() 같은 다른 함수는 지운다
        /^(?:(?:rgb|rgba|hsl|hsla)\([\d\s.,%/]+\)|[#\w.%-]+)$/i.test(
          value.trim()
        )
      );
    })
    .join('; ');
}

/** 허용 목록만으로 표현할 수 없는 값(iframe 주소, style)을 거른다. */
function rehypeRestrictValues() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element, index, parent) => {
      if (
        node.tagName === 'iframe' &&
        !isYoutubeEmbed(node.properties.src) &&
        parent &&
        index !== undefined
      ) {
        parent.children.splice(index, 1);
        return [SKIP, index];
      }

      if (node.properties.style !== undefined) {
        const style = filterStyle(String(node.properties.style));
        if (style) node.properties.style = style;
        else delete node.properties.style;
      }
    });
  };
}

async function markdownToRawHtml(markdown: string): Promise<string> {
  const result = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkYoutube)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeStringify, { allowDangerousHtml: true })
    .process(markdown);

  return result.toString();
}

/**
 * 외부에서 받은 본문을 저장해도 안전한 HTML로 바꾼다.
 *
 * Markdown도 먼저 HTML로 바꾼다. Markdown 안의 HTML은 완성된 문서로 파싱해야
 * 브라우저가 보는 구조 그대로 거를 수 있다. 관리자 편집기도 저장할 때 HTML로 바꾼다.
 */
export async function toSafePostHtml(
  content: string,
  format: 'markdown' | 'html'
): Promise<string> {
  const html =
    format === 'markdown' ? await markdownToRawHtml(content) : content;

  const result = await unified()
    .use(rehypeParse, { fragment: true })
    .use(rehypeSanitize, postSchema)
    .use(rehypeRestrictValues)
    .use(rehypeStringify)
    .process(html);

  return result.toString().trim();
}
