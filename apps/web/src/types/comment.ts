import type { InferSelectModel } from 'drizzle-orm';
import { z } from 'zod';
import type { comments } from '@/db/schema';

// DB row 타입 (Drizzle 추론)
export type Comment = InferSelectModel<typeof comments>;

type CommentViewKey =
  | 'id'
  | 'postId'
  | 'authorName'
  | 'content'
  | 'isDeleted'
  | 'isAuthor'
  | 'createdAt';

// 화면(클라이언트 컴포넌트)에 넘기는 댓글. 나머지 칸을 never로 막아
// DB row(Comment)를 그대로 넘기면 타입 오류가 난다
export type CommentView = Pick<Comment, CommentViewKey> & {
  [K in Exclude<keyof Comment, CommentViewKey>]?: never;
};

// 대댓글을 포함한 트리 구조
export type CommentWithReplies = CommentView & {
  replies: CommentWithReplies[];
};

// 관리자 댓글 스레드 — 최상위 댓글과 그에 속한 답글들, post 정보 포함
export type AdminCommentThread = CommentView & {
  postTitle: string;
  postSlug: string;
  replies: CommentView[];
};

// 댓글 작성 폼 스키마 (password는 평문 — actions에서 bcrypt 해싱)
export const commentFormSchema = z.object({
  authorName: z
    .string()
    .min(1, '이름을 입력해주세요')
    .max(50, '이름은 50자 이하여야 합니다'),
  email: z
    .string()
    .email('올바른 이메일 형식이 아닙니다')
    .optional()
    .or(z.literal('')),
  password: z
    .string()
    .min(4, '비밀번호는 최소 4자 이상이어야 합니다')
    .max(100, '비밀번호는 100자 이하여야 합니다'),
  content: z
    .string()
    .min(1, '댓글을 입력해주세요')
    .max(2000, '댓글은 2000자 이하여야 합니다'),
  parentId: z.number().int().positive().nullable().optional(),
});

export type CommentFormValues = z.infer<typeof commentFormSchema>;

// 댓글 수정/삭제 시 비밀번호 검증 스키마
export const commentPasswordSchema = z.object({
  password: z.string().min(1, '비밀번호를 입력해주세요'),
});

export type CommentPasswordValues = z.infer<typeof commentPasswordSchema>;

// 관리자 답글 폼 스키마 — 작성자명·비밀번호는 서버에서 고정하므로 content만 받는다
export const adminReplyFormSchema = z.object({
  content: z
    .string()
    .min(1, '답글을 입력해주세요')
    .max(2000, '답글은 2000자 이하여야 합니다'),
});

export type AdminReplyFormValues = z.infer<typeof adminReplyFormSchema>;
