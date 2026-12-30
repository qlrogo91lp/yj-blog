/**
 * 저장만 했는데 발행 상태가 화면이 알던 것과 다를 때 알릴 문구. 같으면 null.
 * 다른 탭에서 바꿨거나, 발행 요청의 응답이 끊겼지만 서버에서는 발행된 경우다.
 */
export function getStatusChangeMessage(
  changedStatus: 'draft' | 'published' | null
): string | null {
  if (changedStatus === 'draft') {
    return '비공개로 바뀐 글이라 저장만 하고 공개하지 않았습니다. 다시 공개하려면 발행을 눌러 주세요';
  }
  if (changedStatus === 'published') {
    return '이미 공개된 글이라 저장한 내용이 블로그에 바로 공개됐습니다';
  }
  return null;
}
