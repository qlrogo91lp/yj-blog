'use client';

import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import type { TagSummary } from '@/types';
import { addTag } from '../_services/add-tag';
import { useNewPostStore } from '../_store';

type Props = {
  allTags: TagSummary[];
  placeholder?: string;
};

export function TagSelectorAction({
  allTags: savedTags,
  placeholder = '태그를 입력하세요',
}: Props) {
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
    <div className="flex flex-wrap items-center gap-2 py-1">
      {selectedTags.map((tag) => (
        <Badge
          key={tag.id}
          variant="secondary"
          className="h-8 max-w-full gap-0.5 py-0 pr-0.5 pl-3 text-sm"
        >
          <span className="truncate">{tag.name}</span>
          <button
            type="button"
            aria-label={`${tag.name} 태그 빼기`}
            onClick={() => removeTag(tag.id)}
            className="hover:bg-foreground/10 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full"
          >
            <X size={16} />
          </button>
        </Badge>
      ))}
      <div className="relative min-w-44 flex-1">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setTimeout(() => setIsOpen(false), 150)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="placeholder:text-muted-foreground h-8 w-full bg-transparent text-[15px] outline-none"
        />
        {isOpen && (filtered.length > 0 || input.trim()) && (
          <div className="bg-popover absolute top-full left-0 z-50 mt-1 w-full max-w-md rounded-md border shadow-md">
            {filtered.slice(0, 8).map((tag) => (
              <button
                key={tag.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectTag(tag);
                }}
                className="hover:bg-accent w-full px-3 py-2 text-left text-[15px]"
              >
                {tag.name}
              </button>
            ))}
            {input.trim() &&
              !allTags.find(
                (t) => t.name.toLowerCase() === input.trim().toLowerCase()
              ) && (
                <div className="text-muted-foreground border-t px-3 py-2 text-[13px]">
                  Enter로 &quot;{input.trim()}&quot; 생성
                </div>
              )}
          </div>
        )}
      </div>
    </div>
  );
}
