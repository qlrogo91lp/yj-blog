import type { ReactNode } from 'react';
import type { TagSummary } from '@/types';
import { EditorToolbarAction } from '../_actions/editor-toolbar.action';
import { OutsideCoverAction } from '../_actions/outside-cover.action';
import { SaveConflictAction } from '../_actions/save-conflict.action';
import { SeoSectionAction } from '../_actions/seo-section.action';
import { TagSelectorAction } from '../_actions/tag-selector.action';
import { TitleInputAction } from '../_actions/title-input.action';
import { WysiwygEditorAction } from '../_actions/wysiwyg-editor.action';
import { LeaveGuardHandler } from '../_handlers/leave-guard.handler';
import { AutoSaveProvider } from '../_providers/auto-save.provider';
import { EditorProvider } from '../_providers/editor.provider';
import { BottomBar } from './bottom-bar';

type Props = {
  /** 글을 store에 채우고 나갈 때 비우는 Handler */
  init: ReactNode;
  /** 헤더와 도구 모음 사이의 언어판 표시 */
  localeBar?: ReactNode;
  /** 태그 위: 카테고리와 시리즈 */
  classification: ReactNode;
  /** 언어판이 둘이면 어느 언어의 태그인지 알린다 */
  tagPlaceholder?: string;
  /** SEO 설정 아래 */
  manage?: ReactNode;
  allTags: TagSummary[];
};

/**
 * 글 편집 화면의 배치. 새 글, 한국어판, 영어판이 모두 이것을 쓴다.
 * 배치를 바꿀 때는 여기만 고치고, 언어판마다 다른 부분만 page가 넣는다.
 */
export function PostEditor({
  init,
  localeBar,
  classification,
  tagPlaceholder,
  manage,
  allTags,
}: Props) {
  return (
    <EditorProvider>
      {init}
      <div className="flex flex-1 flex-col">
        {localeBar}
        <EditorToolbarAction />
        <div className="flex-1 mx-auto w-full max-w-[calc(var(--article-width)+3rem)] px-6 py-6">
          {classification}
          <TagSelectorAction allTags={allTags} placeholder={tagPlaceholder} />
          <TitleInputAction />
          <OutsideCoverAction />
          <div className="mt-4 flex-1">
            <WysiwygEditorAction />
          </div>
          <SeoSectionAction />
          {manage}
        </div>
        <BottomBar />
      </div>

      <AutoSaveProvider />
      <LeaveGuardHandler />
      <SaveConflictAction />
    </EditorProvider>
  );
}
