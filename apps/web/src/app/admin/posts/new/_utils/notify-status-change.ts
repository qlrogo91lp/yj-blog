import { toast } from 'sonner';

/**
 * 저장만 했는데 발행 상태가 화면이 알던 것과 다르면 알린다.
 * 다른 탭에서 바꿨거나, 발행 요청의 응답이 끊겼지만 서버에서는 발행된 경우다.
 */
export function notifyStatusChange(
  changedStatus: 'draft' | 'published' | null
): void {
  if (changedStatus === 'draft') {
    toast.warning(
      '비공개로 바뀐 글이라 저장만 하고 공개하지 않았습니다. 다시 공개하려면 발행을 눌러 주세요'
    );
  }
  if (changedStatus === 'published') {
    toast.warning(
      '이미 공개된 글이라 저장한 내용이 블로그에 바로 공개됐습니다'
    );
  }
}
