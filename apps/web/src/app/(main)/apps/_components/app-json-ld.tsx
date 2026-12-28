import { serializeJsonLd } from '@/lib/json-ld';
import { appUrl, assetUrl } from '../_utils/app-metadata';

type Props = {
  slug: string;
  name: string;
  description: string;
  /** schema.org 분류. 예: `HealthApplication` */
  category: string;
  /** App Store 분류. 예: `Health & Fitness` */
  subCategory?: string;
  operatingSystem: string;
  downloadUrl: string;
  iconSrc: string;
};

/** 무료 앱의 SoftwareApplication 정보. 평점은 실제 값이 생기기 전에는 넣지 않는다. */
export function AppJsonLd({
  slug,
  name,
  description,
  category,
  subCategory,
  operatingSystem,
  downloadUrl,
  iconSrc,
}: Props) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name,
    description,
    applicationCategory: category,
    applicationSubCategory: subCategory,
    operatingSystem,
    url: appUrl(slug),
    downloadUrl,
    image: assetUrl(iconSrc),
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: serializeJsonLd(jsonLd),
      }}
    />
  );
}
