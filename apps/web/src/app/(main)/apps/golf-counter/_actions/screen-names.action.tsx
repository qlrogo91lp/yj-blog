'use client';

import { useState } from 'react';
import { type MotionValue, useMotionValueEvent } from 'framer-motion';
import { cn } from '@/lib/utils';
import type { ScrollRange } from '../../_utils/crown-motion';
import { pageAt } from '../_utils/golf-motion';

type Props = {
  names: string[];
  /** 워치 화면이 넘어가는 구간. 이름보다 하나 적다. */
  turns: readonly ScrollRange[];
  progress: MotionValue<number>;
};

/** 워치 화면의 이름들. 지금 보이는 화면의 이름이 켜진다. */
export function ScreenNamesAction({ names, turns, progress }: Props) {
  const [page, setPage] = useState(() => pageAt(progress.get(), turns));

  useMotionValueEvent(progress, 'change', (value) =>
    setPage(pageAt(value, turns))
  );

  return (
    <ol
      data-testid="screen-names"
      className="grid grid-cols-3 gap-1.75 text-[13.5px] font-semibold whitespace-nowrap max-[359px]:text-xs lg:gap-2.5 lg:text-[19px]"
    >
      {names.map((name, i) => (
        <li
          key={name}
          aria-current={i === page ? 'step' : undefined}
          className={cn(
            'grid h-12.5 place-items-center rounded-[14px] transition-colors duration-200 lg:h-15.5 lg:rounded-[18px]',
            i === page
              ? 'bg-golf-green text-golf-on-green'
              : 'bg-golf-name text-golf-name-fg'
          )}
        >
          {name}
        </li>
      ))}
    </ol>
  );
}
