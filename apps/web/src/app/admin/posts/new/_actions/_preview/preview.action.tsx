'use client';

import { ArticleContainer } from '@/components/layout/article-container';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useNewPostStore } from '../../_store';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function PreviewDialogAction({ open, onOpenChange }: Props) {
  const title = useNewPostStore((s) => s.title);
  const content = useNewPostStore((s) => s.content);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/*
        본문이 실제 글과 같은 폭(--article-width)이 되도록 창은 넓은 사진(--content-width)까지
        담고, 좌우 여백 없이 안쪽 영역만 스크롤한다. 테두리 대신 ring을 써 폭을 차지하지 않게 한다.
      */}
      <DialogContent className="flex max-h-[80vh] max-w-full flex-col gap-0 overflow-hidden border-0 p-0 ring-1 ring-border sm:max-w-[calc(var(--content-width)+4rem)]">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>미리보기</DialogTitle>
          <DialogDescription className="sr-only">
            작성 중인 글의 미리보기입니다
          </DialogDescription>
        </DialogHeader>
        {/* 스크롤바 모양과 자리를 실제 글 화면(html)과 같게 둔다 */}
        {/* tabIndex로 창을 열 때 초점을 받아 방향키·PageDown·End가 바로 듣게 한다 */}
        <div
          role="region"
          aria-label="미리보기 본문"
          tabIndex={0}
          className="min-h-0 overflow-y-auto py-8 outline-none [scrollbar-color:var(--border)_transparent] [scrollbar-gutter:stable] [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          <ArticleContainer>
            <article>
              <h1 className="mb-6 text-4xl leading-tight font-bold sm:text-5xl">
                {title || '제목 없음'}
              </h1>
              <div
                className="prose prose-neutral max-w-none dark:prose-invert"
                dangerouslySetInnerHTML={{ __html: content }}
              />
            </article>
          </ArticleContainer>
        </div>
      </DialogContent>
    </Dialog>
  );
}
