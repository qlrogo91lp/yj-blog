import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addAdminReply } from '@/app/admin/comments/_services/add-admin-reply';
import { db } from '@/db';
import { comments, posts } from '@/db/schema';
import { addComment } from './add-comment';

const send = vi.hoisted(() =>
  vi.fn<(mail: { html: string }) => Promise<void>>()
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
      await addComment(postId, slug, { ...reply, parentId });

      expect(send).toHaveBeenCalledOnce();
      expect(readLink()).toMatch(/\/posts\/post$/);
    }
  );

  it.each(['other', 'post?ref=1', 'a"><img src="x'])(
    '관리자 답글은 보낸 주소(%s)와 상관없이 그 글로 간다',
    async (slug) => {
      await addAdminReply(postId, slug, parentId, { content: '답글' });

      expect(send).toHaveBeenCalledOnce();
      expect(readLink()).toMatch(/\/posts\/post$/);
    }
  );
});
