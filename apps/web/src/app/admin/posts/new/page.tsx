import { getCategories } from '@/db/queries/categories';
import { selectSeriesList } from '@/db/queries/series';
import { getAllTags } from '@/db/queries/tags';
import { requireAdmin } from '@/lib/admin-auth';
import { CategorySelectorAction } from './_actions/category-selector.action';
import { EditorToolbarAction } from './_actions/editor-toolbar.action';
import { SeoSectionAction } from './_actions/seo-section.action';
import { SeriesSelectorAction } from './_actions/series-selector.action';
import { TagSelectorAction } from './_actions/tag-selector.action';
import { ThumbnailUploadAction } from './_actions/thumbnail-upload.action';
import { TitleInputAction } from './_actions/title-input.action';
import { WysiwygEditorAction } from './_actions/wysiwyg-editor.action';
import { BottomBar } from './_components/bottom-bar';
import { LeaveGuardHandler } from './_handlers/leave-guard.handler';
import { NewPostResetHandler } from './_handlers/new-post-reset.handler';
import { AutoSaveProvider } from './_providers/auto-save.provider';
import { EditorProvider } from './_providers/editor.provider';

export default async function NewPostPage() {
  await requireAdmin();

  const [categories, tags, seriesList] = await Promise.all([
    getCategories(),
    getAllTags(),
    selectSeriesList(),
  ]);

  return (
    <EditorProvider>
      <NewPostResetHandler />
      <div className="flex flex-1 flex-col">
        <EditorToolbarAction />
        <div className="flex-1 mx-auto w-full max-w-[calc(var(--article-width)+3rem)] px-6 py-6">
          <CategorySelectorAction categories={categories} />
          <SeriesSelectorAction seriesList={seriesList} />
          <TagSelectorAction allTags={tags} />
          <ThumbnailUploadAction />
          <TitleInputAction />
          <div className="mt-4 flex-1">
            <WysiwygEditorAction />
          </div>
          <SeoSectionAction />
        </div>
        <BottomBar />
      </div>

      <AutoSaveProvider />
      <LeaveGuardHandler />
    </EditorProvider>
  );
}
