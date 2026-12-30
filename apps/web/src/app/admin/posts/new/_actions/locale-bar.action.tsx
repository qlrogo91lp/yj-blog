'use client';

import { ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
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

const badgeClassName = 'px-2.5 text-[13px]';

/** 헤더와 도구 모음 사이에서 지금 어느 언어판을 고치는지 알리고 다른 언어판으로 잇는다 */
export function LocaleBarAction(props: Props) {
  // 이 화면에서 발행하거나 되돌리면 바로 바뀐다. 아직 저장하지 않은 영어판은 상태가 없다
  const savedStatus = useNewPostStore((s) =>
    s.english?.isSaved ? s.status : null
  );
  const editPath = `/admin/posts/${props.postId}/edit`;

  return (
    <div className="bg-muted -mx-8 flex items-center gap-x-3 border-b px-4 py-1 text-[15px] sm:mx-0">
      <Badge className={badgeClassName}>
        {props.locale === 'en' ? '영어판' : '한국어판'}
      </Badge>
      {props.locale === 'en' ? (
        <>
          <span className="min-w-0 truncate font-medium">
            {props.koreanTitle || '(제목 없음)'}
          </span>
          {savedStatus && (
            <PostStatusBadge status={savedStatus} className={badgeClassName} />
          )}
          <OtherLocaleLink href={editPath} isCompact>
            한국어판 열기
          </OtherLocaleLink>
        </>
      ) : props.englishStatus ? (
        <>
          <PostStatusBadge
            status={props.englishStatus}
            prefix="영어판"
            className={cn(badgeClassName, 'ml-auto')}
          />
          <OtherLocaleLink href={`${editPath}/en`}>영어판 열기</OtherLocaleLink>
        </>
      ) : (
        <span className="ml-auto">
          <MakeEnglishButton postId={props.postId} />
        </span>
      )}
    </div>
  );
}

/** 두 언어판을 나란히 놓고 볼 수 있게 새 탭으로 연다. 쓰던 글도 그대로 남는다 */
function OtherLocaleLink({
  href,
  isCompact = false,
  children,
}: {
  href: string;
  /** 글 제목과 한 줄에 들어가도록 휴대폰에서는 그림만 남기고 오른쪽 끝에 붙인다 */
  isCompact?: boolean;
  children: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={children}
      className={cn(
        'text-muted-foreground hover:text-foreground inline-flex h-10 shrink-0 items-center gap-1.5',
        isCompact && 'ml-auto'
      )}
    >
      <span className={cn(isCompact && 'hidden sm:inline')}>{children}</span>
      <ExternalLink size={16} />
    </a>
  );
}
