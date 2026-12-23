import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { FormatState } from '../_utils/ralli-motion';

type CardProps = {
  title: string;
  body: string;
  className?: string;
};

function FormatCard({ title, body, className }: CardProps) {
  return (
    <div
      className={cn(
        'absolute inset-x-24 h-91 rounded-[calc(16*var(--spacing))] bg-[#333] px-20.5 pt-22 transition-[background-color,box-shadow] duration-250',
        className
      )}
    >
      <b className="block text-[calc(22*var(--spacing))] font-bold tracking-[-0.04em]">
        {title}
      </b>
      <span className="mt-12.5 block text-[calc(14*var(--spacing))] tracking-[-0.01em] text-[#a3a3a3]">
        {body}
      </span>
      <svg
        viewBox="0 0 8 14"
        fill="none"
        stroke="#999"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="absolute top-26 right-21 w-8.5"
      >
        <path d="M1 1l6 6-6 6" />
      </svg>
    </div>
  );
}

type RowProps = {
  label: string;
  className?: string;
  children: ReactNode;
};

function OptionRow({ label, className, children }: RowProps) {
  return (
    <div
      className={cn(
        'absolute inset-x-24 flex h-32 items-center justify-between text-[calc(15*var(--spacing))] tracking-[-0.015em]',
        className
      )}
    >
      <span>{label}</span>
      {children}
    </div>
  );
}

type SwitchProps = {
  isOn: boolean;
  testId?: string;
};

function Switch({ isOn, testId }: SwitchProps) {
  return (
    <span
      data-testid={testId}
      data-on={isOn}
      className={cn(
        '-mr-2 h-28 w-63 rounded-full p-2 transition-colors duration-250',
        isOn ? 'bg-ralli-me' : 'bg-[#464649]'
      )}
    >
      <span
        className={cn(
          'block h-24 w-37 rounded-full bg-white transition-transform duration-250',
          isOn && 'translate-x-22'
        )}
      />
    </span>
  );
}

type Props = FormatState & {
  /** 맨 위. 누르는 자리를 보이는 데 쓴다. */
  tap?: ReactNode;
};

const gameOptions = [4, 5, 6] as const;

/**
 * iPhone의 새 경기 화면. 앱에서 찍은 402 x 874pt 화면의 1pt를 `--spacing` 한 칸으로 써서
 * 폰 폭이 바뀌어도 같은 비율로 커지고 작아진다.
 */
export function NewMatchScreen({
  games,
  isNoAd,
  isMatchTiebreak,
  isBestOfThree,
  tap,
}: Props) {
  return (
    <div className="@container size-full">
      <div className="ralli-screen relative size-full overflow-hidden bg-black leading-none text-white [--spacing:calc(100cqw/402)]">
        <span className="absolute top-23.5 left-61 text-[calc(17*var(--spacing))] font-semibold">
          9:41
        </span>
        <svg
          viewBox="0 0 86 14"
          fill="currentColor"
          className="absolute top-25.5 left-277 w-86"
        >
          <rect x="0" y="8" width="3.6" height="6" rx="1.2" />
          <rect x="5.7" y="5.7" width="3.6" height="8.3" rx="1.2" />
          <rect x="11.4" y="3" width="3.6" height="11" rx="1.2" />
          <rect x="17.1" y="0.5" width="3.6" height="13.5" rx="1.2" />
          <path
            d="M30 4.600a12 12 0 0 1 17 0M33 8a7.5 7.5 0 0 1 11 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
          />
          <path d="M35.5 10.700a4.3 4.3 0 0 1 6 0L38.5 13.800z" />
          <rect x="56" y="0.3" width="26.5" height="13.4" rx="4" />
          <path d="M83.5 5v4.200a2.2 2.2 0 0 0 0-4.200z" />
        </svg>

        <span className="absolute top-62 left-16 grid size-44 place-items-center rounded-full bg-[#222] shadow-[inset_0_0_0_calc(0.7*var(--spacing))_rgb(255_255_255/0.14)]">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-24"
          >
            <path d="M15 4l-8 8 8 8" />
          </svg>
        </span>
        <b className="absolute inset-x-0 top-70 text-center text-[calc(28*var(--spacing))] font-bold tracking-[-0.04em]">
          New Match
        </b>

        <FormatCard
          title="One Set"
          body="Quick practice, one set"
          className="top-168"
        />
        <FormatCard
          title="Best of 3"
          body="Official match, first to win 2 sets"
          className={cn(
            'top-283.5',
            isBestOfThree &&
              'bg-[#1d4a2a] shadow-[inset_0_0_0_calc(2*var(--spacing))_var(--color-ralli-me)]'
          )}
        />
        <span className="absolute inset-x-24 top-398.5 h-px bg-[#2b2b2d]" />

        <OptionRow label="Games" className="top-423">
          <span
            data-testid="format-games"
            data-games={games}
            className="relative flex h-32 w-160 rounded-full bg-[#1c1c1f] text-[calc(13*var(--spacing))] leading-32 font-semibold"
          >
            <span
              className={cn(
                'absolute top-2 left-2 h-28 w-50 rounded-full bg-[#5a5a5f] transition-transform duration-250',
                games === 5 && 'translate-x-53',
                games === 6 && 'translate-x-106'
              )}
            />
            {gameOptions.map((option) => (
              <span key={option} className="relative flex-1 text-center">
                {option}
              </span>
            ))}
          </span>
        </OptionRow>
        <OptionRow label="No-AD" className="top-476">
          <Switch isOn={isNoAd} testId="format-no-ad" />
        </OptionRow>
        <OptionRow label="No Tiebreak" className="top-528">
          <Switch isOn={false} />
        </OptionRow>
        <OptionRow label="Match Tiebreak" className="top-580">
          <Switch isOn={isMatchTiebreak} testId="format-match-tiebreak" />
        </OptionRow>

        <div className="absolute top-791 left-107 h-62 w-188 rounded-full bg-[#202020] text-center text-[calc(10*var(--spacing))] font-medium shadow-[inset_0_0_0_calc(0.7*var(--spacing))_rgb(255_255_255/0.16)]">
          <span className="absolute top-4 right-4 h-54 w-94 rounded-full bg-[#0a0a0a]" />
          <span className="absolute top-11 left-4 w-94">
            <svg
              viewBox="0 0 24 32"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mx-auto h-26"
            >
              <circle
                cx="15"
                cy="3.2"
                r="3.2"
                fill="currentColor"
                stroke="none"
              />
              <path d="M12.5 10.500l-1.5 8 6.5 3.5-3.5 5.500M10.5 23l-2 2.5-6 5M5 14.500l1-4.5 6.5-1 4 5 5.5-1.5" />
            </svg>
            <span className="mt-4 block">Workout</span>
          </span>
          <span className="absolute top-13 right-4 w-94 text-[#0697ff]">
            <svg viewBox="0 0 31 21" className="mx-auto h-21">
              <rect width="31" height="21" rx="3" fill="currentColor" />
              <g fill="none" stroke="#0a0a0a" strokeWidth="1.5">
                <path d="M15.5 0v21M0 5.500h3.500a1.5 1.5 0 0 1 1.5 1.500v7a1.5 1.5 0 0 1-1.5 1.500H0M31 5.500h-3.500a1.5 1.5 0 0 0-1.5 1.500v7a1.5 1.5 0 0 0 1.5 1.500H31" />
                <circle cx="15.5" cy="10.5" r="4.8" />
              </g>
              <circle cx="15.5" cy="10.5" r="1.8" fill="#0a0a0a" />
            </svg>
            <span className="mt-7 block">Match</span>
          </span>
        </div>
        {tap}
      </div>
    </div>
  );
}
