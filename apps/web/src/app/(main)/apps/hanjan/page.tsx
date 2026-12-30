import { buildAppMetadata } from '../_utils/app-metadata';
import { ContactArea } from './_areas/contact.area';
import { HeroArea } from './_areas/hero.area';
import { RecordsArea } from './_areas/records.area';
import { WatchArea } from './_areas/watch.area';
import { hanjanMeta, hanjanOgImage } from './_utils/hanjan-content';

export const metadata = buildAppMetadata({
  slug: hanjanMeta.slug,
  title: hanjanMeta.storeName,
  description: hanjanMeta.description,
  ogImage: hanjanOgImage,
  locale: 'ko_KR',
});

/**
 * App Store 지원 주소로도 쓰는 간단한 소개 페이지.
 * 출시 전이라 다운로드 버튼이 없고 앱 목록(`apps-data.ts`)에도 넣지 않았다.
 */
export default function HanjanPage() {
  return (
    // id는 저작권 줄과 메뉴 줄 뒤의 색(hanjan.css)이 쓴다
    <div
      id="hanjan"
      lang="ko"
      className="dark relative overflow-x-clip bg-hanjan-bg leading-normal text-hanjan-fg antialiased"
    >
      <HeroArea />
      <WatchArea />
      <RecordsArea />
      <ContactArea />
    </div>
  );
}
