import Image from 'next/image';
import Link from 'next/link';
import { Type } from 'lucide-react';
import type { App } from '../_utils/apps-data';
import { AppCover } from './app-cover';
import { AppPlatformChips } from './app-platform-chips';

type Props = {
  app: App;
};

export function AppListItem({ app }: Props) {
  return (
    <Link
      href={`/apps/${app.slug}`}
      className="group block overflow-hidden rounded-[20px] bg-muted focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring dark:bg-card"
    >
      <AppCover cover={app.cover} />

      <div className="flex items-center gap-3 px-4.5 py-4">
        {app.iconSrc ? (
          <Image
            src={app.iconSrc}
            alt={`${app.name} 앱 아이콘`}
            width={46}
            height={46}
            sizes="46px"
            className="size-11.5 flex-none rounded-[11px]"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-11.5 flex-none place-items-center rounded-[11px] bg-foreground/5"
          >
            <Type size={22} />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] leading-[1.3] font-semibold tracking-tight">
            {app.name}
          </h2>
          <p className="mt-0.5 text-sm leading-[1.4] break-keep text-muted-foreground">
            {app.description}
          </p>
        </div>

        <AppPlatformChips
          platforms={app.platforms}
          className="mt-0.5 flex-none flex-col self-start lg:flex-row"
        />
      </div>
    </Link>
  );
}
