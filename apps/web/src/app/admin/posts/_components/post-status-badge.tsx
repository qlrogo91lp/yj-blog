import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type Props = {
  status: 'draft' | 'published';
  /** 상태 앞에 붙이는 말. 어느 언어판의 상태인지 알릴 때 쓴다 */
  prefix?: string;
  className?: string;
};

export function PostStatusBadge({ status, prefix, className }: Props) {
  const isPublished = status === 'published';
  const label = isPublished ? '발행 중' : '임시저장';

  return (
    <Badge
      className={cn(
        isPublished
          ? 'bg-status-published text-white'
          : 'bg-status-draft text-foreground',
        className
      )}
    >
      {prefix ? `${prefix} ${label}` : label}
    </Badge>
  );
}
