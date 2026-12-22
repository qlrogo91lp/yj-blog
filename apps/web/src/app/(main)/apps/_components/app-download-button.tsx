import { cn } from '@/lib/utils';

type Props = {
  appStoreUrl: string;
  note?: string;
  className?: string;
  buttonClassName?: string;
  noteClassName?: string;
};

/** 앱마다 색만 다르다. 색은 `buttonClassName`으로 준다. */
export function AppDownloadButton({
  appStoreUrl,
  note,
  className,
  buttonClassName,
  noteClassName,
}: Props) {
  return (
    <div className={className}>
      <a
        href={appStoreUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          'inline-flex h-13 flex-none items-center justify-center rounded-full px-6.5 text-base font-semibold whitespace-nowrap transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-current',
          buttonClassName
        )}
      >
        Download on the App Store
      </a>
      {note && <span className={noteClassName}>{note}</span>}
    </div>
  );
}
