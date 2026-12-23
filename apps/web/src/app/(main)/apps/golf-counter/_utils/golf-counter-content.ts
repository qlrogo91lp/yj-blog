import type { AppImage } from '../../_utils/app-image';

export const golfCounterMeta = {
  slug: 'golf-counter',
  name: 'GolfCounter',
  title: 'GolfCounter – Golf Stroke Counter for Apple Watch',
  description:
    'Count strokes and putts with one tap on Apple Watch. GolfCounter logs every round as a workout and keeps your scorecard and stats on iPhone. Free.',
  supportEmail: 'qlrogo91lp@gmail.com',
  appStoreUrl:
    'https://apps.apple.com/us/app/golfcounter-with-watch/id6448967372',
  privacyHref: '/apps/golf-counter/privacy',
  iconSrc: '/golf-counter/golf-counter.png',
  category: 'SportsApplication',
  subCategory: 'Sports',
  operatingSystem: 'iOS 17.0 or later, watchOS 10.0 or later',
} as const;

export const golfOgImage: AppImage = {
  src: '/golf-counter/og-1.png',
  alt: 'GolfCounter. Every stroke, right on your wrist.',
  width: 1200,
  height: 630,
};

/**
 * 앱 화면. 바꿀 때는 여기만 고친다.
 * 최적화된 이미지가 1년 동안 캐시되므로 새 파일은 새 이름으로 넣는다.
 * 타수 화면과 파 고르기 화면은 움직여야 해서 `_components`에서 HTML로 그린다.
 */
export const golfScreens = {
  scorecardFront: {
    src: '/golf-counter/watch-scorecard-front-en.webp',
    alt: 'Scorecard for holes 1–9 on Apple Watch: 51 strokes, 5 over par',
    width: 422,
    height: 514,
  },
  scorecardBack: {
    src: '/golf-counter/watch-scorecard-back-en.webp',
    alt: 'Scorecard for holes 10–12 on Apple Watch',
    width: 422,
    height: 514,
  },
  watchMetrics: {
    src: '/golf-counter/watch-metrics-en.webp',
    alt: 'Golf workout on Apple Watch: 2:41:36, 684 active kcal, 112 bpm',
    width: 422,
    height: 514,
  },
  history: {
    src: '/golf-counter/iphone-history-en.webp',
    alt: 'Round history on iPhone: over-par and strokes for every round',
    width: 804,
    height: 1748,
  },
  detail: {
    src: '/golf-counter/iphone-round-detail-en.webp',
    alt: 'Round detail on iPhone: 80 strokes, 32 putts, and par, strokes, and putts for each hole',
    width: 804,
    height: 1748,
  },
  // 아래쪽 Score Distribution은 항목 이름이 선, 막대와 겹쳐 보여 그 위에서 자른 이미지다 (YJ-69)
  stats: {
    src: '/golf-counter/iphone-stats-top-en.webp',
    alt: 'Stats on iPhone: over-par trend across 8 rounds, best score +9, and 1.9 putts per hole',
    width: 804,
    height: 1288,
  },
} satisfies Record<string, AppImage>;

export const golfHero = {
  eyebrow: 'GolfCounter · Golf stroke counter for Apple Watch',
  heading: 'Every stroke, right on your wrist.',
  body: 'Tap once per stroke on Apple Watch. Your scorecard and stats are waiting on iPhone.',
  note: 'Free · Apple Watch & iPhone',
  label: 'Each tap on Apple Watch fills one segment of the ring',
};

export const golfCount = {
  heading: 'One tap. One\u00a0stroke.',
  body: 'Tap the ring after each swing. It fills one segment per stroke and shows your score against par.',
  /** 순서를 바꾸면 `golf-motion.ts`의 `point`도 함께 고친다. */
  points: [
    'Count swings and putts separately',
    'Undo a miscount with one tap',
    'Nine or eighteen holes, par 3, 4, or 5 for each',
  ],
  label: 'Pick the par, tap once per swing and putt, and undo a miscount',
};

export const golfWatch = {
  heading: 'The full scorecard, a turn away.',
  body: 'Turn the Digital Crown to flip from the counter to your scorecard.',
  points: [
    'Strokes and over-par for every hole',
    'Front nine and back nine on their own pages',
    'Open GolfCounter from your watch face with a complication',
  ],
  label:
    'Turning the Digital Crown moves from the counter to the front nine, then the back nine',
  screenNames: ['Counter', 'Holes 1–9', 'Holes 10–18'],
};

export const golfHealth = {
  heading: 'A round is a workout — logged automatically.',
  body: 'Every round runs as a golf workout. Time, calories, and heart rate are saved to Apple Health.',
};

export const golfRecords = {
  heading: 'Every round adds\u00a0up.',
  points: [
    'Par, strokes, and putts for every hole',
    'Mis-tapped a stroke? Fix it on your iPhone',
    'Over-par trend, best score, and putts per hole',
  ],
  galleryLabel: 'iPhone screens',
  screens: [golfScreens.history, golfScreens.detail, golfScreens.stats],
};

export const golfFinalCta = {
  heading: 'Play the round. Not your phone.',
  body: 'Free on the App Store for Apple Watch and iPhone.',
};
