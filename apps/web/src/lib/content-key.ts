type TranslationContent = {
  title: string;
  content: string;
  excerpt: string | null;
  metaTitle: string | null;
  tagIds: number[];
};

/**
 * 영어판의 내용이 같은지 비교하는 짧은 값. 편집 화면과 서버가 같은 식으로 만들어 비교한다.
 * 보안용이 아니다. (cyrb53, 53비트)
 */
export function getContentKey(values: TranslationContent): string {
  const text = JSON.stringify([
    values.title,
    values.content,
    values.excerpt ?? '',
    values.metaTitle ?? '',
    [...new Set(values.tagIds)].sort((a, b) => a - b),
  ]);

  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
