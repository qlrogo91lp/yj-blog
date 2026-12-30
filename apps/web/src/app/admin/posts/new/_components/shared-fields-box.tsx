import Image from 'next/image';
import Link from 'next/link';

type Props = {
  postId: number;
  thumbnailUrl: string | null;
  category: { name: string; nameEn: string | null } | null;
  seriesName: string | null;
};

/** 영어판 편집 화면에서 한국어판의 대표 사진, 카테고리, 시리즈를 보여 주기만 한다 */
export function SharedFieldsBox({
  postId,
  thumbnailUrl,
  category,
  seriesName,
}: Props) {
  const categoryName =
    category &&
    (category.nameEn ? `${category.name}(${category.nameEn})` : category.name);
  const summary = [
    categoryName ?? '카테고리 없음',
    seriesName ?? '시리즈 없음',
    ...(thumbnailUrl ? [] : ['대표 사진 없음']),
  ].join(' · ');

  return (
    <div className="mb-2">
      <p className="text-muted-foreground mb-2 text-[13px]">
        한국어판과 함께 쓰는 설정
      </p>
      <div className="bg-muted flex min-h-10 items-center gap-x-3 rounded-md px-1 pr-3 text-[15px]">
        {thumbnailUrl && (
          <Image
            src={thumbnailUrl}
            alt="대표 사진"
            width={56}
            height={32}
            className="h-8 w-14 shrink-0 rounded-sm object-cover"
          />
        )}
        <span className={thumbnailUrl ? 'truncate' : 'truncate pl-2'}>
          {summary}
        </span>
        <Link
          href={`/admin/posts/${postId}/edit`}
          aria-label="한국어판에서 바꾸기"
          className="text-muted-foreground hover:text-foreground ml-auto inline-flex h-10 shrink-0 items-center underline underline-offset-4"
        >
          <span className="hidden sm:inline">한국어판에서&nbsp;</span>바꾸기
        </Link>
      </div>
    </div>
  );
}
