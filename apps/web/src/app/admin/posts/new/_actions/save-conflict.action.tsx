'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { ko } from 'date-fns/locale';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EditorButton } from '../_components/editor-button';
import { useNewPostStore } from '../_store';
import { reportSaveFailure } from '../_utils/report-save-failure';

const countCharacters = (html: string) => html.replace(/<[^>]+>/g, '').length;

/**
 * 열어 둔 영어판이 다른 곳에서 바뀌었을 때 어느 글을 남길지 고른다. Writer가 API로 고쳤거나 다른 탭에서
 * 저장한 경우다. 창을 닫으면 두 글이 모두 그대로 남는다.
 */
export function SaveConflictAction() {
  const router = useRouter();
  const title = useNewPostStore((s) => s.title);
  const content = useNewPostStore((s) => s.content);
  const isSaving = useNewPostStore((s) => s.saveStatus === 'saving');
  const conflict = useNewPostStore((s) => s.english?.conflict ?? null);
  const isOpen = useNewPostStore((s) => s.english?.isConflictOpen ?? false);
  /** 저장하지 않았는지 지우지 않았는지. 서버가 준 문장 그대로다 */
  const reason = useNewPostStore((s) => s.saveError);
  const closeConflict = useNewPostStore((s) => s.closeConflict);
  const openSavedDraft = useNewPostStore((s) => s.openSavedDraft);
  const keepMyDraft = useNewPostStore((s) => s.keepMyDraft);
  const [isKeeping, setIsKeeping] = useState(false);

  if (!conflict) return null;

  const handleOpenSaved = () => {
    openSavedDraft();
    // Writer가 새로 만든 태그의 이름은 태그 목록을 다시 받아야 보인다
    router.refresh();
  };

  const handleKeepMine = async () => {
    setIsKeeping(true);
    const result = await keepMyDraft();
    setIsKeeping(false);
    if (!result.success) reportSaveFailure(result);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeConflict()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>영어판이 다른 곳에서 바뀌었습니다</DialogTitle>
          <DialogDescription>
            {reason}. 고르지 않은 글은 사라지니, 필요한 부분은 창을 닫고 먼저
            복사해 두세요.
            {conflict.status === 'published' &&
              ' 공개 중인 영어판이라, 내 글로 저장하면 블로그에 바로 공개됩니다.'}
          </DialogDescription>
        </DialogHeader>
        <Choice
          heading="저장돼 있는 글"
          title={conflict.title}
          detail={`본문 ${countCharacters(conflict.content).toLocaleString()}자 · ${formatDistanceToNow(
            new Date(conflict.updatedAt),
            { addSuffix: true, locale: ko }
          )} 저장`}
        >
          <EditorButton
            variant="outline"
            onClick={handleOpenSaved}
            disabled={isSaving || isKeeping}
          >
            저장된 글 열기
          </EditorButton>
        </Choice>
        <Choice
          heading="이 화면에서 쓴 글"
          title={title}
          detail={`본문 ${countCharacters(content).toLocaleString()}자 · 저장 안 됨`}
        >
          <EditorButton
            variant="outline"
            onClick={handleKeepMine}
            disabled={isSaving || isKeeping}
          >
            내 글로 저장
          </EditorButton>
        </Choice>
      </DialogContent>
    </Dialog>
  );
}

function Choice({
  heading,
  title,
  detail,
  children,
}: {
  heading: string;
  title: string;
  detail: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 items-center gap-4 rounded-md border p-3 text-sm">
      <div className="min-w-0 flex-1">
        <h3 className="text-muted-foreground text-xs">{heading}</h3>
        <p className="mt-1 truncate font-medium">{title || '(제목 없음)'}</p>
        <p className="text-muted-foreground mt-0.5 text-xs">{detail}</p>
      </div>
      {children}
    </section>
  );
}
