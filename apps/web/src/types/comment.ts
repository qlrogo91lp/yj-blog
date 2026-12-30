import type { InferSelectModel } from 'drizzle-orm';
import { z } from 'zod';
import type { comments } from '@/db/schema';
import type { PostLocale } from '@/lib/post-locale';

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
  /** 글 링크가 가리킬 언어판. 영어판만 공개된 글이면 'en' */
  postLocale: PostLocale;
  replies: CommentView[];
};

const commentMessages = {
  ko: {
    nameRequired: '이름을 입력해주세요',
    nameTooLong: '이름은 50자 이하여야 합니다',
    invalidEmail: '올바른 이메일 형식이 아닙니다',
    passwordTooShort: '비밀번호는 최소 4자 이상이어야 합니다',
    passwordTooLong: '비밀번호는 100자 이하여야 합니다',
    contentRequired: '댓글을 입력해주세요',
    contentTooLong: '댓글은 2000자 이하여야 합니다',
    passwordRequired: '비밀번호를 입력해주세요',
  },
  en: {
    nameRequired: 'Enter your name',
    nameTooLong: 'Name must be 50 characters or fewer',
    invalidEmail: 'Enter a valid email address',
    passwordTooShort: 'Password must be at least 4 characters',
    passwordTooLong: 'Password must be 100 characters or fewer',
    contentRequired: 'Enter a comment',
    contentTooLong: 'Comment must be 2,000 characters or fewer',
    passwordRequired: 'Enter your password',
  },
} satisfies Record<PostLocale, Record<string, string>>;

// 댓글 작성 폼 스키마 (password는 평문 — actions에서 bcrypt 해싱)
export const createCommentFormSchema = (locale: PostLocale) => {
  const messages = commentMessages[locale];

  return z.object({
    authorName: z
      .string()
      .min(1, messages.nameRequired)
      .max(50, messages.nameTooLong),
    email: z.string().email(messages.invalidEmail).optional().or(z.literal('')),
    password: z
      .string()
      .min(4, messages.passwordTooShort)
      .max(100, messages.passwordTooLong),
    content: z
      .string()
      .min(1, messages.contentRequired)
      .max(2000, messages.contentTooLong),
    parentId: z.number().int().positive().nullable().optional(),
  });
};

export type CommentFormValues = z.infer<
  ReturnType<typeof createCommentFormSchema>
>;

// 댓글 수정/삭제 시 비밀번호 검증 스키마
export const createCommentPasswordSchema = (locale: PostLocale) =>
  z.object({
    password: z.string().min(1, commentMessages[locale].passwordRequired),
  });

export type CommentPasswordValues = z.infer<
  ReturnType<typeof createCommentPasswordSchema>
>;

// 관리자 답글 폼 스키마 — 작성자명·비밀번호는 서버에서 고정하므로 content만 받는다
export const adminReplyFormSchema = z.object({
  content: z
    .string()
    .min(1, '답글을 입력해주세요')
    .max(2000, '답글은 2000자 이하여야 합니다'),
});

export type AdminReplyFormValues = z.infer<typeof adminReplyFormSchema>;
