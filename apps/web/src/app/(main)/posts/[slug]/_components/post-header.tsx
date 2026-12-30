import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { PostLocale } from '@/lib/post-locale';
import type { PostWithCategoryAndTags } from '@/types';
import { postCopy } from '../_utils/post-copy';
import { LocaleSwitch } from './locale-switch';

type Props = {
  post: Pick<
    PostWithCategoryAndTags,
    'title' | 'slug' | 'views' | 'publishedAt' | 'tags'
  > & { category: { name: string } | null };
  locale: PostLocale;
  /** 다른 언어판도 발행돼 있는지. 아니면 전환 버튼을 그리지 않는다 */
  hasOtherLocale: boolean;
};

export function PostHeader({ post, locale, hasOtherLocale }: Props) {
  const copy = postCopy[locale];
  const publishedAt = post.publishedAt
    ? copy.formatDate(new Date(post.publishedAt))
    : null;

  return (
    <header className="mb-10">
      <div className="mb-8 flex items-center justify-between gap-4">
        <Link
          href="/posts"
          className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
        >
          <span className="flex size-7 items-center justify-center rounded-full border">
            <ChevronLeft size={14} />
          </span>
          {copy.back}
        </Link>
        {hasOtherLocale && <LocaleSwitch slug={post.slug} locale={locale} />}
      </div>

      {post.category && (
        <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <span className="text-primary">◆</span>
          {post.category.name}
        </p>
      )}

      <h1 className="mb-6 text-4xl font-bold leading-tight sm:text-5xl">
        {post.title}
      </h1>

      <div className="mb-6 flex items-center gap-3 text-sm text-muted-foreground">
        {publishedAt && (
          <>
            <time>{publishedAt}</time>
            <span>·</span>
          </>
        )}
        <span>{copy.views(post.views)}</span>
      </div>

      {post.tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {post.tags.map((tag) => {
            const badge = (
              <Badge key={tag.id} variant="outline" className="rounded-full">
                #{tag.name}
              </Badge>
            );
            // 태그 화면은 한국어 글만 보여 주므로 영어 글에서는 링크하지 않는다
            return locale === 'en' ? (
              badge
            ) : (
              <Link key={tag.id} href={`/tags/${tag.slug}`}>
                {badge}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
