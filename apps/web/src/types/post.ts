import type { InferSelectModel } from 'drizzle-orm';
import { z } from 'zod';
import type { posts } from '@/db/schema';
import type { PostCategory } from './category';
import type { TagSummary } from './tag';

// DB row 타입 (Drizzle 추론)
export type Post = InferSelectModel<typeof posts>;

// 목록/상세 페이지용 (category join)
export type PostWithCategory = Post & {
  category: PostCategory | null;
};

// 태그 포함 타입
export type PostWithTags = Post & {
  tags: TagSummary[];
};

// 카테고리 + 태그 포함 타입
export type PostWithCategoryAndTags = Post & {
  category: PostCategory | null;
  tags: TagSummary[];
};

/** 어드민 글 목록 행 — 카테고리 + 댓글 수 + 태그명 집계 + 영어판 상태 */
export type AdminPostRow = PostWithCategory & {
  commentCount: number;
  tagNames: string[];
  /** 영어판이 없으면 null */
  english: { status: 'draft' | 'published'; views: number } | null;
};

// 글 생성/수정 폼 스키마
export const postFormSchema = z.object({
  title: z
    .string()
    .min(1, '제목을 입력해주세요')
    .max(200, '제목은 200자 이하여야 합니다'),
  slug: z
    .string()
    .min(1, 'slug를 입력해주세요')
    .max(200, 'slug는 200자 이하여야 합니다')
    .regex(
      /^[a-z0-9\uAC00-\uD7A3-]+$/,
      '영소문자, 숫자, 한글, 하이픈만 사용 가능합니다'
    ),
  content: z.string().min(1, '내용을 입력해주세요'),
  contentFormat: z.enum(['markdown', 'html']),
  excerpt: z.string().max(500, '요약은 500자 이하여야 합니다').optional(),
  thumbnailUrl: z.string().nullable().optional(),
  status: z.enum(['draft', 'published']),
  categoryId: z.number().int().positive().nullable(),
  seriesId: z.number().int().positive().nullable(),
  metaTitle: z
    .string()
    .max(100, 'meta 제목은 100자 이하여야 합니다')
    .optional(),
});

export type PostFormValues = z.infer<typeof postFormSchema>;

/** 영어판 저장. slug, 썸네일, 카테고리, 시리즈는 한국어판의 것을 쓰므로 받지 않는다 */
export const translationFormSchema = postFormSchema.pick({
  title: true,
  content: true,
  excerpt: true,
  metaTitle: true,
});

/** 편집 화면에 채우는 영어판 */
export type EnglishDraft = {
  title: string;
  content: string;
  excerpt: string;
  metaTitle: string;
  tagIds: number[];
  status: 'draft' | 'published';
  publishedAt: Date | null;
  updatedAt: Date;
  /** 이 내용을 본 화면이 저장할 때 함께 보내는 표시. saveTranslation을 참고 */
  seen: string[];
};
