import { AppFinalCta } from '../_components/app-final-cta';
import { AppJsonLd } from '../_components/app-json-ld';
import { buildAppMetadata } from '../_utils/app-metadata';
import { GridArea } from './_areas/grid.area';
import { HealthArea } from './_areas/health.area';
import { HeroArea } from './_areas/hero.area';
import { RecordsArea } from './_areas/records.area';
import { WatchArea } from './_areas/watch.area';
import {
  haruchiFitFinalCta,
  haruchiFitMeta,
  haruchiFitOgImage,
} from './_utils/haruchi-fit-content';
import { downloadButtonClassName } from './_utils/haruchi-fit-styles';

export const metadata = buildAppMetadata({
  slug: haruchiFitMeta.slug,
  title: haruchiFitMeta.title,
  description: haruchiFitMeta.description,
  ogImage: haruchiFitOgImage,
});

export default function HaruchiFitPage() {
  return (
    // id는 body 최소 폭(layout.tsx)과 저작권 줄 색(haruchi-fit.css)이 쓴다
    <div
      id="haruchi-fit"
      lang="en"
      className="dark relative overflow-x-clip bg-haruchi-bg leading-normal text-haruchi-fg antialiased"
    >
      <AppJsonLd
        slug={haruchiFitMeta.slug}
        name={haruchiFitMeta.name}
        description={haruchiFitMeta.description}
        category={haruchiFitMeta.category}
        subCategory={haruchiFitMeta.subCategory}
        operatingSystem={haruchiFitMeta.operatingSystem}
        downloadUrl={haruchiFitMeta.appStoreUrl}
        iconSrc={haruchiFitMeta.iconSrc}
      />

      <HeroArea />
      <GridArea />
      <WatchArea />
      <HealthArea />
      <RecordsArea />
      <AppFinalCta
        heading={haruchiFitFinalCta.heading}
        body={haruchiFitFinalCta.body}
        appStoreUrl={haruchiFitMeta.appStoreUrl}
        privacyHref={haruchiFitMeta.privacyHref}
        supportEmail={haruchiFitMeta.supportEmail}
        mutedClassName="text-haruchi-muted"
        linkClassName="hover:text-haruchi-fg focus-visible:text-haruchi-fg"
        buttonClassName={downloadButtonClassName}
      />
    </div>
  );
}
