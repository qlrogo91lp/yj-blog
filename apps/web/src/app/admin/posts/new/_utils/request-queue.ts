/**
 * 저장과 사진 업로드를 부른 차례대로 하나씩 실행하는 줄을 만든다.
 *
 * 차례가 왔을 때의 글 번호를 써야 업로드와 저장이 글을 따로 만들지 않는다. 화면에 다른 글을
 * 열면(openCount가 바뀌면) 새 줄을 세워, 앞 글의 요청이 멈춰도 새 글의 저장이 막히지 않는다.
 */
export function createRequestQueue() {
  let currentOpenCount: number | null = null;
  let last: Promise<unknown> = Promise.resolve();

  return <T>(openCount: number, request: () => Promise<T>): Promise<T> => {
    if (openCount !== currentOpenCount) {
      currentOpenCount = openCount;
      last = Promise.resolve();
    }
    const result = last.then(request);
    last = result.catch(() => {});
    return result;
  };
}
