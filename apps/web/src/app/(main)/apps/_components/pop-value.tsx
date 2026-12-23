'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';

type Props = {
  value: string | number;
  /** 위치와 크기, 글자 모양. 값은 이 상자 안에 겹쳐 놓인다. */
  className?: string;
};

/** 앱 화면의 숫자. 값이 바뀔 때만 톡 튀어나오고, 처음 그릴 때는 움직이지 않는다. */
export function PopValue({ value, className }: Props) {
  return (
    <span className={cn('relative block', className)}>
      <AnimatePresence initial={false}>
        <motion.span
          key={value}
          className="absolute inset-0 text-center"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: [0.7, 1.14, 1] }}
          transition={{ duration: 0.3 }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
