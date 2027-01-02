import Link from 'next/link';
import { cn } from '@/lib/utils';
import { AppDownloadButton } from '../../_components/app-download-button';
import { PhoneFrame } from '../../_components/phone-frame';
import { wrapClassName } from '../../_utils/landing-styles';
import {
  hanjanHero,
  hanjanMeta,
  hanjanScreens,
} from '../_utils/hanjan-content';
import {
  downloadButtonClassName,
  linkClassName,
} from '../_utils/hanjan-styles';

export function HeroArea() {
  const { eyebrow, heading, body, note } = hanjanHero;

  return (
    <section
      className={cn(
        wrapClassName,
        'flex flex-col gap-12 pt-9 pb-18 lg:flex-row lg:items-center lg:justify-between lg:gap-20 lg:py-20 xl:pr-22.5'
      )}
    >
      <div className="lg:max-w-140">
        <p className="text-sm font-semibold text-hanjan-amber lg:text-[15px]">
          {eyebrow}
        </p>
        <h1 className="mt-3 mb-4 text-[38px] leading-[1.15] font-bold tracking-[-0.035em] text-balance break-keep lg:mt-4.5 lg:mb-5.5 lg:text-[56px] xl:text-[64px]">
          {heading}
        </h1>
        <p className="text-[17px] text-pretty break-keep text-hanjan-muted lg:text-xl lg:leading-normal">
          {body}
        </p>
        <AppDownloadButton
          appStoreUrl={hanjanMeta.appStoreUrl}
          note={note}
          className="mt-6 flex flex-col items-start gap-3 lg:mt-8"
          buttonClassName={downloadButtonClassName}
          noteClassName="text-[13px] break-keep text-hanjan-muted lg:text-sm"
        />
        <div className="mt-5 flex flex-wrap gap-x-5.5 gap-y-3 text-sm text-hanjan-muted">
          <a
            href={`mailto:${hanjanMeta.supportEmail}`}
            className={linkClassName}
          >
            메일로 문의하기
          </a>
          <Link href={hanjanMeta.privacyHref} className={linkClassName}>
            개인정보 처리방침
          </Link>
        </div>
      </div>
      <PhoneFrame
        image={hanjanScreens.home}
        sizes="(min-width: 1024px) 310px, 250px"
        className="w-62.5 self-center lg:w-77.5"
      />
    </section>
  );
}
