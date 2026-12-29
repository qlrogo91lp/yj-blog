const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  // &apos;는 HTML4에 없어 일부 Outlook이 글자 그대로 보여 준다. &#39;는 XML에서도 같은 뜻이다
  "'": '&#39;',
};

/** XML 1.0에 쓸 수 없는 문자. 이스케이프해도 문서 전체가 깨지므로 지운다. */
const invalidXmlChars =
  /[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu;

export function escapeXml(value: string): string {
  return value
    .replace(invalidXmlChars, '')
    .replace(/[&<>"']/g, (char) => entities[char]);
}
