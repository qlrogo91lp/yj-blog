import type { Category, SeriesWithMeta } from '@/types';
import { CategorySelectorAction } from '../_actions/category-selector.action';
import { SeriesSelectorAction } from '../_actions/series-selector.action';

type Props = {
  categories: Category[];
  seriesList: SeriesWithMeta[];
  /** 영어판이 있으면 여기서 바꾼 것이 영어판에도 보인다고 알린다 */
  hasEnglish?: boolean;
};

/** 한국어판 편집 화면의 카테고리와 시리즈 */
export function ClassificationFields({
  categories,
  seriesList,
  hasEnglish = false,
}: Props) {
  return (
    <div className="mb-2">
      {hasEnglish && (
        <p className="text-muted-foreground mb-2 text-[13px]">
          영어판과 함께 쓰는 설정 (대표 사진도 함께 씁니다)
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <CategorySelectorAction categories={categories} />
        <SeriesSelectorAction seriesList={seriesList} />
      </div>
    </div>
  );
}
