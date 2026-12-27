# GolfCounter 소개페이지 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. 서브에이전트를 띄우지 않고 순서대로 직접 실행한다.

> **완료 (2026-12-23):** 단위 테스트 554개, 화면 테스트 68개, 빌드, 린트, 바꾼 파일 포맷 통과. Lighthouse SEO 100, 접근성 100. 하루치핏은 작업 전과 픽셀로 같고, Ralli는 스크롤로 움직이는 부분에서 눈에 보이지 않는 차이(255 중 최대 17, 고치기 전끼리 비교해도 최대 17)뿐이다. 스크롤 워치 부품은 고치지 않았다.

**Goal:** `/apps/golf-counter`를 확정 시안대로 다시 만든다.

**Architecture:** 하루치핏·Ralli의 공통 부품 위에 정적 area 6개를 올린다. 움직이는 워치 화면 두 장(타수, 파 고르기)만 새로 찍은 422x514 화면의 1px을 한 칸으로 삼아 HTML로 그리고, 나머지는 찍은 화면을 쓴다. 되풀이 움직임은 `useTimeline`의 단계 번호, 3번 구간은 `ScrollWatchAction`의 3장 넘기기로 움직인다.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, framer-motion, Vitest, Playwright

**Spec:** Linear YJ-67 댓글 "시안 확정 (2026-12-23)" > "스펙 (2026-12-22)" > 이슈 본문. 공통은 YJ-65의 같은 댓글. APPS = `apps/web/src/app/(main)/apps`, GOLF = `APPS/golf-counter`

## Global Constraints

- 제목 `GolfCounter – Golf Stroke Counter for Apple Watch` (뒤에 `| YJlogs` 없음)
- 설명 `Count strokes and putts with one tap on Apple Watch. GolfCounter logs every round as a workout and keeps your scorecard and stats on iPhone. Free.`
- 색: 바탕 `#050A06`/`#0D1710`, 글자 `#F1F5F1`/`#9DA79F`, 강조 `#34C759`/`#04120A`, 화면 이름 꺼짐 `#14251A`/`#7FAE8B`, 링 `#30D158`/`#FF9230`
- 문구는 스펙의 것만 쓴다. 달력, 공유 카드, Live Activity, GPS, "average putts", 라운드 "자동 저장"은 쓰지 않는다
- 워치 스코어카드에 퍼트를 넣지 않는다. 첫 화면 숫자 카드는 없다
- iOS 17.0 / watchOS 10.0. `url`은 소개페이지, `downloadUrl`은 App Store
- 하루치핏·Ralli의 모습과 움직임은 그대로다. `ScrollWatchAction`은 고치지 않는다
- 찍은 화면의 글자·숫자는 고치지 않는다(자르기만). 새 파일 이름을 쓴다
- 어떤 방법으로 열든 `/api/track`을 막는다. 시뮬레이터는 켜지 않는다

## Review Focus

- 375x553·375x667, 주소창이 접히고 펴질 때: 고정이 풀리지 않고 글·워치·화면 이름 표시가 잘리지 않는다 (Task 5)
- 320px 폭: 글, 화면 이름 표시, 버튼이 넘치거나 겹치지 않는다 (Task 5)
- 가로로 든 폰, 스크립트가 뜨기 전: 처음부터 고정하지 않는다 (Task 5)
- 움직임 줄이기: 링이 다 찬 화면과 1–9홀로 멈추고 이름 표시도 Holes 1–9가 켜진다 (Task 3, 5)
- 구간을 건너뛰거나 되감기: 워치 화면과 이름 표시가 진행도에 맞는다 (Task 2, 5)

---

### Task 1: Ralli의 화면 조각을 공통으로 옮기기

**Files:** Move `ralli/_components/tap-dot.tsx` → `APPS/_components/tap-dot.tsx`; Create `APPS/_components/pop-value.tsx`(Ralli `Digits`); Modify `ralli/_components/{score-screen,new-match-screen}.tsx`, `ralli/_actions/hero-watch.action.tsx`, `ralli/_areas/rules.area.tsx`, `src/styles/{ralli,app-landing}.css`(`ralli-tap`→`app-tap`, `ralli-screen`→`app-screen`)

**Produces:** `TapDot({ seconds, className, from? })`, `PopValue({ value, className })`

- [x] 옮기기 전 하루치핏·Ralli 화면을 1440·390에서 찍어 둔다("움직임 줄이기"와 스크롤 지점)
- [x] 옮기고 Ralli 단위 테스트 통과 → 작업 전과 픽셀 비교 → 커밋

### Task 2: 숫자와 단계 (순수 함수)

**Files:** Create `GOLF/_utils/golf-motion.ts`(기존 것을 바꿈), `GOLF/_utils/golf-motion.test.ts`

**Produces:**
- `type HoleState = { hole: number; par: 3|4|5; before: { strokes: number; par: number }; swings: number; putts: number; mode: 'swing'|'putt' }`
- `roundScore(state): { strokes: number; total: number; overPar: string }` — 0타면 이번 홀 파를 더하지 않는다. 앱처럼 `+5`, `0`, `-2`
- `ringSegments({ par, swings, putts }): { slots: SegmentKind[]; overflow: SegmentKind[] }` (`'swing'|'putt'|'empty'`, 앱 `RingSegments`와 같음)
- `heroSteps`, `countSteps: CountStep[]` (`{ seconds; screen: 'par'|'counter'; hole; tap?; point?; isParPicked? }`), `heroStillIndex`, `countStillIndex`
- `scorecardTurns = [[.08,.4],[.54,.86]]`, `pageAt(progress, turns): number` (경계 .24, .70)

- [x] 단언: 시안의 숫자 표로 만든 라운드에서 12번 홀 전 47타 +5, 4번 홀 전 13타 +2
- [x] 단언: 첫 화면 총타수·오버파 `47 +5 → 48 +2 → 49 +3 → 50 +4 → 51 +5`, 합 13초, 스윙 2 뒤 퍼트 2
- [x] 단언: 2번 `13 +2 → 14 -2 → 15 -1 → 16 0 → 17 +1 → 18 +2 → 19 +3 → 18 +2`, 합 15.5초, 켜지는 항목 순서 3 → 1 → 2번
- [x] 단언: 링은 파 5에 6타면 바깥 줄 하나(퍼트). 되돌리면 없다
- [x] 단언: `pageAt` 0, .23→0, .25, .69→1, .71, 1→2
- [x] 실패 확인 → 구현 → 통과 → 커밋

### Task 3: 워치 화면 부품

**Files:** Create `GOLF/_components/{counter-screen,stroke-ring,par-screen,round-watch}.tsx`, `GOLF/_actions/{hero-watch,screen-names}.action.tsx`, `GOLF/round-watch.test.tsx`

**Produces:**
- `CounterScreen(HoleState & { pageDots: number; tap? })`, `ParScreen({ hole, isParPicked, tap? })`
- `RoundWatch({ label, steps, step, stillIndex, pageDots, sizes, className, isEager? })`
- `HeroWatchAction({ label, className })`, `ScreenNamesAction({ names, turns, progress })`

- [x] 단언: 서버 렌더와 움직임 줄이기에서 `Hole 12 · 51`, 4타, +5. 시간이 지나도 같다
- [x] 단언: 보이는 동안 총타수와 오버파가 함께 바뀌고, 화면 밖에서는 멈춘다
- [x] 단언: 0타면 되돌리기 버튼이 없다
- [x] 실패 확인 → 구현 → 통과. 찍은 화면과 겹쳐 위치·색을 맞춘다 → 커밋

### Task 4: 페이지와 이미지

**Files:** Rewrite `GOLF/page.tsx`, `GOLF/_areas/{hero,count,watch,health,records}.area.tsx`, `GOLF/_utils/{golf-counter-content,golf-styles}.ts`; Create `GOLF/page.test.tsx`, `GOLF/README.md`, `src/styles/golf-counter.css`, `public/golf-counter/{watch-cover-counter,watch-scorecard-front,watch-scorecard-back,watch-metrics,iphone-history,iphone-round-detail,iphone-stats-top}-en.webp`, `og-1.png`; Modify `globals.css`, `APPS/_utils/apps-data.ts`; Delete 옛 area·테스트·`golf-{json-ld,shot,stat-chip}`, 옛 스크린샷 11장, 아무도 쓰지 않게 된 `reveal.action`, `landing-motion`

- [x] 단언: 제목 6개 순서, 소개 문장·버튼, 스토어 링크 2개, 방침·메일 링크, `lang="en"`, 메타데이터, 앱 정보 데이터의 버전, 뺄 문구와 숫자 카드가 없음
- [x] 구현. 고정 길이는 PC `100svh+1900px`, 모바일 `100svh+1470px` (시안 2700-800, 2250-780)
- [x] iPhone 통계는 Score Distribution 위에서 자른다
- [x] 쓰는 곳이 없는지 `grep`으로 확인한 뒤 옛 파일을 지운다 → 통과 → 커밋

### Task 5: 화면 테스트와 확인

**Files:** Rewrite `e2e/golf-counter.spec.ts`; Modify `e2e/mobile-overflow.spec.ts`(320px 소개페이지)

- [x] 새 구성 E2E (Review Focus 포함)
- [x] test:run, build, lint, 바꾼 파일 prettier, e2e, Lighthouse SEO 100
- [x] 하루치핏·Ralli 픽셀 비교, 1440·390 구간별 캡처, 시안과 비교
- [x] 전체 변경을 다시 읽어 리뷰 → 푸시, develop으로 PR(`YJ-67`), 자동 검사와 충돌 확인
