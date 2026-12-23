import { AppFinalCta } from '../_components/app-final-cta';
import { AppJsonLd } from '../_components/app-json-ld';
import { buildAppMetadata } from '../_utils/app-metadata';
import { CountArea } from './_areas/count.area';
import { HealthArea } from './_areas/health.area';
import { HeroArea } from './_areas/hero.area';
import { RecordsArea } from './_areas/records.area';
import { WatchArea } from './_areas/watch.area';
import {
  golfCounterMeta,
  golfFinalCta,
  golfOgImage,
} from './_utils/golf-counter-content';
import { downloadButtonClassName } from './_utils/golf-styles';

export const metadata = buildAppMetadata({
  slug: golfCounterMeta.slug,
  title: golfCounterMeta.title,
  description: golfCounterMeta.description,
  ogImage: golfOgImage,
});

export default function GolfCounterPage() {
  return (
    // id는 저작권 줄과 메뉴 줄 뒤의 색(golf-counter.css)이 쓴다
    <div
      id="golf-counter"
      lang="en"
      className="dark relative overflow-x-clip bg-golf-bg leading-normal text-golf-fg antialiased"
    >
      <AppJsonLd
        slug={golfCounterMeta.slug}
        name={golfCounterMeta.name}
        description={golfCounterMeta.description}
        category={golfCounterMeta.category}
        subCategory={golfCounterMeta.subCategory}
        operatingSystem={golfCounterMeta.operatingSystem}
        downloadUrl={golfCounterMeta.appStoreUrl}
        iconSrc={golfCounterMeta.iconSrc}
      />

      <HeroArea />
      <CountArea />
      <WatchArea />
      <HealthArea />
      <RecordsArea />
      <AppFinalCta
        heading={golfFinalCta.heading}
        body={golfFinalCta.body}
        appStoreUrl={golfCounterMeta.appStoreUrl}
        privacyHref={golfCounterMeta.privacyHref}
        supportEmail={golfCounterMeta.supportEmail}
        mutedClassName="text-golf-muted"
        linkClassName="hover:text-golf-fg focus-visible:text-golf-fg"
        buttonClassName={downloadButtonClassName}
      />
    </div>
  );
}
