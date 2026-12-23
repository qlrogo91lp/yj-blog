import type { AppImage } from '../../_utils/app-image';

export const ralliMeta = {
  slug: 'ralli',
  name: 'Ralli',
  title: 'Ralli – Tennis Score Counter for Apple Watch',
  description:
    'Keep tennis score with a tap or a turn of the Digital Crown on Apple Watch. Ralli logs each match as a workout and keeps scores and stats on iPhone. Free.',
  supportEmail: 'qlrogo91lp@gmail.com',
  appStoreUrl: 'https://apps.apple.com/us/app/ralli/id6449350578',
  privacyHref: '/apps/ralli/privacy',
  iconSrc: '/ralli/icon1.png',
  category: 'SportsApplication',
  subCategory: 'Sports',
  operatingSystem: 'iOS 17.0 or later, watchOS 10.0 or later',
} as const;

export const ralliOgImage: AppImage = {
  src: '/ralli/og-1.png',
  alt: 'Ralli. Tennis scores, right on your wrist.',
  width: 1200,
  height: 630,
};

/**
 * 앱 화면. 바꿀 때는 여기만 고친다.
 * 최적화된 이미지가 1년 동안 캐시되므로 새 파일은 새 이름으로 넣는다.
 * 점수 화면과 새 경기 화면은 움직여야 해서 `_components`에서 HTML로 그린다.
 */
export const ralliScreens = {
  watchMetrics: {
    src: '/ralli/watch-metrics-en.webp',
    alt: 'Tennis workout on Apple Watch: 1:27:12, 642 active kcal, 148 bpm',
    width: 422,
    height: 514,
  },
  detail: {
    src: '/ralli/iphone-match-detail-en.webp',
    alt: 'Match detail on iPhone: a best-of-three win, 6–4, 3–6, [10–7]',
    width: 804,
    height: 1748,
  },
  calendar: {
    src: '/ralli/iphone-history-calendar-en.webp',
    alt: 'Tennis days in October 2026 on the iPhone calendar',
    width: 804,
    height: 1748,
  },
  stats: {
    src: '/ralli/iphone-summary-all-time-en.webp',
    alt: 'All-time stats on iPhone: 55 matches and a 60% win rate',
    width: 804,
    height: 1748,
  },
} satisfies Record<string, AppImage>;

export const ralliHero = {
  eyebrow: 'Ralli · Tennis score counter for Apple Watch',
  heading: 'Tennis scores, right on your wrist.',
  body: 'Keep score with a tap or a turn of the Digital Crown. Your phone stays in the bag.',
  note: 'Free · Apple Watch & iPhone',
  label: 'The score goes up with each tap on Apple Watch',
};

export const ralliRules = {
  heading: 'Play by your own rules.',
  body: 'Start with the format you actually play.',
  points: [
    'One set, or best of three',
    'Sets to 4, 5, or 6 games',
    'No-ad scoring, tiebreak, or a match tiebreak',
  ],
  label: 'Choosing a match format on iPhone',
};

export const ralliWatch = {
  heading: 'Turn the crown. Point\u00a0scored.',
  body: "Turn the Digital Crown up for your point, down for your opponent's. Tapping works too.",
  points: [
    'Undo a miscount, all the way back to the first point',
    'Open Ralli from your watch face with a complication',
  ],
  label:
    "Turning the Digital Crown up scores your point, down scores your opponent's",
  guides: {
    up: { direction: 'Up', result: 'your point' },
    down: { direction: 'Down', result: "opponent's point" },
  },
};

export const ralliHealth = {
  heading: 'A match is a workout — logged automatically.',
  body: 'Every match runs as a tennis workout. Time, calories, and heart rate are saved to Apple Health.',
};

export const ralliRecords = {
  heading: 'Every match, back on your iPhone.',
  points: [
    'Set-by-set scores for every match',
    'Your tennis days on a calendar',
    'Weekly, monthly, and all-time stats, with your win rate',
  ],
  galleryLabel: 'iPhone screens',
  screens: [ralliScreens.detail, ralliScreens.calendar, ralliScreens.stats],
};

export const ralliFinalCta = {
  heading: 'Go win the next one.',
  body: 'Free on the App Store for Apple Watch and iPhone.',
};
