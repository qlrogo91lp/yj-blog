import { getCategories } from '@/db/queries/categories';
import { selectSeriesList } from '@/db/queries/series';
import { getAllTags } from '@/db/queries/tags';
import { requireAdmin } from '@/lib/admin-auth';
import { CategorySelectorAction } from './_actions/category-selector.action';
import { SeriesSelectorAction } from './_actions/series-selector.action';
import { ThumbnailUploadAction } from './_actions/thumbnail-upload.action';
import { PostEditor } from './_components/post-editor';
import { NewPostResetHandler } from './_handlers/new-post-reset.handler';

export default async function NewPostPage() {
  await requireAdmin();

  const [categories, tags, seriesList] = await Promise.all([
    getCategories(),
    getAllTags(),
    selectSeriesList(),
  ]);

  return (
    <PostEditor
      init={<NewPostResetHandler />}
      classification={
        <>
          <CategorySelectorAction categories={categories} />
          <SeriesSelectorAction seriesList={seriesList} />
        </>
      }
      thumbnail={<ThumbnailUploadAction />}
      allTags={tags}
    />
  );
}
