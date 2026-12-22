import { Globe, LucideIcon, Smartphone, Watch } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AppPlatform } from '../_utils/apps-data';

const platformMeta: Record<AppPlatform, { label: string; Icon: LucideIcon }> = {
  ios: { label: 'iPhone', Icon: Smartphone },
  watch: { label: 'Watch', Icon: Watch },
  web: { label: 'Web', Icon: Globe },
};

type Props = {
  platforms: AppPlatform[];
  className?: string;
};

export function AppPlatformChips({ platforms, className }: Props) {
  return (
    <ul
      className={cn(
        'flex flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground',
        className
      )}
    >
      {platforms.map((platform) => {
        const { label, Icon } = platformMeta[platform];
        return (
          <li key={platform} className="inline-flex items-center gap-1">
            <Icon size={12} aria-hidden="true" />
            {label}
          </li>
        );
      })}
    </ul>
  );
}
