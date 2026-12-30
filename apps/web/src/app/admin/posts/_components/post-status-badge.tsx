import { Badge } from '@/components/ui/badge';

type Props = { status: 'draft' | 'published' };

export function PostStatusBadge({ status }: Props) {
  return status === 'published' ? (
    <Badge className="bg-status-published text-white">발행 중</Badge>
  ) : (
    <Badge className="bg-status-draft text-foreground">임시저장</Badge>
  );
}
