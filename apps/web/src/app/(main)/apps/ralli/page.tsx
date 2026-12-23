import { AppFinalCta } from '../_components/app-final-cta';
import { AppJsonLd } from '../_components/app-json-ld';
import { buildAppMetadata } from '../_utils/app-metadata';
import { HealthArea } from './_areas/health.area';
import { HeroArea } from './_areas/hero.area';
import { RecordsArea } from './_areas/records.area';
import { RulesArea } from './_areas/rules.area';
import { WatchArea } from './_areas/watch.area';
import { ralliFinalCta, ralliMeta, ralliOgImage } from './_utils/ralli-content';
import { downloadButtonClassName } from './_utils/ralli-styles';

export const metadata = buildAppMetadata({
  slug: ralliMeta.slug,
  title: ralliMeta.title,
  description: ralliMeta.description,
  ogImage: ralliOgImage,
});

export default function RalliPage() {
  return (
    // id는 저작권 줄과 메뉴 줄 뒤의 색(ralli.css)이 쓴다
    <div
      id="ralli"
      lang="en"
      className="dark relative overflow-x-clip bg-ralli-bg leading-normal text-ralli-fg antialiased"
    >
      <AppJsonLd
        slug={ralliMeta.slug}
        name={ralliMeta.name}
        description={ralliMeta.description}
        category={ralliMeta.category}
        subCategory={ralliMeta.subCategory}
        operatingSystem={ralliMeta.operatingSystem}
        downloadUrl={ralliMeta.appStoreUrl}
        iconSrc={ralliMeta.iconSrc}
      />

      <HeroArea />
      <RulesArea />
      <WatchArea />
      <HealthArea />
      <RecordsArea />
      <AppFinalCta
        heading={ralliFinalCta.heading}
        body={ralliFinalCta.body}
        appStoreUrl={ralliMeta.appStoreUrl}
        privacyHref={ralliMeta.privacyHref}
        supportEmail={ralliMeta.supportEmail}
        mutedClassName="text-ralli-muted"
        linkClassName="hover:text-ralli-fg focus-visible:text-ralli-fg"
        buttonClassName={downloadButtonClassName}
      />
    </div>
  );
}
