import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addAdminReply } from '@/app/admin/comments/_services/add-admin-reply';
import { db } from '@/db';
import { comments, postTranslations, posts } from '@/db/schema';
import { sendCommentNotification } from '@/lib/discord';
import { addComment } from './add-comment';

const send = vi.hoisted(() =>
  vi.fn<(mail: { subject: string; html: string }) => Promise<void>>()
);
vi.mock('resend', () => ({
  Resend: class {
    emails = { send };
  },
}));
vi.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('@/lib/admin-auth', () => ({ isAdmin: vi.fn(async () => true) }));
vi.mock('@/lib/discord', () => ({
  sendCommentNotification: vi.fn(async () => undefined),
}));
vi.mock('@/db', async () => {
  const { createTestDb } = await import('@/test/test-db');
  return { db: await createTestDb() };
});

const reply = { authorName: '독자', password: 'secret', content: '답글' };
let postId: number;
let parentId: number;

function readLink() {
  const { html } = send.mock.lastCall![0];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return doc.querySelector('a')?.getAttribute('href');
}

beforeEach(async () => {
  send.mockClear();
  vi.mocked(sendCommentNotification).mockClear();
  await db.delete(posts);
  const [post] = await db
    .insert(posts)
    .values([
      { title: '제목', slug: 'post', status: 'published' },
      { title: '다른 글', slug: 'other', status: 'published' },
    ])
    .returning();
  postId = post.id;
  const [parent] = await db
    .insert(comments)
    .values({
      postId,
      authorName: '부모',
      email: 'parent@example.com',
      passwordHash: 'hash',
      content: '댓글',
    })
    .returning();
  parentId = parent.id;
});

describe('답글 알림 메일의 글 링크', () => {
  it.each(['other', 'post?ref=1', 'a"><img src="x'])(
    '방문자 답글은 보낸 주소(%s)와 상관없이 그 글로 간다',
    async (slug) => {
      await addComment(postId, slug, { ...reply, parentId }, 'ko');

      expect(send).toHaveBeenCalledOnce();
      expect(readLink()).toMatch(/\/posts\/post$/);
    }
  );

  it('Discord 알림의 글 주소도 DB에서 찾은 것을 쓴다', async () => {
    await addComment(postId, 'other', reply, 'ko');

    expect(sendCommentNotification).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ postSlug: 'post' })
    );
  });

  it.each(['other', 'post?ref=1', 'a"><img src="x'])(
    '관리자 답글은 보낸 주소(%s)와 상관없이 그 글로 간다',
    async (slug) => {
      await addAdminReply(postId, slug, parentId, { content: '답글' });

      expect(send).toHaveBeenCalledOnce();
      expect(readLink()).toMatch(/\/posts\/post$/);
    }
  );
});

describe('알림에 쓰는 언어판', () => {
  type Status = 'draft' | 'published';
  async function setStatus(korean: Status, english: Status) {
    await db.update(posts).set({ status: korean });
    await db
      .insert(postTranslations)
      .values({ postId, locale: 'en', title: 'Title', status: english });
  }

  const replies = [
    [
      '영어 글에서 쓴 방문자 답글',
      () => addComment(postId, 'post', { ...reply, parentId }, 'en'),
    ],
    [
      '한국어 글에서 쓴 방문자 답글',
      () => addComment(postId, 'post', { ...reply, parentId }, 'ko'),
    ],
    [
      '관리자 답글',
      () => addAdminReply(postId, 'post', parentId, { content: '답글' }),
    ],
  ] as const;

  it.each(replies)(
    '한국어판이 공개돼 있으면 한국어 제목과 주소를 쓴다: %s',
    async (_name, addReply) => {
      await setStatus('published', 'published');
      expect(await addReply()).toEqual({ success: true });

      expect(send).toHaveBeenCalledOnce();
      expect(send.mock.lastCall![0].subject).toContain('"제목"');
      expect(new URL(readLink()!).pathname).toBe('/posts/post');
    }
  );

  it.each(replies)(
    '영어판만 공개돼 있으면 영어 제목과 주소를 쓴다: %s',
    async (_name, addReply) => {
      await setStatus('draft', 'published');
      expect(await addReply()).toEqual({ success: true });

      expect(send).toHaveBeenCalledOnce();
      expect(send.mock.lastCall![0].subject).toContain('"Title"');
      expect(new URL(readLink()!).pathname).toBe('/en/posts/post');
      expect(JSON.stringify(send.mock.calls)).not.toContain('제목');
    }
  );

  it.each([
    ['published', { postTitle: '제목', locale: 'ko' }],
    ['draft', { postTitle: 'Title', locale: 'en' }],
  ] as const)(
    '한국어판이 %s이면 Discord 알림은 %j를 쓴다',
    async (korean, expected) => {
      await setStatus(korean, 'published');
      await addComment(postId, 'post', reply, 'en');

      expect(sendCommentNotification).toHaveBeenCalledExactlyOnceWith({
        ...expected,
        postSlug: 'post',
        authorName: reply.authorName,
        content: reply.content,
        isReply: false,
      });
    }
  );

  it('공개된 언어판이 없으면 관리자 답글은 저장하고 메일은 보내지 않는다', async () => {
    await setStatus('draft', 'draft');

    expect(
      await addAdminReply(postId, 'post', parentId, { content: '답글' })
    ).toEqual({ success: true });
    expect(await db.$count(comments)).toBe(2);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('받지 않는 댓글', () => {
  async function addPost(status: 'draft' | 'published') {
    const [post] = await db
      .insert(posts)
      .values({ title: '새 글', slug: `new-${status}`, status })
      .returning();
    return post.id;
  }

  async function expectRejected(id: number, parent?: number) {
    const before = await db.$count(comments);

    expect(
      await addComment(id, 'post', { ...reply, parentId: parent }, 'ko')
    ).toStrictEqual({ success: false, error: '댓글 작성에 실패했습니다' });
    expect(await db.$count(comments)).toBe(before);
    expect(send).not.toHaveBeenCalled();
    expect(sendCommentNotification).not.toHaveBeenCalled();
  }

  it('공개되지 않은 글이나 없는 글이면 저장하지도 알리지도 않는다', async () => {
    const draftId = await addPost('draft');
    await db
      .insert(postTranslations)
      .values({ postId: draftId, locale: 'en', title: 'Draft' });

    await expectRejected(draftId);
    await expectRejected(draftId, parentId);
    await expectRejected(999999);
    await expectRejected(999999, parentId);
  });

  it('부모가 그 글의 댓글이 아니면 저장하지도 알리지도 않는다', async () => {
    await expectRejected(await addPost('published'), parentId);
    await expectRejected(postId, 999999);
  });
});
