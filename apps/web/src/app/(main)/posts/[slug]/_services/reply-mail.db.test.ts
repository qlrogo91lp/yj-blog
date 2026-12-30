import { desc, eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addAdminReply } from '@/app/admin/comments/_services/add-admin-reply';
import { db } from '@/db';
import * as translationQueries from '@/db/queries/post-translations';
import { comments, postTranslations, posts } from '@/db/schema';
import { sendCommentNotification } from '@/lib/discord';
import type { PostLocale } from '@/lib/post-locale';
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
    await db.update(posts).set({ status: korean }).where(eq(posts.id, postId));
    await db
      .insert(postTranslations)
      .values({ postId, locale: 'en', title: 'Title', status: english });
  }

  const replies = {
    '한국어 글에서 쓴 방문자 답글': () =>
      addComment(postId, 'post', { ...reply, parentId }, 'ko'),
    '영어 글에서 쓴 방문자 답글': () =>
      addComment(postId, 'post', { ...reply, parentId }, 'en'),
    '관리자 답글': () =>
      addAdminReply(postId, 'post', parentId, { content: '답글' }),
  };
  const mails = {
    ko: {
      subject: '[블로그] "제목" 글에 답글이 달렸습니다',
      path: '/posts/post',
      link: '글 보러가기',
      replied: '님이 답글을 남겼습니다:',
      other: /Title|\/en\/|replied|View post/,
    },
    en: {
      subject: '[YJlogs] New reply on "Title"',
      path: '/en/posts/post',
      link: 'View post',
      replied: ' replied to your comment:',
      other: /제목|남겼습니다|보러가기/,
    },
  };

  /** 댓글을 쓴 언어, 한국어판 상태, 영어판 상태, 보내는 메일의 언어 */
  const cases = [
    ['ko', 'published', 'published', 'ko'],
    ['ko', 'published', 'draft', 'ko'],
    ['ko', 'draft', 'published', 'en'],
    ['en', 'published', 'published', 'en'],
    ['en', 'published', 'draft', 'ko'],
    ['en', 'draft', 'published', 'en'],
  ] as const;

  describe.each(Object.entries(replies))('%s', (_name, addReply) => {
    it.each(cases)(
      '%s 댓글에 달리면, 한국어판 %s·영어판 %s일 때 %s 메일을 보낸다',
      async (commentLocale, korean, english, expected) => {
        await setStatus(korean, english);
        await db.update(comments).set({ locale: commentLocale });

        expect(await addReply()).toMatchObject({ success: true });

        expect(send).toHaveBeenCalledOnce();
        const mail = send.mock.lastCall![0];
        const { subject, path, link, replied, other } = mails[expected];
        expect(mail.subject).toBe(subject);
        const body = new DOMParser().parseFromString(mail.html, 'text/html');
        expect(new URL(body.querySelector('a')!.href).pathname).toBe(path);
        expect(body.querySelector('a')?.textContent).toBe(link);
        expect(body.querySelector('p')?.textContent).toMatch(
          new RegExp(`${replied}$`)
        );
        expect(JSON.stringify(mail)).not.toMatch(other);
      }
    );

    it.each(['ko', 'en'] as const)(
      '%s 댓글에 달려도 두 언어판이 모두 비공개이면 보내지 않는다',
      async (commentLocale) => {
        await setStatus('draft', 'draft');
        await db.update(comments).set({ locale: commentLocale });

        await addReply();

        expect(send).not.toHaveBeenCalled();
      }
    );
  });

  it('두 언어판이 모두 비공개여도 관리자 답글은 저장한다', async () => {
    await setStatus('draft', 'draft');
    expect(await replies['관리자 답글']()).toEqual({
      success: true,
      isMailSkipped: true,
    });
    expect(await db.$count(comments)).toBe(2);
  });

  it('메일을 보냈거나 댓글 쓴 사람이 주소를 남기지 않았으면 보내지 않았다고 알리지 않는다', async () => {
    const sent = { success: true, isMailSkipped: false };
    expect(await replies['관리자 답글']()).toEqual(sent);

    await setStatus('draft', 'draft');
    await db.update(comments).set({ email: null });
    expect(await replies['관리자 답글']()).toEqual(sent);
  });

  it('방문자 답글을 저장하는 사이 글이 비공개가 되면 메일 없이 성공한다', async () => {
    const publicPost = await translationQueries.selectPublicPost(postId);
    const select = vi
      .spyOn(translationQueries, 'selectPublicPost')
      .mockResolvedValueOnce(publicPost)
      .mockResolvedValueOnce(null);

    expect(await replies['한국어 글에서 쓴 방문자 답글']()).toEqual({
      success: true,
    });
    expect(select).toHaveBeenCalledTimes(2);
    expect(send).not.toHaveBeenCalled();
    select.mockRestore();
  });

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
});

describe('댓글에 적는 언어', () => {
  async function readLastLocale() {
    const [comment] = await db
      .select({ locale: comments.locale })
      .from(comments)
      .orderBy(desc(comments.id))
      .limit(1);
    return comment.locale;
  }

  it('댓글을 쓴 글의 언어를 적고, 모르는 값은 적지 않고 한국어로 둔다', async () => {
    for (const [locale, saved] of [
      ['ko', 'ko'],
      ['en', 'en'],
      ['fr', 'ko'],
      [undefined, 'ko'],
    ]) {
      const result = await addComment(
        postId,
        'post',
        reply,
        locale as PostLocale
      );
      expect(result).toEqual({ success: true });
      expect(await readLastLocale()).toBe(saved);
    }
  });

  it.each(['ko', 'en'] as const)(
    '관리자 답글은 답하는 댓글의 언어(%s)를 따르고, 지운 댓글이어도 같다',
    async (locale) => {
      for (const isDeleted of [false, true]) {
        await db
          .update(comments)
          .set({ locale, isDeleted })
          .where(eq(comments.id, parentId));
        await addAdminReply(postId, 'post', parentId, { content: '답글' });
        expect(await readLastLocale()).toBe(locale);
      }
      // 지운 댓글에 단 답글은 알리지 않는다
      expect(send).toHaveBeenCalledOnce();
    }
  );

  it('언어를 적지 않고 저장한 댓글은 한국어이고 한국어 메일을 받는다', async () => {
    await db.execute(sql`
      insert into comments (post_id, author_name, email, password_hash, content)
      values (${postId}, '옛 독자', 'old@example.com', 'hash', '옛 댓글')
    `);
    expect(await readLastLocale()).toBe('ko');
    const [old] = await db
      .select({ id: comments.id })
      .from(comments)
      .orderBy(desc(comments.id))
      .limit(1);
    await db
      .insert(postTranslations)
      .values({ postId, locale: 'en', title: 'Title', status: 'published' });

    await addComment(postId, 'post', { ...reply, parentId: old.id }, 'en');

    expect(send.mock.lastCall![0].subject).toBe(
      '[블로그] "제목" 글에 답글이 달렸습니다'
    );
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
