import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { ko } from 'date-fns/locale';
import type { PostLocale } from '@/lib/post-locale';
import { EnglishBadge } from './english-badge';

type Props = {
  drafts: { id: number; locale: PostLocale; title: string; updatedAt: Date }[];
  /** 임시저장 글 전체 개수. 목록은 최대 몇 건만 보여줄 수 있어 따로 받는다. */
  totalCount: number;
};

export function DraftQueueWidget({ drafts, totalCount }: Props) {
  return (
    <div className="rounded-2xl border p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">이어 쓸 글</h2>
        <span className="bg-status-draft text-foreground rounded-full px-2 text-xs">
          {totalCount}
        </span>
      </div>

      {drafts.length === 0 ? (
        <p className="text-muted-foreground py-4 text-center text-sm">
          이어 쓸 글이 없습니다.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {drafts.map((draft) => (
            <li key={`${draft.locale}-${draft.id}`}>
              <div className="flex items-center gap-1.5">
                {draft.locale === 'en' && <EnglishBadge />}
                <Link
                  href={`/admin/posts/${draft.id}/edit${draft.locale === 'en' ? '/en' : ''}`}
                  className="min-w-0 truncate text-sm font-medium hover:underline"
                >
                  {draft.title || '(제목 없음)'}
                </Link>
              </div>
              <p className="text-muted-foreground mt-0.5 text-xs">
                {formatDistanceToNow(new Date(draft.updatedAt), {
                  addSuffix: true,
                  locale: ko,
                })}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
