import { apps } from './apps-data';

describe('apps', () => {
  it('한잔을 소개페이지 주소, 앱 화면, App Store 링크와 함께 보여 준다', () => {
    expect(apps.find(({ slug }) => slug === 'hanjan')).toMatchObject({
      name: '한잔',
      iconSrc: '/hanjan/icon.png',
      cover: { kind: 'devices' },
      platforms: ['ios', 'watch'],
      links: [
        {
          label: 'App Store',
          url: 'https://apps.apple.com/kr/app/id6850462180',
        },
      ],
    });
  });
});
