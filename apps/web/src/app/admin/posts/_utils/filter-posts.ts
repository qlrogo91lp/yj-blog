import type { AdminPostRow } from '@/types';

type PostStatus = AdminPostRow['status'];
type Row = Pick<AdminPostRow, 'status' | 'english'>;

/** 두 언어판 중 하나라도 그 상태인 글만 남긴다 */
export function filterPosts<T extends Row>(
  posts: T[],
  status: PostStatus | 'all'
): T[] {
  if (status === 'all') return posts;
  return posts.filter(
    (post) => post.status === status || post.english?.status === status
  );
}

/** 목록 위의 개수. 한국어판을 기준으로 세고, 영어판은 있을 때만 끝에 덧붙인다 */
export function describePostCounts(posts: Row[]): string {
  const publishedCount = posts.filter((p) => p.status === 'published').length;
  const englishCount = posts.filter((p) => p.english).length;
  return [
    `전체 ${posts.length}개`,
    `발행 ${publishedCount}개`,
    `임시저장 ${posts.length - publishedCount}개`,
    ...(englishCount > 0 ? [`영어판 ${englishCount}개`] : []),
  ].join(' · ');
}
