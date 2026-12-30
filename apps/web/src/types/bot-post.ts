import { z } from 'zod';
import { r2PublicUrl } from '@/lib/r2';
import { postFormSchema } from './post';

const { title, slug, contentFormat, excerpt, metaTitle } = postFormSchema.shape;

/** 본문 길이 상한(글자). 변환 시간이 길이보다 빠르게 늘어난다. */
const maxContentLength = 150_000;

const content = postFormSchema.shape.content.max(
  maxContentLength,
  '본문은 150,000자 이하여야 합니다'
);

/** Postgres integer 범위를 넘는 번호는 조회하기 전에 거른다. */
const isDbInteger = (id: number | null) => id === null || id <= 2_147_483_647;
const categoryId = postFormSchema.shape.categoryId.refine(isDbInteger, {
  message: '카테고리 번호가 너무 큽니다',
});
const seriesId = postFormSchema.shape.seriesId.refine(isDbInteger, {
  message: '시리즈 번호가 너무 큽니다',
});

// 공백만 있는 제목을 거르려면 다듬은 뒤에 길이를 검사해야 한다
const trimmedTitle = z.string().trim().pipe(title);

/** 빈 문자열은 관리자 저장과 같이 null로 저장한다. */
const emptyToNull = (value: string | null | undefined) =>
  value === '' ? null : value;

// next/image가 허용하지 않은 주소를 만나면 관리자·공개 화면이 렌더링에 실패한다
const thumbnailUrl = z
  .string()
  .refine((url) => r2PublicUrl !== '' && url.startsWith(`${r2PublicUrl}/`), {
    message: '썸네일은 이미지 업로드 API가 돌려준 주소만 쓸 수 있습니다',
  })
  .nullable();

const tagNames = z
  .array(
    z
      .string()
      .trim()
      .min(1, '태그명을 입력해주세요')
      .max(50, '태그명은 50자 이하여야 합니다')
  )
  .max(20, '태그는 20개까지 붙일 수 있습니다');

/** 언어판마다 따로 쓰는 선택 항목 */
const optionalLocaleFields = {
  excerpt: excerpt.nullable().transform(emptyToNull),
  metaTitle: metaTitle.nullable().transform(emptyToNull),
  tags: tagNames.optional(),
};

const optionalFields = {
  ...optionalLocaleFields,
  thumbnailUrl: thumbnailUrl.optional(),
  categoryId: categoryId.optional(),
  seriesId: seriesId.optional(),
};

const version = z.string().min(1, '읽을 때 받은 version이 필요합니다');

const isContentPaired = (data: { content?: string; contentFormat?: string }) =>
  (data.content === undefined) === (data.contentFormat === undefined);
const contentPairError = {
  message: 'content와 contentFormat은 함께 보내야 합니다',
};

/** status는 받지 않는다. 보내도 버려지고 항상 초안으로 저장된다. */
export const botDraftCreateSchema = z.object({
  title: trimmedTitle,
  slug,
  content,
  contentFormat,
  ...optionalFields,
});

export const botDraftUpdateSchema = z
  .object({
    version,
    title: trimmedTitle.optional(),
    slug: slug.optional(),
    content: content.optional(),
    contentFormat: contentFormat.optional(),
    ...optionalFields,
  })
  .refine(isContentPaired, contentPairError);

/**
 * 영어판. slug, 썸네일, 카테고리, 시리즈는 한국어판과 함께 쓰므로 받지 않는다.
 * status와 마찬가지로 보내도 버려진다.
 */
export const botTranslationCreateSchema = z.object({
  title: trimmedTitle,
  content,
  contentFormat,
  ...optionalLocaleFields,
});

export const botTranslationUpdateSchema = z
  .object({
    version,
    title: trimmedTitle.optional(),
    content: content.optional(),
    contentFormat: contentFormat.optional(),
    ...optionalLocaleFields,
  })
  .refine(isContentPaired, contentPairError);

export const botPostListQuerySchema = z.object({
  status: z.enum(['draft', 'published']).optional(),
  page: z.coerce.number().int().positive().max(10000).default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
