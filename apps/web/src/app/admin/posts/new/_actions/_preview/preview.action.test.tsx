import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PreviewDialogAction } from './preview.action';

describe('PreviewDialogAction', () => {
  it('열면 본문 스크롤 영역에 초점이 가 키보드로 바로 스크롤할 수 있다', () => {
    render(<PreviewDialogAction open onOpenChange={vi.fn()} />);

    expect(screen.getByRole('region', { name: '미리보기 본문' })).toHaveFocus();
  });
});
