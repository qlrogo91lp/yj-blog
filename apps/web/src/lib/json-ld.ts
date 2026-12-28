/**
 * JSON-LD를 `<script>` 안에 넣을 문자열로 바꾼다.
 * 값에 `</script>`가 있어도 태그가 닫히지 않도록 `<`를 유니코드 이스케이프로 쓴다.
 */
export function serializeJsonLd(json: unknown): string {
  return JSON.stringify(json).replace(/</g, '\\u003c');
}
