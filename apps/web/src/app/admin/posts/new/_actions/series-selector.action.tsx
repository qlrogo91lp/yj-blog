'use client';

import { Select, SelectContent, SelectValue } from '@/components/ui/select';
import type { SeriesWithMeta } from '@/types';
import {
  EditorSelectItem,
  EditorSelectTrigger,
} from '../_components/editor-select';
import { useNewPostStore } from '../_store';

type Props = {
  seriesList: SeriesWithMeta[];
};

export function SeriesSelectorAction({ seriesList }: Props) {
  const seriesId = useNewPostStore((s) => s.seriesId);
  const setSeriesId = useNewPostStore((s) => s.setSeriesId);

  return (
    <Select
      value={seriesId?.toString() ?? 'none'}
      onValueChange={(value) =>
        setSeriesId(value === 'none' ? null : Number(value))
      }
    >
      <EditorSelectTrigger className="w-full gap-1 px-2.5 sm:w-48 sm:gap-2 sm:px-3">
        <SelectValue placeholder="시리즈 선택" />
      </EditorSelectTrigger>
      <SelectContent>
        <EditorSelectItem value="none">시리즈 없음</EditorSelectItem>
        {seriesList.map((s) => (
          <EditorSelectItem key={s.id} value={s.id.toString()}>
            {s.name}
          </EditorSelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
