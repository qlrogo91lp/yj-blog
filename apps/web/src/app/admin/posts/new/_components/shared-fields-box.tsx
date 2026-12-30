import Image from 'next/image';
import Link from 'next/link';

type Props = {
  postId: number;
  thumbnailUrl: string | null;
  category: { name: string; nameEn: string | null } | null;
  seriesName: string | null;
};

/** 영어판 편집 화면에서 한국어판의 카테고리, 시리즈, 썸네일을 보여 주기만 한다 */
export function SharedFieldsBox({
  postId,
  thumbnailUrl,
  category,
  seriesName,
}: Props) {
  const categoryName =
    category &&
    (category.nameEn ? `${category.name}(${category.nameEn})` : category.name);

  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border p-3 sm:flex-nowrap">
      <div className="bg-muted text-muted-foreground relative flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md text-xs">
        {thumbnailUrl ? (
          <Image
            src={thumbnailUrl}
            alt="썸네일"
            fill
            sizes="96px"
            className="object-cover"
          />
        ) : (
          '썸네일 없음'
        )}
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">한국어판과 함께 쓰는 항목</p>
        <p className="text-muted-foreground mt-0.5">
          {`카테고리 ${categoryName ?? '없음'} · 시리즈 ${seriesName ?? '없음'} · 썸네일`}
        </p>
      </div>
      <Link
        href={`/admin/posts/${postId}/edit`}
        className="text-muted-foreground hover:text-foreground w-full shrink-0 text-right text-sm underline underline-offset-4 sm:w-auto"
      >
        한국어판에서 바꾸기
      </Link>
    </div>
  );
}
