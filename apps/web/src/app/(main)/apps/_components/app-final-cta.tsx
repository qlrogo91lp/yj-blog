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
  buttonClassName,
}: Props) {
  const linkClassName =
    'underline-offset-4 transition-colors hover:text-current hover:underline';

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
            <Link href={privacyHref} className={linkClassName}>
              Privacy Policy
            </Link>
            <a href={`mailto:${supportEmail}`} className={linkClassName}>
              Support
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
