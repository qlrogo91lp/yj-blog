import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteR2Objects, r2 } from './r2';

const send = vi.spyOn(r2, 'send');
const makeKeys = (count: number) =>
  Array.from({ length: count }, (_, i) => `images/${i}.png`);

/** 요청마다 지워 달라고 보낸 key */
const sentKeys = () =>
  send.mock.calls.map(([command]) =>
    (
      command.input as { Delete: { Objects: { Key: string }[] } }
    ).Delete.Objects.map(({ Key }) => Key)
  );

describe('deleteR2Objects', () => {
  beforeEach(() => {
    send.mockReset();
    send.mockResolvedValue({} as never);
  });

  it('1000개씩 나눠 모두 지운다', async () => {
    const keys = makeKeys(1001);

    expect(await deleteR2Objects(keys)).toEqual([]);

    expect(sentKeys().map((sent) => sent.length)).toEqual([1000, 1]);
    expect(sentKeys().flat()).toEqual(keys);
  });

  it('200으로 답해도 지우지 못한 파일이 있으면 돌려준다', async () => {
    send.mockResolvedValue({ Errors: [{ Key: 'images/1.png' }] } as never);

    expect(await deleteR2Objects(makeKeys(3))).toEqual(['images/1.png']);
  });

  it('한 묶음이 실패해도 나머지를 지우고, 실패한 묶음을 돌려준다', async () => {
    send.mockRejectedValueOnce(new Error('R2 오류'));
    const keys = makeKeys(1001);

    expect(await deleteR2Objects(keys)).toEqual(keys.slice(0, 1000));

    expect(send).toHaveBeenCalledTimes(2);
  });

  it('지울 것이 없으면 요청하지 않는다', async () => {
    expect(await deleteR2Objects([])).toEqual([]);

    expect(send).not.toHaveBeenCalled();
  });
});
