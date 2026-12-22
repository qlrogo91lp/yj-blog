import Link from 'next/link';
import { cn } from '@/lib/utils';
import { AppDownloadButton } from './app-download-button';

type Props = {
  heading: string;
  body: string;
  appStoreUrl: string;
  privacyHref: string;
  supportEmail: string;
  className?: string;
  mutedClassName?: string;
  /** 마우스를 올리거나 키보드로 옮겨 갔을 때의 링크 색 */
  linkClassName?: string;
  buttonClassName?: string;
};

/** 소개페이지의 마무리 구간. 앱마다 문구와 색만 다르다. */
export function AppFinalCta({
  heading,
  body,
  appStoreUrl,
  privacyHref,
  supportEmail,
  className,
  mutedClassName,
  linkClassName,
  buttonClassName,
}: Props) {
  const linkClassNames = cn(
    'rounded-sm underline-offset-4 transition-colors hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current',
    linkClassName
  );

  return (
    <section className={className}>
      <div className="mx-auto flex w-full max-w-290 flex-col gap-6.5 px-5 py-18 lg:flex-row lg:items-center lg:justify-between lg:pt-32.5 lg:pb-27.5">
        <div>
          <h2 className="text-[34px] leading-[1.06] font-bold tracking-[-0.035em] text-balance lg:text-[52px] xl:text-[64px]">
            {heading}
          </h2>
          <p className={cn('mt-4 text-[17px]', mutedClassName)}>{body}</p>
        </div>
        <div>
          <AppDownloadButton
            appStoreUrl={appStoreUrl}
            buttonClassName={cn('w-full lg:w-auto', buttonClassName)}
          />
          <div
            className={cn(
              'mt-5.5 flex justify-center gap-5.5 text-sm',
              mutedClassName
            )}
          >
            <Link href={privacyHref} className={linkClassNames}>
              Privacy Policy
            </Link>
            <a href={`mailto:${supportEmail}`} className={linkClassNames}>
              Support
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
