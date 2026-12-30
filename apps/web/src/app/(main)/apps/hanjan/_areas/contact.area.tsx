import Link from 'next/link';
import { cn } from '@/lib/utils';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { ContactButton } from '../_components/contact-button';
import { hanjanContact, hanjanMeta } from '../_utils/hanjan-content';
import { bodyClassName, linkClassName } from '../_utils/hanjan-styles';

export function ContactArea() {
  const { id, heading, body, notice } = hanjanContact;

  return (
    <section id={id} className={cn(wrapClassName, 'py-18 lg:py-27.5')}>
      <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className={headingClassName}>{heading}</h2>
          <p className={bodyClassName}>{body}</p>
          <p className="mt-4 text-[17px] font-semibold break-all lg:text-[19px]">
            <a
              href={`mailto:${hanjanMeta.supportEmail}`}
              className={linkClassName}
            >
              {hanjanMeta.supportEmail}
            </a>
          </p>
        </div>
        <div className="flex flex-col items-start gap-5 lg:items-center">
          <ContactButton email={hanjanMeta.supportEmail} />
          <Link
            href={hanjanMeta.privacyHref}
            className={cn('text-sm text-hanjan-muted', linkClassName)}
          >
            개인정보 처리방침
          </Link>
        </div>
      </div>
      <p className="mt-12 max-w-180 text-sm text-pretty break-keep text-hanjan-muted">
        {notice}
      </p>
    </section>
  );
}
