import { expect, it, vi } from 'vitest';
import { setPopStateGuard } from '@/lib/popstate-guard';
import './instrumentation-client';

it('화면이 뜨기 전에 뒤로 가기를 살피는 listener를 등록한다', () => {
  const guard = vi.fn();
  const release = setPopStateGuard(guard);
  window.dispatchEvent(new PopStateEvent('popstate'));
  release();
  window.dispatchEvent(new PopStateEvent('popstate'));

  expect(guard).toHaveBeenCalledTimes(1);
});
