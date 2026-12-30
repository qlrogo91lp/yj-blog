export type PostLocale = 'ko' | 'en';

/** 밖에서 온 값을 언어판으로 바꾼다. 모르는 값은 한국어판으로 본다. */
export function toPostLocale(value: unknown): PostLocale {
  return value === 'en' ? 'en' : 'ko';
}

export function getPostPath(slug: string, locale: PostLocale): string {
  return locale === 'en' ? `/en/posts/${slug}` : `/posts/${slug}`;
}
