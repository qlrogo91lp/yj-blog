import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Category } from '@/types';
import { addCategory } from '../_services/add-category';
import { editCategory } from '../_services/edit-category';
import { CategoryFormDialogAction } from './category-form-dialog.action';

vi.mock('../_services/add-category', () => ({ addCategory: vi.fn() }));
vi.mock('../_services/edit-category', () => ({ editCategory: vi.fn() }));

const category: Category = {
  id: 1,
  name: '리뷰',
  nameEn: 'Reviews',
  slug: 'review',
  description: null,
  createdAt: new Date('2026-01-01'),
};
const view = (category?: Category) =>
  render(
    <CategoryFormDialogAction
      open
      onOpenChange={() => {}}
      category={category}
    />
  );
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = (name: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });

beforeEach(() => {
  vi.mocked(addCategory).mockReset().mockResolvedValue({ success: true });
  vi.mocked(editCategory).mockReset().mockResolvedValue({ success: true });
});

it('영어 이름을 비워도 만들 수 있다', async () => {
  view();
  expect(screen.getByLabelText('영어 이름 (선택)')).toHaveAccessibleDescription(
    '영어 글에 보입니다. 비우면 한국어 이름이 보입니다.'
  );
  type('이름', '시계');
  type('Slug', 'watch');
  await submit('생성');

  expect(addCategory).toHaveBeenCalledWith(
    expect.objectContaining({ name: '시계', nameEn: '' })
  );
});

it('저장된 영어 이름을 채워 열고 고친 이름을 보낸다', async () => {
  view(category);
  expect(screen.getByLabelText('영어 이름 (선택)')).toHaveValue('Reviews');
  type('영어 이름 (선택)', 'Gear');
  await submit('수정');

  expect(editCategory).toHaveBeenCalledWith(
    1,
    expect.objectContaining({ nameEn: 'Gear' })
  );
});

it('50자가 넘는 영어 이름은 보내지 않고 알린다', async () => {
  view(category);
  type('영어 이름 (선택)', 'a'.repeat(51));
  await submit('수정');

  expect(screen.getByText('영어 이름은 50자 이하여야 합니다')).toBeVisible();
  expect(editCategory).not.toHaveBeenCalled();
});
