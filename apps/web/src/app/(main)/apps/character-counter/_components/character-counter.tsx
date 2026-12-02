'use client';

import { useRef, useState } from 'react';
import { Copy, Eraser } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

const segmenter =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('ko', { granularity: 'grapheme' })
    : null;
const numberFormat = new Intl.NumberFormat('ko-KR');
const nonWhitespace = /\P{White_Space}/u;

export function CharacterCounter() {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  let total = 0;
  let withoutWhitespace = 0;

  // Count Unicode code points in browsers without grapheme segmentation.
  const segments = segmenter?.segment(text) ?? text.normalize('NFC');
  for (const part of segments) {
    const segment = typeof part === 'string' ? part : part.segment;
    total += 1;
    if (nonWhitespace.test(segment)) {
      withoutWhitespace += 1;
    }
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('입력한 내용을 복사했습니다.');
    } catch {
      toast.error(
        '자동 복사에 실패했습니다. 내용을 직접 선택해 복사해 주세요.'
      );
    }
  }

  return (
    <>
      <Textarea
        ref={textareaRef}
        aria-label="이력서 또는 자기소개서 내용"
        placeholder="이력서나 자기소개서 내용을 입력하거나 붙여넣으세요."
        value={text}
        onChange={(event) => setText(event.target.value)}
        spellCheck={false}
        className="field-sizing-fixed min-h-64 resize-y rounded-xl p-4 leading-relaxed sm:min-h-80 md:text-base"
      />

      <div role="status" aria-atomic="true" className="mt-4">
        <dl className="grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-muted/30">
          <div className="min-w-0 px-4 py-3 sm:px-5">
            <dt className="text-sm text-muted-foreground">공백 포함</dt>
            <dd className="mt-1 text-2xl font-semibold break-words tabular-nums">
              {numberFormat.format(total)}자
            </dd>
          </div>
          <div className="min-w-0 px-4 py-3 sm:px-5">
            <dt className="text-sm text-muted-foreground">공백 제외</dt>
            <dd className="mt-1 text-2xl font-semibold break-words tabular-nums">
              {numberFormat.format(withoutWhitespace)}자
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={text.length === 0}
          onClick={() => {
            setText('');
            textareaRef.current?.focus();
          }}
        >
          <Eraser aria-hidden="true" />
          전체 지우기
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={text.length === 0}
          onClick={copyText}
        >
          <Copy aria-hidden="true" />
          전체 복사
        </Button>
      </div>
    </>
  );
}
