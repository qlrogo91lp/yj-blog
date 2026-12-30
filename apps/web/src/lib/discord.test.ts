import { afterEach, expect, it, vi } from 'vitest';
import { sendCommentNotification } from './discord';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  ['ko', '/posts/post'],
  ['en', '/en/posts/post'],
] as const)('%s 글의 알림은 %s로 이어진다', async (locale, pathname) => {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response());
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('DISCORD_WEBHOOK_URL', 'https://discord.example.com/webhook');

  await sendCommentNotification({
    postTitle: 'Title',
    postSlug: 'post',
    locale,
    authorName: 'Alex',
    content: 'Hi',
    isReply: false,
  });

  const { embeds } = JSON.parse(String(fetchMock.mock.lastCall![1]?.body));
  expect(embeds[0].title).toBe('💬 "Title"에 댓글이 달렸습니다');
  expect(new URL(embeds[0].url).pathname).toBe(pathname);
});
