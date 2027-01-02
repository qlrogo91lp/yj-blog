'use client';

import { Select, SelectContent, SelectValue } from '@/components/ui/select';
import type { Category } from '@/types';
import {
  EditorSelectItem,
  EditorSelectTrigger,
} from '../_components/editor-select';
import { useNewPostStore } from '../_store';

type Props = {
  categories: Category[];
};

export function CategorySelectorAction({ categories }: Props) {
  const categoryId = useNewPostStore((s) => s.categoryId);
  const setCategoryId = useNewPostStore((s) => s.setCategoryId);

  return (
    <Select
      value={categoryId?.toString() ?? 'none'}
      onValueChange={(value) =>
        setCategoryId(value === 'none' ? null : Number(value))
      }
    >
      <EditorSelectTrigger className="w-full gap-1 px-2.5 sm:w-48 sm:gap-2 sm:px-3">
        <SelectValue placeholder="카테고리 선택" />
      </EditorSelectTrigger>
      <SelectContent>
        <EditorSelectItem value="none">카테고리 없음</EditorSelectItem>
        {categories.map((cat) => (
          <EditorSelectItem key={cat.id} value={cat.id.toString()}>
            {cat.name}
          </EditorSelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
