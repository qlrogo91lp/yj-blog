import Link from 'next/link';
import { type PostLocale, getPostPath } from '@/lib/post-locale';
import { cn } from '@/lib/utils';

const languages: { locale: PostLocale; name: string }[] = [
  { locale: 'ko', name: '한국어' },
  { locale: 'en', name: 'English' },
];

const itemClassName = 'rounded-full px-3 py-1 text-xs';

type Props = {
  slug: string;
  locale: PostLocale;
};

/** 같은 글의 다른 언어판으로 가는 버튼. 두 언어판이 모두 발행된 글에서만 그린다. */
export function LocaleSwitch({ slug, locale }: Props) {
  return (
    <div className="flex items-center gap-1 rounded-full bg-muted p-1">
      {languages.map((language) =>
        language.locale === locale ? (
          <span
            key={language.locale}
            aria-current="page"
            className={cn(
              itemClassName,
              'bg-background font-medium text-foreground shadow-xs'
            )}
          >
            {language.name}
          </span>
        ) : (
          <Link
            key={language.locale}
            href={getPostPath(slug, language.locale)}
            hrefLang={language.locale}
            lang={language.locale}
            className={cn(
              itemClassName,
              'text-muted-foreground transition-colors hover:text-foreground'
            )}
          >
            {language.name}
          </Link>
        )
      )}
    </div>
  );
}
