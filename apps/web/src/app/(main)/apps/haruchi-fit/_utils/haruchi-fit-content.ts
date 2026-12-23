import type { ScrollWatchScreens } from '../../_actions/scroll-watch.action';
import type { AppImage } from '../../_utils/app-image';

export const haruchiFitMeta = {
  slug: 'haruchi-fit',
  name: 'Haruchi Fit',
  title: 'Haruchi Fit – Workout Grid for Apple Watch & iPhone',
  description:
    'One square for every workout day. Start on Apple Watch, switch between lift and cardio with one tap, and watch your activity grid fill in. No sets to log.',
  supportEmail: 'qlrogo91lp@gmail.com',
  appStoreUrl: 'https://apps.apple.com/app/id6824680383',
  privacyHref: '/apps/haruchi-fit/privacy',
  iconSrc: '/haruchi-fit/icon.png',
  category: 'HealthApplication',
  subCategory: 'Health & Fitness',
  operatingSystem: 'iOS 17.0 or later, watchOS 10.0 or later',
} as const;

export const haruchiFitOgImage: AppImage = {
  src: '/haruchi-fit/og-1.png',
  alt: 'Haruchi Fit. One square for every workout day.',
  width: 1200,
  height: 630,
};

/**
 * 앱 화면. 바꿀 때는 여기만 고친다.
 * 최적화된 이미지가 1년 동안 캐시되므로 새 파일은 새 이름으로 넣는다.
 * 워치 화면은 기기 틀 없이 찍은 것을 쓴다.
 */
export const haruchiFitScreens = {
  home: {
    src: '/haruchi-fit/iphone-home-grid-en.webp',
    alt: 'iPhone home screen: the workout grid, 10 workouts this month, and recent workouts',
    width: 804,
    height: 1748,
  },
  calendar: {
    src: '/haruchi-fit/iphone-records-calendar-en.webp',
    alt: 'Workout calendar for October 2026 on iPhone',
    width: 804,
    height: 1748,
  },
  // 맨 아래 Delete 버튼이 보이지 않게 메모까지만 남기고 자른 이미지다
  detail: {
    src: '/haruchi-fit/iphone-record-detail-tags-note-en.webp',
    alt: 'Workout detail on iPhone: 54 min lift, 18 min cardio, Chest and Arms tags, and a note',
    width: 804,
    height: 1260,
  },
  stats: {
    src: '/haruchi-fit/iphone-year-stats-en.webp',
    alt: 'Yearly stats on iPhone with the year grid and 157 workouts',
    width: 804,
    height: 1748,
  },
  watchMetrics: {
    src: '/haruchi-fit/watch-live-metrics-en.webp',
    alt: 'Live workout time, calories, and heart rate on Apple Watch',
    width: 422,
    height: 514,
  },
  watchLift: {
    src: '/haruchi-fit/watch-lift-selected-en.webp',
    alt: 'Lift and Cardio switch on Apple Watch, Lift selected',
    width: 422,
    height: 514,
  },
  watchCardio: {
    src: '/haruchi-fit/watch-cardio-selected-en.webp',
    alt: 'Lift and Cardio switch on Apple Watch, Cardio selected',
    width: 422,
    height: 514,
  },
  watchSummary: {
    src: '/haruchi-fit/watch-workout-summary-en.webp',
    alt: 'Workout summary on Apple Watch: 1:12:00, Lift 54 min, Cardio 18 min',
    width: 422,
    height: 514,
  },
} satisfies Record<string, AppImage>;

/** 첫 화면의 칸. 한 줄이 한 주(일~토), 숫자는 운동 시간에 따른 4단계 색이다. */
const heroWeeks = [
  '0000002',
  '0002302',
  '4033102',
  '0040040',
  '0021203',
  '2023430',
  '3314300',
  '2003004',
  '204',
];

export const haruchiFitHero = {
  eyebrow: 'Haruchi Fit · Workout grid for Apple Watch',
  heading: 'One square for every workout day.',
  body: "Start a workout on Apple Watch and today's square fills in. No sets or weights to enter.",
  note: 'Free · Apple Watch & iPhone',
  grid: {
    label: 'Workout grid filling in day by day',
    /** 마지막 값이 오늘이다. */
    levels: heroWeeks.join('').split('').map(Number),
    months: [
      { label: 'Aug', week: 1 },
      { label: 'Sep', week: 3 },
      { label: 'Oct', week: 7 },
    ],
  },
};

export const haruchiFitGrid = {
  heading: 'A workout grid that keeps growing.',
  body: 'Every day you work out fills one square. The longer the workout, the deeper the color.',
  shades: 'Four shades, by workout time',
  points: [
    'Every year kept. Browse your grid year by year',
    'Like a GitHub contribution graph, for your gym days',
  ],
};

export const haruchiFitWatch = {
  heading: 'Lift and cardio in a single workout.',
  body: 'Switch between lift and cardio with one tap. Each part keeps its own time.',
  label:
    'Turning the Digital Crown moves from live metrics to the Lift and Cardio switch',
  screens: {
    pages: [
      { image: haruchiFitScreens.watchMetrics },
      { image: haruchiFitScreens.watchLift },
    ],
    turns: [[0.08, 0.48]],
    toggle: {
      image: haruchiFitScreens.watchCardio,
      tap: { top: 25.3, left: 73.5 },
    },
    pinnedAreas: [
      { top: 7.5, left: 74, width: 20, height: 6.5 },
      { top: 29.5, left: 95.8, width: 4.2, height: 8 },
    ],
  } satisfies ScrollWatchScreens,
  lift: { time: '54 min', label: 'of weights' },
  cardio: { time: '18 min', label: 'of running' },
  points: [
    'Start, pause, end, and save from Apple Watch alone',
    'A tap on your wrist confirms every switch',
    'Launch with one tap from a watch face complication',
  ],
};

export const haruchiFitHealth = {
  heading: 'Every workout, saved to Apple Health.',
  body: [
    'Time, calories, and heart rate are saved as a workout.',
    'Already have workouts in Apple Health? Import them to fill in your grid.',
  ],
};

export const haruchiFitRecords = {
  /** 첫 줄은 줄바꿈하지 않는다. */
  heading: ['No sets. No weights.', 'Just a tag and a note.'],
  points: [
    'Every workout on a calendar and a list',
    'Monthly and weekday patterns, plus your lift and cardio split',
    'Add a workout by hand on days without your watch',
  ],
  galleryLabel: 'iPhone screens',
  screens: [
    haruchiFitScreens.calendar,
    haruchiFitScreens.detail,
    haruchiFitScreens.stats,
  ],
};

export const haruchiFitFinalCta = {
  heading: "Fill in today's square.",
  body: 'Free on the App Store for Apple Watch and iPhone.',
};
