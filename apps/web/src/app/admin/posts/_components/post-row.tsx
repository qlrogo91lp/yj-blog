import Image from 'next/image';
import Link from 'next/link';
import { format, formatDistanceToNow } from 'date-fns';
import { ko } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import type { AdminPostRow } from '@/types';
import { PostActionsCellAction } from '../_actions/post-actions-cell.action';
import { PostStatusToggleAction } from '../_actions/post-status-toggle.action';
import { MakeEnglishCell } from './make-english-cell';
import { PostStatusBadge } from './post-status-badge';

type Props = {
  post: AdminPostRow;
};

export function PostRow({ post }: Props) {
  const { english } = post;
  const isDraft = post.status === 'draft';
  const isEnglishPublished = english?.status === 'published';
  const href = isDraft ? `/admin/posts/${post.id}/edit` : `/posts/${post.slug}`;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border p-4 lg:flex-nowrap">
      <div className="bg-muted text-muted-foreground relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl text-center text-xs sm:size-20">
        {post.thumbnailUrl ? (
          <Image
            src={post.thumbnailUrl}
            alt={post.title || '썸네일'}
            fill
            sizes="80px"
            className="object-cover"
          />
        ) : (
          '대표 사진 없음'
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {/* 미리 읽는 중에 글을 내리면, 내리기 전에 읽은 화면이 늦게 저장돼 내린 글이 계속 열린다 */}
          <Link
            href={href}
            prefetch={false}
            className={
              post.title
                ? 'font-semibold hover:underline'
                : 'text-muted-foreground font-semibold italic hover:underline'
            }
          >
            {post.title || '(제목 없음)'}
          </Link>
          {post.category && (
            <Badge variant="secondary">{post.category.name}</Badge>
          )}
          {isDraft &&
            (isEnglishPublished ? (
              <Badge>영어판만 공개 중</Badge>
            ) : (
              <PostStatusBadge status="draft" />
            ))}
          {english?.status === 'draft' && (
            <Badge className="bg-status-draft text-foreground">
              영어판 임시저장
            </Badge>
          )}
        </div>

        {post.excerpt && (
          <p className="text-muted-foreground mt-1 line-clamp-1 text-sm">
            {post.excerpt}
          </p>
        )}

        <p className="text-muted-foreground mt-1.5 text-xs">
          {isDraft ? (
            <>
              본문 {post.content.length}자 ·{' '}
              {formatDistanceToNow(new Date(post.updatedAt), {
                addSuffix: true,
                locale: ko,
              })}{' '}
              자동 저장
              {isEnglishPublished &&
                ` · 영어 조회 ${english.views.toLocaleString()}`}
            </>
          ) : (
            <>
              {post.publishedAt &&
                format(new Date(post.publishedAt), 'M월 d일', { locale: ko })}
              {' · '}조회 {isEnglishPublished && '한국어 '}
              {post.views.toLocaleString()}
              {isEnglishPublished && `, 영어 ${english.views.toLocaleString()}`}
              {' · '}댓글 {post.commentCount}
              {post.tagNames.length > 0 &&
                ` · ${post.tagNames.map((name) => `#${name}`).join(' ')}`}
            </>
          )}
        </p>
      </div>

      <div className="flex w-full shrink-0 items-center justify-end gap-3 lg:w-auto">
        <PostActionsCellAction
          postId={post.id}
          postTitle={post.title}
          slug={post.slug}
          englishStatus={english?.status ?? null}
        />
        <PostStatusToggleAction
          locale="ko"
          postId={post.id}
          status={post.status}
        />
        {english ? (
          <PostStatusToggleAction
            locale="en"
            postId={post.id}
            status={english.status}
          />
        ) : (
          <MakeEnglishCell postId={post.id} />
        )}
      </div>
    </li>
  );
}
