const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

/** XML 1.0에 쓸 수 없는 문자. 이스케이프해도 문서 전체가 깨지므로 지운다. */
const invalidXmlChars =
  /[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu;

export function escapeXml(value: string): string {
  return value
    .replace(invalidXmlChars, '')
    .replace(/[&<>"']/g, (char) => entities[char]);
}
