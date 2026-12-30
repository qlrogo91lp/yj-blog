'use client';

import { useMemo } from 'react';
import type { EnglishDraft, Post } from '@/types';
import { useOpenPost } from '../_hooks/useOpenPost';

type Props = {
  post: Pick<
    Post,
    'id' | 'slug' | 'categoryId' | 'seriesId' | 'thumbnailUrl' | 'updatedAt'
  >;
  /** 저장된 영어판. 없으면 한국어 본문으로 채운 빈 영어판을 연다 */
  english: EnglishDraft | null;
  /** 한국어 본문 HTML */
  koreanContent: string;
};

export function TranslationInitHandler({
  post,
  english,
  koreanContent,
}: Props) {
  const server = useMemo(
    () => ({
      postId: post.id,
      slug: post.slug,
      categoryId: post.categoryId,
      seriesId: post.seriesId,
      thumbnailUrl: post.thumbnailUrl,
      title: english?.title ?? '',
      content: english?.content ?? koreanContent,
      excerpt: english?.excerpt ?? '',
      metaTitle: english?.metaTitle ?? '',
      tagIds: english?.tagIds ?? [],
      status: english?.status ?? ('draft' as const),
      publishedAt: english?.publishedAt ?? null,
      english: { isSaved: english !== null, seen: english?.seen ?? [] },
    }),
    [post, english, koreanContent]
  );
  useOpenPost(server, english?.updatedAt ?? post.updatedAt);

  return null;
}
