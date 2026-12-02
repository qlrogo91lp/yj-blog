import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { toast } from 'sonner';
import { CharacterCounter } from './character-counter';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('CharacterCounter', () => {
  it('입력과 삭제에 따라 공백 포함 및 제외 글자 수를 즉시 갱신한다', () => {
    render(<CharacterCounter />);
    const input = screen.getByRole('textbox', {
      name: '이력서 또는 자기소개서 내용',
    });
    const counts = () =>
      within(screen.getByRole('status'))
        .getAllByRole('definition')
        .map((count) => count.textContent);

    expect(counts()).toEqual(['0자', '0자']);

    fireEvent.change(input, { target: { value: '가 나\nA\tB\u00a0' } });
    expect(counts()).toEqual(['8자', '4자']);

    fireEvent.change(input, { target: { value: ' \n\t' } });
    expect(counts()).toEqual(['3자', '0자']);

    fireEvent.change(input, { target: { value: '' } });
    expect(counts()).toEqual(['0자', '0자']);
  });

  it('조합형 한글과 결합된 이모지를 각각 한 글자로 센다', () => {
    render(<CharacterCounter />);
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '한 👩‍💻' } });

    expect(screen.getByText('3자')).toBeInTheDocument();
    expect(screen.getByText('2자')).toBeInTheDocument();
  });

  it('Intl.Segmenter가 없는 브라우저에서도 글자 수를 계산한다', async () => {
    vi.stubGlobal('Intl', { NumberFormat: Intl.NumberFormat });
    vi.resetModules();
    const { CharacterCounter: CompatibleCounter } =
      await import('./character-counter');
    render(<CompatibleCounter />);

    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: '한 😀' },
    });

    expect(screen.getByText('3자')).toBeInTheDocument();
    expect(screen.getByText('2자')).toBeInTheDocument();
  });

  it('내용이 있을 때만 복사 버튼을 활성화하고 입력한 내용을 그대로 복사한다', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<CharacterCounter />);
    const copy = screen.getByRole('button', { name: '전체 복사' });
    const text = '첫 문단\n\n두 번째 문단 ';

    expect(copy).toBeDisabled();

    fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
    expect(copy).toBeEnabled();
    fireEvent.click(copy);

    expect(writeText).toHaveBeenCalledWith(text);
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });

  it('클립보드 쓰기가 실패하면 복사 실패를 알린다', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('Permission denied'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<CharacterCounter />);

    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: '이력서' },
    });
    fireEvent.click(screen.getByRole('button', { name: '전체 복사' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('전체 지우기로 입력과 글자 수를 초기화하고 입력란에 포커스를 돌려준다', () => {
    render(<CharacterCounter />);
    const input = screen.getByRole('textbox');
    const clear = screen.getByRole('button', { name: '전체 지우기' });

    expect(clear).toBeDisabled();
    fireEvent.change(input, { target: { value: '첫 문단\n두 번째 문단' } });
    expect(clear).toBeEnabled();
    fireEvent.click(clear);

    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(screen.getAllByText('0자')).toHaveLength(2);
    expect(clear).toBeDisabled();
    expect(screen.getByRole('button', { name: '전체 복사' })).toBeDisabled();
  });
});
