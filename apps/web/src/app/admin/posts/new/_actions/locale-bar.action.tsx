'use client';

import { ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { MakeEnglishButton } from '../../_components/make-english-button';
import { PostStatusBadge } from '../../_components/post-status-badge';
import { useNewPostStore } from '../_store';

type Props = { postId: number } & (
  | {
      locale: 'ko';
      /** 영어판이 없으면 null */
      englishStatus: 'draft' | 'published' | null;
    }
  | { locale: 'en'; koreanTitle: string }
);

/** 헤더와 도구 모음 사이에서 지금 어느 언어판을 고치는지 알리고 다른 언어판으로 잇는다 */
export function LocaleBarAction(props: Props) {
  // 이 화면에서 발행하거나 되돌리면 바로 바뀐다. 아직 저장하지 않은 영어판은 상태가 없다
  const savedStatus = useNewPostStore((s) =>
    s.english?.isSaved ? s.status : null
  );
  const editPath = `/admin/posts/${props.postId}/edit`;

  return (
    <div className="bg-muted flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2 text-sm">
      {props.locale === 'en' ? (
        <>
          <Badge>영어판</Badge>
          <span className="min-w-0 truncate font-medium">
            {props.koreanTitle || '(제목 없음)'}
          </span>
          {savedStatus && <PostStatusBadge status={savedStatus} />}
          <OtherLocaleLink href={editPath}>한국어판 열기</OtherLocaleLink>
        </>
      ) : (
        <>
          <span className="font-medium">한국어판</span>
          <span className="ml-auto flex items-center gap-2">
            {props.englishStatus ? (
              <>
                <PostStatusBadge status={props.englishStatus} />
                <OtherLocaleLink href={`${editPath}/en`}>
                  영어판 열기
                </OtherLocaleLink>
              </>
            ) : (
              <MakeEnglishButton postId={props.postId} />
            )}
          </span>
        </>
      )}
    </div>
  );
}

/** 두 언어판을 나란히 놓고 볼 수 있게 새 탭으로 연다. 쓰던 글도 그대로 남는다 */
function OtherLocaleLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-muted-foreground hover:text-foreground ml-auto inline-flex items-center gap-1"
    >
      {children}
      <ExternalLink size={14} />
    </a>
  );
}
