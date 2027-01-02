import type { AppImage } from '../../_utils/app-image';

/**
 * App Store에 등록한 이름. 바뀌면 여기만 고친다. 페이지 제목에만 쓰고,
 * 본문에서는 `hanjanMeta.name`(한잔, Hanjan)으로 부른다.
 */
const storeName = {
  ko: '한잔 - 음주 기록과 주량 관리',
  en: 'Hanjan - Drink Tracker',
} as const;

export const hanjanMeta = {
  slug: 'hanjan',
  name: '한잔',
  nameEn: 'Hanjan',
  storeName: storeName.ko,
  storeNameEn: storeName.en,
  description:
    '내가 정한 한도까지만, 천천히. 마신 잔과 나의 한도를 iPhone과 Apple Watch에서 확인하고, 지난 기록을 차분히 돌아보는 앱입니다.',
  supportEmail: 'qlrogo91lp@gmail.com',
  privacyHref: '/apps/hanjan/privacy',
  appStoreUrl: 'https://apps.apple.com/kr/app/id6850462180',
  iconSrc: '/hanjan/icon.png',
} as const;

/** 앱 아이콘이 술잔 그림이라 전용 이미지 대신 사이트 기본 이미지를 쓴다. */
export const hanjanOgImage: AppImage = {
  src: '/og-default.png',
  alt: 'YJlogs',
  width: 1200,
  height: 630,
};

/**
 * 앱 화면. 한도 안의 화면만 쓴다.
 * 최적화된 이미지가 1년 동안 캐시되므로 새 파일은 새 이름으로 넣는다.
 */
export const hanjanScreens = {
  home: {
    src: '/hanjan/iphone-home-ko.webp',
    alt: 'iPhone 홈 화면. 한도 8잔 가운데 3잔을 기록했다',
    width: 804,
    height: 1748,
  },
  toast: {
    src: '/hanjan/iphone-toast-ko.webp',
    alt: 'iPhone 짠 모드 화면. 이번은 마시지 않고 짠만 하는 차례다',
    width: 804,
    height: 1748,
  },
  calendar: {
    src: '/hanjan/iphone-calendar-ko.webp',
    alt: 'iPhone 기록 캘린더. 12월 요약과 고른 날의 기록이 보인다',
    width: 804,
    height: 1748,
  },
  // 맨 아래 삭제 버튼이 보이지 않게 메모까지만 남기고 자른 이미지다
  detail: {
    src: '/hanjan/iphone-record-detail-ko.webp',
    alt: 'iPhone 기록 상세. 장소, 마신 잔, 함께한 사람, 다음 날 상태와 메모가 보인다',
    width: 804,
    height: 1508,
  },
  watch: {
    src: '/hanjan/watch-session-ko.webp',
    alt: 'Apple Watch 화면. 한도 8잔 가운데 3잔을 기록했다',
    width: 422,
    height: 514,
  },
} satisfies Record<string, AppImage>;

export const hanjanHero = {
  eyebrow: '한잔 · iPhone과 Apple Watch',
  heading: '내가 정한 한도까지만, 천천히',
  body: '한잔(Hanjan)은 마신 잔을 기록하고 나의 한도를 살펴보는 앱입니다. 지난 기록도 차분히 돌아볼 수 있어요.',
  note: 'iOS 17 이상 · watchOS 10 이상 · 화면 언어는 한국어',
};

export const hanjanWatch = {
  heading: '폰에서도, 워치에서도',
  body: '어느 기기에서든 기록하고, 잘못 누른 기록은 취소할 수 있어요.',
  points: [
    '평소 주량을 소주 잔 수로 정하고 한도까지 얼마나 남았는지 확인',
    '한도의 80%와 100%에 도달하면 알림으로 안내',
    '워치 없이 iPhone만으로도 사용 가능',
  ],
};

export const hanjanRecords = {
  heading: '쉬어가고, 돌아보고',
  points: [
    '짠 모드를 켜면 두 번 중 한 번은 마시지 않고 쉬어가요',
    '목록과 캘린더에서 지난 기록과 이번 달 요약을 확인해요',
    '다음 날 상태, 함께한 사람, 장소와 메모를 선택해서 남겨요',
  ],
  galleryLabel: 'iPhone 화면',
  screens: [hanjanScreens.toast, hanjanScreens.calendar, hanjanScreens.detail],
};

export const hanjanContact = {
  id: 'contact',
  heading: '문의',
  body: '사용하다 궁금한 점이나 불편한 점이 있으면 메일로 알려 주세요.',
  notice:
    '한잔은 성인을 위한 기록 앱입니다. 혈중알코올농도를 계산하지 않으며, 의학적 조언이나 운전해도 되는지에 대한 판단을 제공하지 않습니다.',
};
