'use client';

import { type MotionValue, motion, useTransform } from 'framer-motion';
import { cn } from '@/lib/utils';

type Segment = { time: string; label: string };

type Props = {
  lift: Segment;
  cardio: Segment;
  /** 고정 구간의 진행(0~1). 0~60%에 근력, 66~90%에 유산소가 찬다. */
  progress: MotionValue<number>;
};

const segmentClassName =
  'relative isolate flex h-15.5 flex-col justify-center overflow-hidden rounded-[14px] pl-3 text-sm leading-[1.3] whitespace-nowrap lg:h-19 lg:flex-row lg:items-center lg:justify-start lg:gap-[0.35em] lg:rounded-[18px] lg:pl-6.5 lg:text-xl';

export function TimeBarAction({ lift, cardio, progress }: Props) {
  const liftX = useTransform(progress, [0, 0.6], ['-55%', '0%']);
  const cardioX = useTransform(progress, [0.66, 0.9], ['-101%', '0%']);
  const cardioColor = useTransform(
    progress,
    [0.7, 0.8],
    ['#b9cde8', '#0b1a2e']
  );

  return (
    <div className="grid grid-cols-[minmax(0,3fr)_minmax(5.25rem,1fr)] gap-2">
      <div
        className={cn(segmentClassName, 'bg-[#4a3410] text-haruchi-on-orange')}
      >
        <motion.span
          aria-hidden="true"
          data-testid="lift-fill"
          className="absolute inset-0 -z-1 rounded-[inherit] bg-haruchi-orange"
          style={{ x: liftX }}
        />
        <strong className="text-base lg:text-xl">{lift.time}</strong>{' '}
        {lift.label}
      </div>
      <motion.div
        className={cn(segmentClassName, 'bg-[#26374e]')}
        style={{ color: cardioColor }}
      >
        <motion.span
          aria-hidden="true"
          data-testid="cardio-fill"
          className="absolute inset-0 -z-1 rounded-[inherit] bg-haruchi-cardio"
          style={{ x: cardioX }}
        />
        <strong className="text-base lg:text-xl">{cardio.time}</strong>{' '}
        {cardio.label}
      </motion.div>
    </div>
  );
}
