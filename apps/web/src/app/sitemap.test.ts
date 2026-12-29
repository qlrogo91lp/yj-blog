import sitemap from './sitemap';

vi.mock('@/db/queries/posts', () => ({
  selectPosts: async () => ({ items: [] }),
}));
vi.mock('@/db/queries/post-translations', () => ({
  selectPublishedEnglishPosts: async () => [],
}));
vi.mock('@/db/queries/series', () => ({
  selectSeriesList: async () => [],
}));

describe('sitemap', () => {
  it('앱 소개페이지 네 개가 들어 있다', async () => {
    const paths = (await sitemap()).map(({ url }) => new URL(url).pathname);
    expect(paths).toEqual(
      expect.arrayContaining([
        '/apps/haruchi-fit',
        '/apps/golf-counter',
        '/apps/ralli',
        '/apps/character-counter',
      ])
    );
  });
});
