import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Props = { postId: number };

/** 영어판이 없는 글에서 영어 스위치 자리에 놓는다. 누르면 영어판 편집 화면이 열린다 */
export function MakeEnglishCell({ postId }: Props) {
  return (
    <div className="flex w-14 flex-col items-center gap-1">
      <span className="text-xs font-medium">영어</span>
      <Button variant="outline" size="xs" className="border-dashed" asChild>
        <Link
          href={`/admin/posts/${postId}/edit/en`}
          aria-label="영어판 만들기"
        >
          <Plus />
        </Link>
      </Button>
      <span className="text-muted-foreground text-xs">만들기</span>
    </div>
  );
}
