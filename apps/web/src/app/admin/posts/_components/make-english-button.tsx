import Link from 'next/link';
import { Plus } from 'lucide-react';
import { EditorButton } from '../new/_components/editor-button';

type Props = { postId: number };

/** 누르면 영어판 편집 화면이 열린다. 거기서 처음 저장하기 전에는 영어판이 생기지 않는다 */
export function MakeEnglishButton({ postId }: Props) {
  return (
    <EditorButton variant="outline" className="rounded-full" asChild>
      <Link href={`/admin/posts/${postId}/edit/en`}>
        <Plus />
        영어판 만들기
      </Link>
    </EditorButton>
  );
}
