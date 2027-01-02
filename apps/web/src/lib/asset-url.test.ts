import { expect, it } from 'vitest';
import nextConfig from '../../next.config';
import { assetHostname, isAssetUrl } from './asset-url';

it.each([
  ['https://assets.yjlogs.com/images/post-1/image1.png', true],
  ['http://assets.yjlogs.com/images/a.png', false],
  ['https://example.com/a.png', false],
  ['https://assets.yjlogs.com.example.com/a.png', false],
  ['/a.png', false],
  ['', false],
])('%s → %s', (url, expected) => {
  expect(isAssetUrl(url)).toBe(expected);
});

it('글 목록이 열 수 있는 주소와 같은 규칙이다', () => {
  expect(nextConfig.images?.remotePatterns).toEqual([
    { protocol: 'https', hostname: assetHostname },
  ]);
});
