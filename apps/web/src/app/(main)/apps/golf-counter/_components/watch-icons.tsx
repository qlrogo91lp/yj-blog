type IconProps = {
  className?: string;
};

const lineProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export function ChevronIcon({
  direction,
  className,
}: IconProps & { direction: 'left' | 'right' }) {
  return (
    <svg {...lineProps} strokeWidth="3" className={className}>
      <path
        d={
          direction === 'left'
            ? 'M16.5 2.500L7 12l9.500 9.500'
            : 'M7.5 2.500L17 12l-9.500 9.500'
        }
      />
    </svg>
  );
}

export function UndoIcon({ className }: IconProps) {
  return (
    <svg {...lineProps} strokeWidth="3" className={className}>
      <path d="M8 1.500L1.500 8L8 14.500M2 8H15a7.200 7.200 0 0 1 0 14.400h-4.500" />
    </svg>
  );
}

export function GolferIcon({ className }: IconProps) {
  return (
    <svg {...lineProps} strokeWidth="2.3" className={className}>
      <circle cx="10" cy="4" r="1.9" fill="currentColor" stroke="none" />
      <path d="M10 8.500l1 5.500-2 6M11 14l3.500 6M10 8.500l5 2.500M15 11L21 4" />
    </svg>
  );
}

export function FlagIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 26" fill="currentColor" className={className}>
      <path d="M0 2.200C1.500.8 4 0 6.800 0c4.500 0 6.700 2.200 10.700 2.200 2.300 0 3.700-.7 4.900-.7 1 0 1.600.7 1.600 1.700v11.600c0 1-.4 1.600-1.400 2-1.400.6-3.200.9-5.100.9-4.500 0-6.900-2.100-10.900-2.100-1.800 0-3 .3-4 .7v8.200c0 .9-.6 1.500-1.300 1.500S0 25.400 0 24.500z" />
    </svg>
  );
}
