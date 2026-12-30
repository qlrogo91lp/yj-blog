import { format } from 'date-fns';
import { ko as koLocale } from 'date-fns/locale';
import type { PostLocale } from '@/lib/post-locale';

const ko = {
  back: '목록으로',
  formatDate: (date: Date) =>
    format(date, 'yyyy년 M월 d일', { locale: koLocale }),
  views: (count: number) => `${count.toLocaleString()}회 조회`,
  contents: '목차',

  commentCount: (count: number) => `댓글 ${count}개`,
  noComments: '아직 댓글이 없습니다.',
  writeComment: '댓글 작성',
  name: '이름 *',
  namePlaceholder: '작성자 이름',
  password: '비밀번호 *',
  passwordPlaceholder: '수정·삭제 시 사용',
  email: '이메일 (선택 — 답글 알림 수신)',
  emailPlaceholder: '답글이 달리면 알려드립니다',
  comment: '내용 *',
  commentPlaceholder: '댓글을 입력해주세요',
  submit: '댓글 등록',
  submitting: '등록 중...',
  reply: '답글',
  cancel: '취소',
  delete: '삭제',
  deleting: '삭제 중...',
  author: '작성자',
  formatDateTime: (date: Date) =>
    format(date, 'yyyy.M.d HH:mm', { locale: koLocale }),
  deletedComment: '삭제된 댓글입니다.',
  deleteComment: '댓글 삭제',
  deletePasswordPlaceholder: '댓글 작성 시 입력한 비밀번호',

  imageViewer: '이미지 확대 보기',
  image: '이미지',
  zoomIn: '확대',
  zoomOut: '축소',
  previousPhoto: '이전 사진',
  nextPhoto: '다음 사진',

  wrongPassword: '비밀번호가 올바르지 않습니다',
  commentNotFound: '댓글을 찾을 수 없습니다',
  commentFailed: '댓글 작성에 실패했습니다',
};

export type PostCopy = typeof ko;

const en: PostCopy = {
  back: 'All posts',
  formatDate: (date) => format(date, 'MMMM d, yyyy'),
  views: (count) =>
    `${count.toLocaleString('en-US')} ${count === 1 ? 'view' : 'views'}`,
  contents: 'Contents',

  commentCount: (count) => `${count} ${count === 1 ? 'comment' : 'comments'}`,
  noComments: 'No comments yet.',
  writeComment: 'Leave a comment',
  name: 'Name *',
  namePlaceholder: 'Your name',
  password: 'Password *',
  passwordPlaceholder: 'Needed to delete',
  email: 'Email (optional, for reply notifications)',
  emailPlaceholder: "We'll email you when someone replies",
  comment: 'Comment *',
  commentPlaceholder: 'Write your comment',
  submit: 'Post comment',
  submitting: 'Posting...',
  reply: 'Reply',
  cancel: 'Cancel',
  delete: 'Delete',
  deleting: 'Deleting...',
  author: 'Author',
  formatDateTime: (date) => format(date, 'MMM d, yyyy, HH:mm'),
  deletedComment: 'This comment was deleted.',
  deleteComment: 'Delete comment',
  deletePasswordPlaceholder: 'Password you used for this comment',

  imageViewer: 'Image viewer',
  image: 'Image',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  previousPhoto: 'Previous photo',
  nextPhoto: 'Next photo',

  wrongPassword: 'Incorrect password',
  commentNotFound: 'Comment not found',
  commentFailed: "Couldn't post your comment",
};

/** 글 화면에서 본문이 아닌 글자. 댓글 입력값 오류는 types/comment.ts에 있다. */
export const postCopy: Record<PostLocale, PostCopy> = { ko, en };
