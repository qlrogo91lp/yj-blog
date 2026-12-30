import { notFound } from 'next/navigation';
import { getCategories } from '@/db/queries/categories';
import { selectEnglishVersion } from '@/db/queries/post-translations';
import { selectPostById } from '@/db/queries/posts';
import { selectSeriesList } from '@/db/queries/series';
import { getAllTags, selectTagsByPostId } from '@/db/queries/tags';
import { requireAdmin } from '@/lib/admin-auth';
import { CategorySelectorAction } from '../../new/_actions/category-selector.action';
import { LocaleBarAction } from '../../new/_actions/locale-bar.action';
import { SeriesSelectorAction } from '../../new/_actions/series-selector.action';
import { ThumbnailUploadAction } from '../../new/_actions/thumbnail-upload.action';
import { PostEditor } from '../../new/_components/post-editor';
import { toEditorHtml } from '../../new/_utils/to-editor-html';
import { PostInitHandler } from './_handlers/post-init.handler';

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditPostPage({ params }: Props) {
  await requireAdmin();

  const { id } = await params;
  const postId = Number(id);
  if (Number.isNaN(postId)) notFound();

  const [post, version, categories, allTags, postTagList, seriesList] =
    await Promise.all([
      selectPostById(postId),
      selectEnglishVersion(postId),
      getCategories(),
      getAllTags(),
      selectTagsByPostId(postId),
      selectSeriesList(),
    ]);

  if (!post) notFound();

  return (
    <PostEditor
      init={
        <PostInitHandler
          post={post}
          content={await toEditorHtml(post)}
          initialTagIds={postTagList.map((t) => t.id)}
        />
      }
      localeBar={
        <LocaleBarAction
          locale="ko"
          postId={postId}
          englishStatus={version?.english?.status ?? null}
        />
      }
      classification={
        <>
          <CategorySelectorAction categories={categories} />
          <SeriesSelectorAction seriesList={seriesList} />
        </>
      }
      thumbnail={<ThumbnailUploadAction />}
      allTags={allTags}
    />
  );
}
