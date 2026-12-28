import type { Element, Root } from 'hast';
import type { Root as MdastRoot } from 'mdast';
import rehypeParse from 'rehype-parse';
import rehypeSanitize, { type Options as Schema } from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { SKIP, visit } from 'unist-util-visit';
import { remarkYoutube } from './remark-youtube';

/** 받는 유튜브 주소 → 공개 화면의 CSP(frame-src)가 허용하는 주소 */
const youtubeHosts: Record<string, string> = {
  'www.youtube.com': 'www.youtube.com',
  'youtube.com': 'www.youtube.com',
  'www.youtube-nocookie.com': 'www.youtube-nocookie.com',
  'youtube-nocookie.com': 'www.youtube-nocookie.com',
};

/** 표 전체의 칸 수. 짧은 행도 머리글 칸 수만큼 채워지므로 채운 뒤의 수로 센다. */
const maxTableCells = 5000;
/** 파싱하기 전에 거르는 `|` 수. 표가 아닌 곳의 `|`도 세므로 칸 수보다 넉넉하다. */
const maxPipes = 10_000;

const maxStyleWidthPx = 2000;

/** 처리하기에 너무 크거나 복잡한 본문 */
export class ContentTooComplexError extends Error {}

/** 편집기가 쓰는 style 속성. 표 너비(width, min-width)는 isAllowedWidth로 따로 거른다. */
const allowedStyleProperties = ['color', 'background-color', 'text-align'];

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

/** 유튜브 삽입 주소면 CSP가 허용하는 주소로 바꾸고, 아니면 null. */
function toYoutubeEmbed(src: unknown): string | null {
  if (typeof src !== 'string' || !URL.canParse(src)) return null;

  const url = new URL(src);
  const isEmbed =
    url.protocol === 'https:' &&
    Object.hasOwn(youtubeHosts, url.host) &&
    url.pathname.startsWith('/embed/');
  if (!isEmbed) return null;

  url.host = youtubeHosts[url.host];
  return url.href;
}

/** 너비는 px과 %만, 화면을 크게 벗어나지 않는 값만 받는다. */
function isAllowedWidth(value: string): boolean {
  const match = value.match(/^(\d+(?:\.\d+)?)(px|%)$/i);
  if (!match) return false;
  return Number(match[1]) <= (match[2] === '%' ? 100 : maxStyleWidthPx);
}

function filterStyle(style: string): string {
  return style
    .split(';')
    .map((declaration) => declaration.trim())
    .filter((declaration) => {
      const colon = declaration.indexOf(':');
      const property = declaration.slice(0, colon);
      const value = declaration.slice(colon + 1);
      const name = property.trim().toLowerCase();
      if (name === 'width' || name === 'min-width') {
        return isAllowedWidth(value.trim());
      }
      return (
        allowedStyleProperties.includes(name) &&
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
      if (node.tagName === 'iframe') {
        const src = toYoutubeEmbed(node.properties.src);
        if (src) {
          node.properties.src = src;
        } else if (parent && index !== undefined) {
          parent.children.splice(index, 1);
          return [SKIP, index];
        }
      }

      if (node.properties.style !== undefined) {
        const style = filterStyle(String(node.properties.style));
        if (style) node.properties.style = style;
        else delete node.properties.style;
      }
    });
  };
}

function remarkLimitTables() {
  return (tree: MdastRoot) => {
    let cells = 0;
    visit(tree, 'table', (table) => {
      const columns = Math.max(
        table.align?.length ?? 0,
        ...table.children.map((row) => row.children.length)
      );
      cells += columns * table.children.length;
    });
    if (cells > maxTableCells) throw new ContentTooComplexError();
  };
}

async function markdownToRawHtml(markdown: string): Promise<string> {
  if (markdown.split('|').length - 1 > maxPipes) {
    throw new ContentTooComplexError();
  }

  const result = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkLimitTables)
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
 *
 * 표가 너무 크거나 너무 깊게 겹친 본문은 ContentTooComplexError를 던진다.
 */
export async function toSafePostHtml(
  content: string,
  format: 'markdown' | 'html'
): Promise<string> {
  try {
    const html =
      format === 'markdown' ? await markdownToRawHtml(content) : content;

    const result = await unified()
      .use(rehypeParse, { fragment: true })
      .use(rehypeSanitize, postSchema)
      .use(rehypeRestrictValues)
      .use(rehypeStringify)
      .process(html);

    return result.toString().trim();
  } catch (error) {
    // 수천 겹으로 겹친 본문은 재귀 호출이 스택을 넘긴다
    if (error instanceof RangeError) throw new ContentTooComplexError();
    throw error;
  }
}
