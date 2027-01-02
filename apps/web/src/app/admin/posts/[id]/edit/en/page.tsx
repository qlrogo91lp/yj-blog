import { notFound } from 'next/navigation';
import { getCategories } from '@/db/queries/categories';
import { selectEnglishVersion } from '@/db/queries/post-translations';
import { selectPostById } from '@/db/queries/posts';
import { selectSeriesList } from '@/db/queries/series';
import { getAllTags } from '@/db/queries/tags';
import { requireAdmin } from '@/lib/admin-auth';
import { EnglishManageAction } from '../../../new/_actions/english-manage.action';
import { LocaleBarAction } from '../../../new/_actions/locale-bar.action';
import { PostEditor } from '../../../new/_components/post-editor';
import { SharedFieldsBox } from '../../../new/_components/shared-fields-box';
import { toEditorHtml } from '../../../new/_utils/to-editor-html';
import { toEnglishDraft } from '../../../new/_utils/to-english-draft';
import { TranslationInitHandler } from '../_handlers/translation-init.handler';

type Props = {
  params: Promise<{ id: string }>;
};

/** 영어판을 고친다. 영어판이 없으면 한국어 본문으로 채워 열고, 처음 저장할 때 만든다. */
export default async function EditEnglishPostPage({ params }: Props) {
  await requireAdmin();

  const { id } = await params;
  const postId = Number(id);
  if (Number.isNaN(postId)) notFound();

  const [post, version, categories, allTags, seriesList] = await Promise.all([
    selectPostById(postId),
    selectEnglishVersion(postId),
    getCategories(),
    getAllTags(),
    selectSeriesList(),
  ]);

  if (!post || !version) notFound();

  const [english, koreanContent] = await Promise.all([
    version.english && toEnglishDraft(version.english),
    toEditorHtml(post),
  ]);
  const category = categories.find(({ id }) => id === post.categoryId) ?? null;
  const series = seriesList.find(({ id }) => id === post.seriesId);

  return (
    <PostEditor
      init={
        <TranslationInitHandler
          post={{
            id: post.id,
            slug: post.slug,
            categoryId: post.categoryId,
            seriesId: post.seriesId,
            thumbnailUrl: post.thumbnailUrl,
            updatedAt: post.updatedAt,
          }}
          english={english}
          koreanContent={koreanContent}
        />
      }
      localeBar={
        <LocaleBarAction locale="en" postId={postId} koreanTitle={post.title} />
      }
      classification={
        <SharedFieldsBox
          postId={postId}
          thumbnailUrl={post.thumbnailUrl}
          category={category}
          seriesName={series?.name ?? null}
        />
      }
      tagPlaceholder="영어 태그를 입력하세요"
      manage={<EnglishManageAction />}
      allTags={allTags}
    />
  );
}
