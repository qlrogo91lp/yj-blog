import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommentWithReplies } from '@/types';
import { PostContentAction } from '../_actions/post-content.action';
import { PostTocAction } from '../_actions/post-toc.action';
import { addComment } from '../_services/add-comment';
import { removeComment } from '../_services/remove-comment';
import { CommentSection } from './comment-section';
import { PostHeader } from './post-header';

vi.mock('../_services/add-comment', () => ({ addComment: vi.fn() }));
vi.mock('../_services/remove-comment', () => ({ removeComment: vi.fn() }));

const hangul = /[가-힣]/;

const post = {
  title: 'Seiko SNE597 Review',
  slug: 'seiko-sne597',
  views: 1234,
  publishedAt: new Date('2026-12-28T05:05:00'),
  category: { name: 'Reviews' },
  tags: [{ id: 1, name: 'Dive watch', slug: 'dive-watch' }],
};

function makeComment(
  overrides: Partial<CommentWithReplies> = {}
): CommentWithReplies {
  return {
    id: 1,
    postId: 1,
    parentId: null,
    authorName: 'Alex',
    email: null,
    passwordHash: 'hash',
    content: 'What is the lug width?',
    isDeleted: false,
    isAuthor: false,
    createdAt: new Date('2026-12-28T14:05:00'),
    updatedAt: new Date('2026-12-28T14:05:00'),
    replies: [],
    ...overrides,
  };
}

const renderComments = (comments: CommentWithReplies[]) =>
  render(
    <CommentSection
      comments={comments}
      postId={1}
      postSlug="seiko-sne597"
      locale="en"
    />
  );

beforeEach(() => {
  vi.mocked(addComment).mockReset();
  vi.mocked(removeComment).mockReset();
});

describe('영어 글 머리글', () => {
  it('날짜와 조회수를 영어로 쓰고, 태그와 카테고리에 링크가 없다', () => {
    const { container } = render(
      <PostHeader post={post} locale="en" hasOtherLocale={false} />
    );

    expect(screen.getByText('December 28, 2026')).toBeInTheDocument();
    expect(screen.getByText('1,234 views')).toBeInTheDocument();
    expect(screen.getByText('Reviews')).toBeInTheDocument();
    expect(screen.getByText('#Dive watch')).toBeInTheDocument();
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent('All posts');
    expect(links[0]).toHaveAttribute('href', '/posts');
    expect(container.textContent).not.toMatch(hangul);
  });

  it.each([
    [0, '0 views'],
    [1, '1 view'],
    [2, '2 views'],
  ])('조회수 %i이면 "%s"다', (views, text) => {
    render(
      <PostHeader
        post={{ ...post, views }}
        locale="en"
        hasOtherLocale={false}
      />
    );
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('한국어판도 발행됐으면 전환 버튼만 한글이다', () => {
    const { container } = render(
      <PostHeader post={post} locale="en" hasOtherLocale />
    );

    expect(screen.getByRole('link', { name: '한국어' })).toHaveAttribute(
      'href',
      '/posts/seiko-sne597'
    );
    expect(container.textContent?.replace('한국어', '')).not.toMatch(hangul);
  });
});

describe('영어 글 본문과 목차', () => {
  it('목차 제목이 Contents다', () => {
    render(
      <PostTocAction
        toc={[{ id: 'specs', text: 'Key specs', level: 2 }]}
        locale="en"
      />
    );
    expect(screen.getByText('Contents')).toBeInTheDocument();
  });

  it('갤러리 버튼과 사진 확대 화면이 영어다', () => {
    render(
      <PostContentAction
        html='<div data-gallery=""><img src="https://a.com/a.png" alt="Front view"></div>'
        locale="en"
      />
    );
    // jsdom에서는 스크롤할 것이 없어 두 버튼이 숨겨져 있다. 이름만 확인한다
    expect(screen.getByLabelText('Previous photo')).toBeInTheDocument();
    expect(screen.getByLabelText('Next photo')).toBeInTheDocument();

    fireEvent.click(screen.getByAltText('Front view'));

    const dialog = screen.getByRole('dialog', { name: 'Image viewer' });
    // 글 영역 밖에 그려지므로 언어가 따로 있어야 한다
    expect(dialog).toHaveAttribute('lang', 'en');
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeEnabled();
    expect(
      screen.getByRole('button', { name: 'Zoom out' })
    ).toBeInTheDocument();
  });
});

describe('영어 글 댓글', () => {
  it('댓글이 없을 때의 문구와 입력 칸이 시안과 같다', () => {
    const { container } = renderComments([]);

    expect(screen.getByText('0 comments')).toBeInTheDocument();
    expect(screen.getByText('No comments yet.')).toBeInTheDocument();
    expect(screen.getByText('Leave a comment')).toBeInTheDocument();
    for (const [label, placeholder] of [
      ['Name *', 'Your name'],
      ['Password *', 'Needed to delete'],
      [
        'Email (optional, for reply notifications)',
        "We'll email you when someone replies",
      ],
      ['Comment *', 'Write your comment'],
    ]) {
      expect(screen.getByLabelText(label)).toHaveAttribute(
        'placeholder',
        placeholder
      );
    }
    expect(
      screen.getByRole('button', { name: 'Post comment' })
    ).toBeInTheDocument();
    expect(container.innerHTML).not.toMatch(hangul);
  });

  it('댓글 목록의 고정 글자가 영어다', () => {
    const { container } = renderComments([
      makeComment({
        replies: [
          makeComment({
            id: 2,
            parentId: 1,
            isAuthor: true,
            authorName: 'YJlogs',
          }),
          makeComment({ id: 3, parentId: 1, isDeleted: true }),
        ],
      }),
    ]);

    expect(screen.getByText('1 comment')).toBeInTheDocument();
    expect(screen.getAllByText('Dec 28, 2026, 14:05')).toHaveLength(2);
    expect(screen.getByText('Author')).toBeInTheDocument();
    expect(screen.getByText('This comment was deleted.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reply' }));
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(container.innerHTML).not.toMatch(hangul);
  });

  it('입력값 오류를 영어로 보여 주고 서버에 언어를 넘긴다', async () => {
    vi.mocked(addComment).mockResolvedValue({
      success: false,
      error: "Couldn't post your comment",
    });
    renderComments([]);
    const submit = screen.getByRole('button', { name: 'Post comment' });

    fireEvent.click(submit);
    expect(await screen.findByText('Enter your name')).toBeInTheDocument();
    expect(
      screen.getByText('Password must be at least 4 characters')
    ).toBeInTheDocument();
    expect(screen.getByText('Enter a comment')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Name *'), {
      target: { value: 'Alex' },
    });
    fireEvent.change(screen.getByLabelText('Password *'), {
      target: { value: 'secret' },
    });
    fireEvent.change(screen.getByLabelText('Comment *'), {
      target: { value: 'Hi' },
    });
    fireEvent.click(submit);

    expect(
      await screen.findByText("Couldn't post your comment")
    ).toBeInTheDocument();
    expect(addComment).toHaveBeenCalledWith(
      1,
      'seiko-sne597',
      expect.objectContaining({ content: 'Hi' }),
      'en'
    );
  });

  it('삭제 창이 영어이고 서버에 언어를 넘긴다', async () => {
    vi.mocked(removeComment).mockResolvedValue({
      success: false,
      error: 'Incorrect password',
    });
    renderComments([makeComment()]);

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete comment' });
    expect(dialog).toHaveAttribute('lang', 'en');
    expect(dialog.innerHTML).not.toMatch(hangul);

    const input = screen.getByPlaceholderText(
      'Password you used for this comment'
    );
    fireEvent.submit(input);
    expect(await screen.findByText('Enter your password')).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'wrong' } });
    fireEvent.submit(input);
    expect(await screen.findByText('Incorrect password')).toBeInTheDocument();
    await waitFor(() =>
      expect(removeComment).toHaveBeenCalledWith(
        1,
        'seiko-sne597',
        { password: 'wrong' },
        'en'
      )
    );
  });
});
