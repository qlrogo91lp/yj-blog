'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ExternalLink, PencilIcon, TrashIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getPostPath } from '@/lib/post-locale';
import { DeletePostDialogAction } from './delete-post-dialog.action';

type Props = {
  postId: number;
  postTitle: string;
  slug: string;
  /** 영어판이 없으면 null */
  englishStatus: 'draft' | 'published' | null;
};

export function PostActionsCellAction({
  postId,
  postTitle,
  slug,
  englishStatus,
}: Props) {
  const editPath = `/admin/posts/${postId}/edit`;
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  return (
    <div className="flex items-center justify-end gap-1">
      {englishStatus ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="px-2">
              <PencilIcon size={16} />
              <ChevronDown size={12} />
              <span className="sr-only">수정</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={editPath}>
                <PencilIcon size={16} />
                한국어판 고치기
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`${editPath}/en`}>
                <PencilIcon size={16} />
                영어판 고치기
              </Link>
            </DropdownMenuItem>
            {englishStatus === 'published' && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href={getPostPath(slug, 'en')} prefetch={false}>
                    <ExternalLink size={16} />
                    영어 글 보기
                  </Link>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Button variant="ghost" size="icon" asChild>
          <Link href={editPath}>
            <PencilIcon size={16} />
            <span className="sr-only">수정</span>
          </Link>
        </Button>
      )}
      <Button variant="ghost" size="icon" onClick={() => setIsDeleteOpen(true)}>
        <TrashIcon size={16} />
        <span className="sr-only">삭제</span>
      </Button>

      <DeletePostDialogAction
        postId={postId}
        postTitle={postTitle}
        hasEnglish={englishStatus !== null}
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
      />
    </div>
  );
}
