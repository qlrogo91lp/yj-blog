'use client';

import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import type { TagSummary } from '@/types';
import { addTag } from '../_services/add-tag';
import { useNewPostStore } from '../_store';

type Props = {
  allTags: TagSummary[];
};

export function TagSelectorAction({ allTags: savedTags }: Props) {
  const tagIds = useNewPostStore((s) => s.tagIds);
  const setTagIds = useNewPostStore((s) => s.setTagIds);
  const runEdit = useNewPostStore((s) => s.runEdit);

  /** 여기서 만든 태그. 서버의 목록이 새로 내려오면 그쪽에도 들어 있다 */
  const [createdTags, setCreatedTags] = useState<TagSummary[]>([]);
  const allTags = [
    ...savedTags,
    ...createdTags.filter((tag) => !savedTags.some((t) => t.id === tag.id)),
  ];
  const [input, setInput] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedTags = allTags.filter((t) => tagIds.includes(t.id));

  const filtered = input.trim()
    ? allTags.filter(
        (t) =>
          t.name.toLowerCase().includes(input.toLowerCase()) &&
          !tagIds.includes(t.id)
      )
    : allTags.filter((t) => !tagIds.includes(t.id));

  const selectTag = (tag: TagSummary) => {
    setTagIds([...tagIds, tag.id]);
    setInput('');
  };

  const removeTag = (id: number) => {
    setTagIds(tagIds.filter((tid) => tid !== id));
  };

  const createTag = (name: string) =>
    runEdit(async (isCurrent) => {
      const result = await addTag(name).catch(() => ({
        success: false as const,
        error: '태그 생성에 실패했습니다',
      }));
      if (!isCurrent()) return;
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      const { tag } = result;
      setCreatedTags((prev) =>
        prev.some((t) => t.id === tag.id) ? prev : [...prev, tag]
      );
      // 답을 기다리는 사이 바뀐 태그와 입력 중인 다음 태그를 지우지 않는다
      const latest = useNewPostStore.getState().tagIds;
      if (!latest.includes(tag.id)) setTagIds([...latest, tag.id]);
      setInput((current) => (current.trim() === name ? '' : current));
    });

  const handleKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = input.trim();
      if (!trimmed) return;

      const exact = allTags.find(
        (t) => t.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (exact) {
        if (!tagIds.includes(exact.id)) selectTag(exact);
        return;
      }

      await createTag(trimmed);
    }

    if (e.key === 'Backspace' && !input && tagIds.length > 0) {
      removeTag(tagIds[tagIds.length - 1]);
    }
  };

  return (
    <div className="mb-4 w-full max-w-md">
      <div className="relative">
        <Input
          ref={inputRef}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setTimeout(() => setIsOpen(false), 150)}
          onKeyDown={handleKeyDown}
          placeholder="태그를 입력하세요"
          className="border-0 border-b rounded-none px-0 shadow-none focus-visible:ring-0 bg-transparent text-sm"
        />
        {isOpen && (filtered.length > 0 || input.trim()) && (
          <div className="absolute left-0 top-full z-50 w-full rounded-md border bg-popover shadow-md mt-1">
            {filtered.slice(0, 8).map((tag) => (
              <button
                key={tag.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectTag(tag);
                }}
                className="w-full px-3 py-1.5 text-left text-sm hover:bg-accent"
              >
                {tag.name}
              </button>
            ))}
            {input.trim() &&
              !allTags.find(
                (t) => t.name.toLowerCase() === input.trim().toLowerCase()
              ) && (
                <div className="px-3 py-1.5 text-xs text-muted-foreground border-t">
                  Enter로 &quot;{input.trim()}&quot; 생성
                </div>
              )}
          </div>
        )}
      </div>
      {selectedTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {selectedTags.map((tag) => (
            <Badge key={tag.id} variant="secondary" className="gap-1 pr-1">
              {tag.name}
              <button
                type="button"
                onClick={() => removeTag(tag.id)}
                className="rounded-full hover:bg-muted cursor-pointer"
              >
                <X size={12} />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
