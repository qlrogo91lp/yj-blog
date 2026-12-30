import type { InferSelectModel } from 'drizzle-orm';
import { z } from 'zod';
import type { categories } from '@/db/schema';

// DB row 타입 (Drizzle 추론)
export type Category = InferSelectModel<typeof categories>;

/** 한국어 글에 함께 담는 카테고리. 영어 이름은 영어 글을 읽을 때만 쓴다 */
export type PostCategory = Omit<Category, 'nameEn'>;

// 카테고리 생성/수정 폼 스키마
export const categoryFormSchema = z.object({
  name: z
    .string()
    .min(1, '이름을 입력해주세요')
    .max(50, '이름은 50자 이하여야 합니다'),
  /** 영어 글에 보이는 이름. 비우면 한국어 이름이 보인다 */
  nameEn: z
    .string()
    .trim()
    .max(50, '영어 이름은 50자 이하여야 합니다')
    .optional(),
  slug: z
    .string()
    .min(1, 'slug를 입력해주세요')
    .max(100, 'slug는 100자 이하여야 합니다')
    .regex(/^[a-z0-9-]+$/, '영소문자, 숫자, 하이픈만 사용 가능합니다'),
  description: z.string().max(500, '설명은 500자 이하여야 합니다').optional(),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

/** 글 수를 함께 집계한 카테고리 (어드민 카테고리 보드용) */
export type CategoryWithCount = Category & { postCount: number };
