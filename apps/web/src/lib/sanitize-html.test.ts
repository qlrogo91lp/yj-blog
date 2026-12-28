import { Color } from '@tiptap/extension-color';
import { Highlight } from '@tiptap/extension-highlight';
import { Link } from '@tiptap/extension-link';
import { Table } from '@tiptap/extension-table';
import { TableCell } from '@tiptap/extension-table-cell';
import { TableHeader } from '@tiptap/extension-table-header';
import { TableRow } from '@tiptap/extension-table-row';
import { TextAlign } from '@tiptap/extension-text-align';
import { TextStyle } from '@tiptap/extension-text-style';
import { Underline } from '@tiptap/extension-underline';
import { Youtube } from '@tiptap/extension-youtube';
import { Editor } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import { describe, expect, it } from 'vitest';
import { Gallery } from '@/app/admin/posts/new/_utils/gallery-extension';
import { ImageBlock } from '@/app/admin/posts/new/_utils/image-extension';
import nextConfig from '../../next.config';
import { ContentTooComplexError, toSafePostHtml } from './sanitize-html';

/** 결과를 실제 DOM으로 읽어, 문자열 모양이 아니라 브라우저가 보는 것을 검사한다. */
function parse(html: string) {
  return new DOMParser().parseFromString(html, 'text/html').body;
}

function expectNoScript(html: string) {
  for (const el of parse(html).querySelectorAll('*')) {
    expect([
      'SCRIPT',
      'STYLE',
      'OBJECT',
      'EMBED',
      'FORM',
      'BASE',
    ]).not.toContain(el.tagName.toUpperCase());
    for (const attr of el.attributes) {
      expect(attr.name).not.toMatch(/^on/i);
      expect(attr.name).not.toBe('srcdoc');
      if (['href', 'src'].includes(attr.name)) {
        // 주소 체계가 없는 상대 주소는 안전하다. 있으면 허용한 것이어야 한다
        const { protocol } = new URL(attr.value, 'https://yjlogs.com');
        expect(['http:', 'https:', 'mailto:', 'tel:']).toContain(protocol);
      }
    }
  }
}

const attacks: [string, string][] = [
  ['script 태그', '<p>안녕</p><script>alert(1)</script>'],
  ['이벤트 속성', '<img src="https://a.com/a.png" onerror="alert(1)">'],
  ['대문자 이벤트 속성', '<p ONCLICK="alert(1)">글</p>'],
  ['javascript 링크', '<a href="javascript:alert(1)">링크</a>'],
  ['대소문자를 섞은 링크', '<a href="JaVaScRiPt:alert(1)">링크</a>'],
  ['탭을 끼운 링크', '<a href="java&#9;script:alert(1)">링크</a>'],
  ['앞에 공백이 있는 링크', '<a href=" &#1;javascript:alert(1)">링크</a>'],
  ['엔티티로 쓴 링크', '<a href="&#106;avascript&colon;alert(1)">링크</a>'],
  ['data 링크', '<a href="data:text/html,<script>alert(1)</script>">링크</a>'],
  ['svg', '<svg onload="alert(1)"><script>alert(1)</script></svg>'],
  [
    'svg 링크',
    '<svg><a xlink:href="javascript:alert(1)"><text>x</text></a></svg>',
  ],
  ['math', '<math><mi xlink:href="javascript:alert(1)">x</mi></math>'],
  ['srcdoc', '<iframe srcdoc="<script>alert(1)</script>"></iframe>'],
  ['form', '<form action="javascript:alert(1)"><button>눌러</button></form>'],
  [
    'object와 embed',
    '<object data="javascript:alert(1)"></object><embed src="x">',
  ],
  ['base', '<base href="https://evil.com/">'],
  ['닫히지 않은 태그', '<p>글<img src=x onerror=alert(1)//'],
  [
    'noscript 우회',
    '<noscript><p title="</noscript><img src=x onerror=alert(1)>">',
  ],
  ['template', '<template><img src=x onerror=alert(1)></template>'],
];

describe('toSafePostHtml — 위험한 내용을 지운다', () => {
  for (const [name, input] of attacks) {
    it(`HTML: ${name}`, async () => {
      expectNoScript(await toSafePostHtml(input, 'html'));
    });

    it(`Markdown에 섞인 HTML: ${name}`, async () => {
      expectNoScript(
        await toSafePostHtml(
          `# 제목\n\n${input}\n\n문장 ${input} 끝`,
          'markdown'
        )
      );
    });
  }

  it('Markdown 문법으로 쓴 javascript 링크와 이미지', async () => {
    const html = await toSafePostHtml(
      '[링크](javascript:alert(1)) ![그림](javascript:alert(1)) <javascript:alert(1)>',
      'markdown'
    );
    expectNoScript(html);
    expect(html).not.toContain('javascript:alert(1)"');
  });

  it('유튜브 표기에 속성을 끼워 넣을 수 없다', async () => {
    const html = await toSafePostHtml(
      '::youtube[x" onload="alert(1)]',
      'markdown'
    );
    expectNoScript(html);
  });

  it.each([
    'https://evil.com/embed/x',
    'https://www.youtube.com.evil.com/embed/x',
    'https://www.youtube.com@evil.com/embed/x',
    'https://www.youtube.com/redirect?q=https://evil.com',
    'http://www.youtube.com/embed/x',
    '//www.youtube.com/embed/x',
    'javascript:alert(1)',
  ])('유튜브가 아닌 iframe은 지운다: %s', async (src) => {
    const html = await toSafePostHtml(`<iframe src="${src}"></iframe>`, 'html');
    expect(html).not.toContain('<iframe');
  });

  it('스크립트의 내용은 글자로도 남기지 않는다', async () => {
    expect(
      await toSafePostHtml('<p>글</p><script>alert(1)</script>', 'html')
    ).toBe('<p>글</p>');
  });

  it('style은 편집기가 쓰는 속성만 남긴다', async () => {
    const html = await toSafePostHtml(
      '<p style="text-align: center; position: fixed; background: url(https://evil.com/a)">글</p>' +
        '<p style="color: url(javascript:alert(1))">글</p>',
      'html'
    );
    expect(html).toBe('<p style="text-align: center">글</p><p>글</p>');
  });
});

describe('toSafePostHtml — 글에 필요한 것은 남긴다', () => {
  it('이미지 크기, 정렬, 캡션', async () => {
    const html =
      '<img src="https://a.com/a.png" alt="그림" data-size="small" data-align="left" data-caption="강남역 저녁">';
    expect(await toSafePostHtml(html, 'html')).toBe(html);
  });

  it('갤러리', async () => {
    const html =
      '<div data-gallery=""><figure><img src="https://a.com/a.png" alt="가" width="1600" height="1067"><figcaption>거실</figcaption></figure></div>';
    expect(await toSafePostHtml(html, 'html')).toBe(html);
    expect(await toSafePostHtml(html, 'markdown')).toBe(html);
  });

  it('Markdown 기본 문법과 표, 코드 언어', async () => {
    const body = parse(
      await toSafePostHtml(
        '## 제목\n\n**굵게** ~~취소~~ [링크](https://a.com)\n\n- 하나\n- 둘\n\n|가|나|\n|-|-|\n|1|2|\n\n```ts\nconst a = "<b>";\n```\n\n![그림](https://a.com/a.png)',
        'markdown'
      )
    );
    expect(body.querySelector('h2')?.textContent).toBe('제목');
    expect(body.querySelector('strong')?.textContent).toBe('굵게');
    expect(body.querySelector('del')?.textContent).toBe('취소');
    expect(body.querySelector('a')?.getAttribute('href')).toBe('https://a.com');
    expect(body.querySelectorAll('li')).toHaveLength(2);
    expect(body.querySelectorAll('td')).toHaveLength(2);
    expect(body.querySelector('code.language-ts')?.textContent).toBe(
      'const a = "<b>";\n'
    );
    expect(body.querySelector('img')?.getAttribute('src')).toBe(
      'https://a.com/a.png'
    );
  });

  it('코드 블록 안의 스크립트는 글자로 남는다', async () => {
    const html = await toSafePostHtml(
      '```html\n<script>alert(1)</script>\n```',
      'markdown'
    );
    expectNoScript(html);
    expect(parse(html).querySelector('code')?.textContent).toBe(
      '<script>alert(1)</script>\n'
    );
  });

  it('::youtube[ID] 표기', async () => {
    const iframe = parse(
      await toSafePostHtml('::youtube[dQw4w9WgXcQ]', 'markdown')
    ).querySelector('div[data-youtube-video] iframe');
    expect(iframe?.getAttribute('src')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
    );
  });

  it('편집기가 저장한 HTML을 거쳐도 편집기에서 똑같이 열린다', async () => {
    const editor = new Editor({
      extensions: [
        StarterKit.configure({ link: false, underline: false }),
        Underline,
        TextAlign.configure({ types: ['heading', 'paragraph'] }),
        Highlight.configure({ multicolor: true }),
        Color,
        TextStyle,
        Link.configure({ openOnClick: false }),
        ImageBlock,
        Gallery,
        Youtube.configure({ nocookie: true, width: 640, height: 360 }),
        Table.configure({ resizable: true }),
        TableRow,
        TableCell,
        TableHeader,
      ],
      content:
        '<h2 style="text-align: center">제목</h2>' +
        '<p><span style="color: #ff0000">색</span> <mark data-color="#fef08a" style="background-color: #fef08a; color: inherit">형광</mark> <u>밑줄</u> <s>취소</s> <a href="https://a.com">링크</a></p>' +
        '<ol start="3"><li><p>셋</p></li></ol><blockquote><p>인용</p></blockquote><hr>' +
        '<pre><code class="language-javascript">const a = 1;</code></pre>' +
        '<img src="https://a.com/a.png" alt="그림" data-size="full" data-align="right" data-caption="설명 &quot;따옴표&quot;">' +
        '<div data-gallery><figure><img src="https://a.com/b.png" alt="나" width="100" height="50"><figcaption>거실</figcaption></figure></div>' +
        '<div data-youtube-video><iframe src="https://www.youtube.com/watch?v=dQw4w9WgXcQ" width="640" height="360"></iframe></div>' +
        '<table><tbody><tr><th colwidth="120"><p>가</p></th><th colspan="2"><p>나</p></th></tr><tr><td><p>1</p></td><td><p>2</p></td><td><p>3</p></td></tr></tbody></table>',
    });
    const saved = editor.getHTML();
    // 편집기 스스로 저장·열기를 거치며 바꾸는 것(색 표기 등)은 비교에서 뺀다
    editor.commands.setContent(saved);
    const json = editor.getJSON();
    const nodeTypes = json.content?.map((node) => node.type);
    expect(nodeTypes).toEqual(
      expect.arrayContaining(['image', 'gallery', 'youtube', 'table'])
    );

    const safe = await toSafePostHtml(saved, 'html');
    editor.commands.setContent(safe);

    expect(editor.getJSON()).toEqual(json);
    expect(await toSafePostHtml(safe, 'html')).toBe(safe);
    editor.destroy();
  });
});

describe('toSafePostHtml — 화면 밖으로 나가는 너비', () => {
  it.each([
    'min-width: 99999px',
    'width: 2001px',
    'min-width: 1e9px',
    'min-width: 500vw',
    'width: 101%',
  ])('%s는 지운다', async (style) => {
    expect(await toSafePostHtml(`<p style="${style}">글</p>`, 'html')).toBe(
      '<p>글</p>'
    );
  });

  it.each(['min-width: 75px', 'width: 2000px', 'width: 100%'])(
    '%s는 남긴다',
    async (style) => {
      const html = `<p style="${style}">글</p>`;
      expect(await toSafePostHtml(html, 'html')).toBe(html);
    }
  );
});

describe('toSafePostHtml — 유튜브 주소와 CSP', () => {
  it.each([
    [
      'https://youtube.com/embed/a?start=3',
      'https://www.youtube.com/embed/a?start=3',
    ],
    [
      'https://youtube-nocookie.com/embed/a',
      'https://www.youtube-nocookie.com/embed/a',
    ],
    ['https://www.youtube.com/embed/a', 'https://www.youtube.com/embed/a'],
  ])('%s → %s', async (src, expected) => {
    const html = await toSafePostHtml(
      `<div data-youtube-video><iframe src="${src}"></iframe></div>`,
      'html'
    );
    expect(parse(html).querySelector('iframe')?.getAttribute('src')).toBe(
      expected
    );

    const csp = (await nextConfig.headers?.())?.[0].headers[0].value ?? '';
    const frameSrc = csp
      .split('; ')
      .find((rule) => rule.startsWith('frame-src'));
    expect(frameSrc?.split(' ')).toContain(new URL(expected).origin);
  });
});

describe('toSafePostHtml — 크기 상한', () => {
  const table = (columns: number, rows: number) =>
    `|${'a|'.repeat(columns)}\n|${'-|'.repeat(columns)}\n${'|1|\n'.repeat(rows)}`;

  it('100KB 글과 보통 표는 막지 않는다', async () => {
    const post = `${'문단 **굵게** [링크](https://a.com)\n\n'.repeat(2500)}${table(10, 100)}`;
    expect(new TextEncoder().encode(post).length).toBeGreaterThan(100_000);
    expect(await toSafePostHtml(post, 'markdown')).toContain('<table>');
  });

  it('`|`가 상한만큼 있는 글은 받는다', async () => {
    const html = await toSafePostHtml('| '.repeat(10_000), 'markdown');
    expect(html.split('|')).toHaveLength(10_001);
  });

  it.each([
    ['짧은 행을 채우면 칸이 많아지는 표', table(1000, 1000)],
    ['행이 많은 표', table(2, 6000)],
    ['나눠 쓴 표', `${table(100, 30)}\n\n`.repeat(2)],
    ['표가 아닌 곳에 `|`가 너무 많은 글', '| '.repeat(10_001)],
    ['깊게 겹친 인용', '>'.repeat(5000)],
  ])('%s는 거절한다', async (_name, markdown) => {
    await expect(toSafePostHtml(markdown, 'markdown')).rejects.toThrow(
      ContentTooComplexError
    );
  });
});
