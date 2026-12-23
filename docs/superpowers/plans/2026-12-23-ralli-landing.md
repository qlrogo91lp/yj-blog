# Ralli 소개페이지 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. 서브에이전트를 띄우지 않고 순서대로 직접 실행한다.

> **완료 (2026-12-23):** 단위 테스트 587개, 화면 테스트 50개, 빌드, 린트, 바꾼 파일 포맷 통과. Lighthouse SEO 100. 하루치핏은 폭 4개 x 장면 11개를 작업 전과 픽셀로 비교해 같다. 영어 화면이 일찍 준비되어 임시 그림은 쓰지 않았다. `CrownScore`·`CrownGuide`·`HeroWatch`는 `_actions`, 새 경기 화면의 단계는 `rules.area.tsx`가 갖는다.

**Goal:** `/apps/ralli`를 확정 시안대로 다시 만들고, 스크롤 워치 부품을 여러 장 넘기기와 값 바꾸기로 넓히고, 390·375px 가로 넘침을 없앤다.

**Architecture:** 하루치핏에서 만든 공통 부품 위에 정적 area를 올린다. 스크롤 워치는 틀·크라운을 함께 쓰는 두 컴포넌트(`ScrollWatchAction` 화면 넘기기, `ScrollWatchValueAction` 값 바꾸기)로 나누고, 구간 → 움직임 값 계산은 순수 함수로 뺀다. 되풀이 움직임(첫 화면, 새 경기)은 단계 번호 하나(`useTimeline`)로 돌리고 서버 렌더와 "움직임 줄이기"에서는 멈춘 그림을 그린다.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, framer-motion, Vitest, Playwright

**Spec:** Linear YJ-66 댓글 "시안 확정 (2026-12-23)" > "스펙 (2026-12-22)" > 이슈 본문. 공통은 YJ-65의 같은 댓글. 3장 넘기기는 YJ-67 "시안 확정". APPS = `apps/web/src/app/(main)/apps`

## Global Constraints

- 제목 `Ralli – Tennis Score Counter for Apple Watch` (뒤에 `| YJlogs` 없음)
- 설명 `Keep tennis score with a tap or a turn of the Digital Crown on Apple Watch. Ralli logs each match as a workout and keeps scores and stats on iPhone. Free.`
- 색: 바탕 `#07100B`/`#0F1B14`, 글자 `#F2F5F0`/`#A0AB9F`, 강조 `#C8FF3D`/`#101A00`, ME `#30D158`·`#071F0D`, OPP `#FF9230`·`#26160A`, 코트 선 `rgba(200,255,61,.34)`
- 문구는 스펙에 있는 것만. 잠금 화면/Dynamic Island, 단식·복식, Smart Stack, 경기 기록 "자동 저장"은 쓰지 않는다
- 하루치핏의 겉모습과 움직임은 그대로다. GolfCounter 페이지는 만들지 않는다
- iOS 17.0 / watchOS 10.0. 임시 이미지는 `temp-`로 시작하고, 남아 있으면 PR을 열지 않는다
- 이미지를 바꿀 때는 새 파일 이름. 시뮬레이터는 켜지 않는다

## Review Focus

- 375x553·375x667, 주소창이 접히고 펴질 때: 고정이 풀리지 않고 글·워치·Up/Down 표시가 잘리지 않는다 (Task 6)
- 가로로 든 폰, 스크립트가 뜨기 전: 처음부터 고정하지 않는다 (Task 6)
- 움직임 줄이기: 30:15로 멈추고, hydration 뒤에 옛 스타일이 남지 않는다 (Task 3, 4, 6)
- 빠르게 스크롤해 여러 구간을 건너뜀, 위로 되감기: 점수가 진행도에 맞는 값으로 바로 간다 (Task 3, 6)
- 화면 밖에 있는 되풀이 움직임: 멈춰 있고, 다시 보이면 이어진다 (Task 3)

---

### Task 1: 스크롤 워치 넓히기

**Files:** Modify `APPS/_actions/scroll-watch.action.tsx`, `APPS/haruchi-fit/_utils/haruchi-fit-content.ts`; Create `APPS/_utils/crown-motion.ts`(+test), `APPS/_actions/scroll-watch.test.tsx`

**Produces:**
- `type MotionTrack<T> = { input: number[]; output: T[] }`, `type ScrollRange = readonly [number, number]`
- `type CrownTurn = { range: ScrollRange; direction: 'up' | 'down' }`
- `pageTrack(turns)`, `pageCrownTrack(turns)`, `pageHintTracks(turns)`, `turnCrownTrack(turns)`, `turnHintTracks(turns, direction)`
- `ScrollWatchAction({ label, screens, progress, className, sizes, hintColor? })`, `screens: { pages: ({ image } | { id, content })[]; turns: ScrollRange[]; toggle?: { image, tap }; pinnedAreas?: ScreenArea[]; shade?: ReactNode }` (`toggle`은 마지막 장에 걸린다)
- `ScrollWatchValueAction({ label, turns: CrownTurn[], progress, className, sizes, children })`

- [x] 단언: 하루치핏 값 유지 — `pageTrack([[.08,.48]])` = 0.08→0%, 0.48→-100%; 크라운 0.04→45%, 0.5→0%; 화살표 0.42→1, 0.5→0
- [x] 단언: 3장 `[[.08,.4],[.54,.86]]` — 0.4~0.54는 -100%에 머묾, 0.86→-200%, 크라운 45→10→-25%
- [x] 단언: 값 바꾸기 `up,up,down` — 크라운 20→0→-20→0%, 위 화살표는 0에서 보이고 아래 화살표는 0.6부터
- [x] 단언: 3장(그림 2장 + HTML 1장)을 렌더하면 세 장이 순서대로 있고, 진행도 1에서 `translateY(-200%)`
- [x] 실패 확인 → 구현 → 하루치핏 단위 테스트까지 통과 → 커밋

### Task 2: 공통 부품을 하루치핏에서 꺼내기

**Files:** Create `APPS/_utils/landing-styles.ts`, `APPS/_hooks/usePinnedSection.ts`, `src/styles/app-landing.css`; Move `haruchi-fit/_components/point-list.tsx` → `APPS/_components/point-list.tsx`; Create `APPS/_components/phone-gallery.tsx`; Modify `phone-frame.tsx`(children), 하루치핏 area들

**Produces:**
- `wrapClassName`, `headingClassName`, `bodyClassName` (색 없음)
- `usePinnedSection(): { ref, progress, isStatic }` — 움직임 줄이기 또는 `(orientation: landscape) and (max-height: 559px)`
- `PointList({ points, lead?, className, markerClassName, itemClassNames? })`
- `PhoneGallery({ label, screens, screenClassName, frameClassNames? })`
- `PhoneFrame({ image, sizes } | { children })`

- [x] 옮기고, 단위 테스트와 `e2e/haruchi-fit.spec.ts` 통과, 1440·390 화면이 작업 전과 같은지 픽셀로 비교 → 커밋

### Task 3: Ralli 화면 부품

**Files:** Create `APPS/_hooks/useTimeline.ts`(+test), `ralli/_components/{score-screen,new-match-screen}.tsx`, `ralli/_actions/{hero-watch,match-format,crown-score,crown-guide}.action.tsx`(+test), `ralli/_utils/ralli-motion.ts`(+test)

**Produces:**
- `useTimeline({ durations: number[], startIndex, isPlaying }): number | null` — 멈춰 있으면 `null`
- `ScoreScreen({ me, opp, games: [number, number], tap?, flash? })`
- `NewMatchScreen({ games: 4|5|6, isNoAd, isMatchTiebreak, isBestOfThree, finger? })`
- `crownTurns: CrownTurn[]` = 8~26 up, 34~52 up, 60~78 down; `scoreAt(progress)` = 0:0 → .19 15:0 → .45 30:0 → .71 30:15

- [x] 단언: `scoreAt` 경계값, 건너뛰기와 되감기
- [x] 단언: 첫 화면 순서 0:0 → 15:0 → 15:15 → 30:15 → 40:15 → 0:0(5:3), 합 13초, 한 단계에 한 점
- [x] 단언: 새 경기 순서 Games 4 → No-AD → Match Tiebreak → Best of 3, 합 11초, 켜지는 항목 2·3·3·1번
- [x] 단언: 움직임 줄이기에서 30:15, 4:3과 Games 4·No-AD·Match Tiebreak로 멈춤
- [x] 실패 확인 → 구현 → 통과 → 커밋

### Task 4: 페이지

**Files:** Rewrite `ralli/page.tsx`, `ralli/_areas/{hero,rules,watch,workout,replay}.area.tsx`, `ralli/_utils/ralli-content.ts`, `ralli/README.md`, `src/styles/ralli.css`; Create `ralli/page.test.tsx`; Delete 옛 area 테스트, `ralli-{marquee,shot,cta-button,json-ld,section-label}.tsx`, `final-cta.area.tsx`

- [x] 단언: 제목 6개 순서, 첫 화면 문장·버튼, 스토어 링크 2개, 방침·메일 링크, `lang="en"`, 메타데이터, JSON-LD, 뺄 문구가 없음
- [x] 구현. 고정 길이는 PC `100svh+1900px`, 모바일 `100svh+1420px` → 통과 → 커밋

### Task 5: 본문 최소 폭과 앱 목록 카드

**Files:** `src/app/layout.tsx`, `APPS/_utils/apps-data.ts`, `e2e/mobile-overflow.spec.ts`

- [x] 홈, 글 목록, 글 하나, 앱 목록, 세 소개페이지를 390·375px에서 재는 테스트 → 실패 확인
- [x] `min-w-100`과 예외 두 개를 뺀다. 넘치는 곳이 드러나면 그 자리에서 고친다. PC 1440 화면은 전후 비교 → 커밋
- [x] 목록 카드의 워치 그림을 새 이름으로 바꾼다

### Task 6: 화면 테스트, 영어 화면, 확인

**Files:** `e2e/ralli.spec.ts`, `public/ralli/*`, `og-1.png`

- [x] 새 구성에 맞춘 E2E (Review Focus 포함)
- [x] 영어 화면을 받아 임시 그림을 바꾸고 HTML 화면의 모양·값을 맞춘다. 공유 이미지 1200x630
- [x] test:run, build, lint, 바꾼 파일 prettier, e2e, Lighthouse SEO 100
- [x] 1440·390 구간별 캡처, 시안과 비교 → 푸시, develop으로 PR(`YJ-66`), 자동 검사와 충돌 확인
