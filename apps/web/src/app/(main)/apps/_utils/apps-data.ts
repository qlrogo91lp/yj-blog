import { golfCounterMeta } from '../golf-counter/_utils/golf-counter-content';
import { hanjanMeta, hanjanScreens } from '../hanjan/_utils/hanjan-content';
import {
  haruchiFitMeta,
  haruchiFitScreens,
} from '../haruchi-fit/_utils/haruchi-fit-content';
import type { AppImage } from './app-image';

export type AppPlatform = 'ios' | 'watch' | 'web';

/** 목록 카드 위쪽에 보이는 앱 화면 */
export type AppCover =
  | {
      kind: 'devices';
      /** 카드 바탕색 */
      className: string;
      phone: AppImage;
      /** 기기 틀 없이 찍은 워치 화면 */
      watch: AppImage;
    }
  | {
      kind: 'watch';
      className: string;
      /** 기기 틀까지 들어 있는 워치 그림 */
      watch: AppImage;
    }
  | { kind: 'character-counter' };

export type App = {
  slug: string;
  name: string;
  description: string;
  iconSrc?: string;
  cover: AppCover;
  platforms: AppPlatform[];
  tags: string[];
  longDescription: string;
  links: { label: string; url: string }[];
};

export const apps: App[] = [
  {
    slug: haruchiFitMeta.slug,
    name: haruchiFitMeta.name,
    description: '운동한 날마다 한 칸, 근력·유산소 기록 앱',
    iconSrc: haruchiFitMeta.iconSrc,
    cover: {
      kind: 'devices',
      className: 'bg-haruchi-bg',
      phone: { ...haruchiFitScreens.stats, alt: '하루치핏 통계 화면' },
      watch: { ...haruchiFitScreens.watchLift, alt: '하루치핏 워치 화면' },
    },
    platforms: ['ios', 'watch'],
    tags: ['운동', '건강'],
    longDescription:
      '애플워치에서 운동을 시작하고 끝내면 그날의 칸이 채워지는 기록 앱입니다. 근력과 유산소를 탭 한 번으로 바꾸고, 아이폰에서 칸과 기록, 통계를 확인합니다.',
    links: [{ label: 'App Store', url: haruchiFitMeta.appStoreUrl }],
  },
  {
    slug: golfCounterMeta.slug,
    name: golfCounterMeta.name,
    description: '골프 라운드 스트로크 카운터 앱',
    iconSrc: golfCounterMeta.iconSrc,
    cover: {
      kind: 'watch',
      className: 'bg-[#07130a]',
      watch: {
        src: '/golf-counter/watch-cover-counter-en.webp',
        alt: 'GolfCounter 워치 화면',
        width: 844,
        height: 1028,
      },
    },
    platforms: ['ios', 'watch'],
    tags: ['골프', '스포츠'],
    longDescription:
      '라운드 중 스트로크와 퍼팅 수를 애플워치에서 바로 기록하는 앱입니다. 워치가 메인 입력이고, 아이폰에서는 라운드 기록과 통계를 확인합니다.',
    links: [{ label: 'App Store', url: golfCounterMeta.appStoreUrl }],
  },
  {
    slug: 'ralli',
    name: 'Ralli',
    description: '테니스 경기 중 점수 카운터 앱',
    iconSrc: '/ralli/icon1.png',
    cover: {
      kind: 'watch',
      className: 'bg-[#101a08]',
      watch: {
        src: '/ralli/watch-cover-score-en.webp',
        alt: 'Ralli 워치 화면',
        width: 844,
        height: 1028,
      },
    },
    platforms: ['ios', 'watch'],
    tags: ['테니스', '스포츠'],
    longDescription:
      '테니스 경기 중 점수를 빠르고 편리하게 카운트할 수 있는 iOS 앱입니다. 게임·세트·매치 단위로 점수를 자동 관리합니다.',
    links: [],
  },
  {
    slug: hanjanMeta.slug,
    name: hanjanMeta.name,
    description: '마신 잔과 나의 한도를 살펴보는 기록 앱',
    iconSrc: hanjanMeta.iconSrc,
    cover: {
      kind: 'devices',
      className: 'bg-hanjan-bg',
      phone: { ...hanjanScreens.home, alt: '한잔 홈 화면' },
      watch: { ...hanjanScreens.watch, alt: '한잔 워치 화면' },
    },
    platforms: ['ios', 'watch'],
    tags: ['기록', '건강'],
    longDescription:
      '마신 잔을 기록하고 나의 한도를 살펴보는 앱입니다. 아이폰과 애플워치에서 기록하고, 지난 기록을 차분히 돌아봅니다.',
    links: [{ label: 'App Store', url: hanjanMeta.appStoreUrl }],
  },
  {
    slug: 'character-counter',
    name: '글자 수 세기',
    description: '이력서·자기소개서 글자 수 확인',
    cover: { kind: 'character-counter' },
    platforms: ['web'],
    tags: ['글쓰기'],
    longDescription:
      '이력서나 자기소개서를 입력하면 공백 포함·제외 글자 수를 바로 확인할 수 있습니다.',
    links: [],
  },
];
