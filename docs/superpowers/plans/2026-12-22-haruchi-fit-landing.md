# 하루치핏 소개페이지 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

> **완료 (2026-12-22):** 영어 화면까지 모두 넣어 구현했다. 단위 테스트·빌드·린트 통과, 바꾼 파일은 포맷 통과(기존 문서 6개는 전부터 걸림), Lighthouse SEO 100. E2E는 전부터 실패하던 Ralli 모바일 가로 넘침 1건만 남았다.

**Goal:** `/apps/haruchi-fit`를 확정 시안 A대로 새로 만들고 앱 목록·사이트맵·메뉴에 반영한다.

**Architecture:** 정적 서버 컴포넌트 area 6개. 첫 화면의 칸은 CSS keyframes만으로 움직이고, 워치 구간만 framer-motion + `useSectionProgress`로 스크롤에 묶는다. 세 앱이 같이 쓸 부품은 `APPS/_components`·`_actions`·`_utils`에 두되 Ralli·GolfCounter에는 적용하지 않는다.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, framer-motion, Vitest, Playwright

**Spec:** Linear YJ-65 댓글 "시안 확정 (2026-12-22)" > "스펙 (2026-12-22)". APPS = `apps/web/src/app/(main)/apps`

## Global Constraints

- 주소 `/apps/haruchi-fit`, 문의 메일, `/apps/haruchi-fit/privacy` 링크 유지
- 제목 `Haruchi Fit – Workout Grid for Apple Watch & iPhone` (뒤에 `| YJlogs` 없음)
- 설명 `One square for every workout day. Start on Apple Watch, switch between lift and cardio with one tap, and watch your activity grid fill in. No sets to log.`
- 색: 바탕 `#1C1C18`/`#26261F`, 글자 `#F5F3EC`/`#AEACA0`, 빈 칸 `#2B2C20`, 칸 `#634209 #9D5C00 #D67400 #FF8E00`, 강조 `#FF9500`/`#1C1200`, 유산소 `#8CB4E8`
- 바탕은 어둡게 고정. 구분선 없음. 문구는 스펙에 있는 것만
- iOS 17.0 / watchOS 10.0 (yj-apps `project.pbxproj`에서 확인)
- 화면 이미지는 content 파일에서만 바꾼다. 임시 이미지는 이름을 `temp-`로 시작한다

## Review Focus

- 높이가 낮은 화면(가로로 든 폰, 낮은 노트북 창): 고정된 워치 구간에서 글이나 막대가 잘리지 않는다
- 움직임 줄이기: 고정하지 않고 Lift/Cardio 화면과 다 찬 막대·칸을 보여 준다. 옛 인라인 스타일이 남지 않는다
- 320~400px 폭: 가로 스크롤이 생기지 않는다 (body `min-w-100` 때문)
- 밝은 설정 방문자: 이 페이지에서만 저작권 줄이 어둡고 다른 페이지는 그대로다
- 768~1279px 중간 폭: 열이 겹치거나 넘치지 않는다

---

### Task 1: 메뉴 글자

**Files:** `components/nav/nav-links.tsx`, `header-auth.tsx`, 각 test
- [x] 테스트에서 이름을 `Blog`·`Series`·`Sign in`으로 바꾸고 실패 확인
- [x] 글자 세 개만 바꾸고 통과 확인, 커밋

### Task 2: 공통 SEO 함수와 JSON-LD

**Files:** Create `APPS/_utils/app-metadata.ts`, `APPS/_utils/app-image.ts`, `APPS/_components/app-json-ld.tsx` + test
**Produces:**
- `type AppImage = { src: string; alt: string; width: number; height: number }`
- `appPath(slug: string): string` → `/apps/<slug>`, `appUrl(slug: string): string` → 절대 주소
- `buildAppMetadata({ slug, title, description, ogImage: AppImage }): Metadata` — canonical, RSS `alternates.types`, `og:site_name`, twitter 포함
- `<AppJsonLd slug name description subCategory category operatingSystem downloadUrl iconSrc />` — `url`은 소개페이지, `downloadUrl`은 스토어, 무료, 평점 없음, `<`는 `\u003c`로 바꾼다
- [x] 위 항목마다 단언을 쓰고 실패 → 구현 → 통과 → 커밋

### Task 3: 공통 화면 부품

**Files:** Create `APPS/_components/{phone-frame,watch-frame,app-download-button,app-final-cta}.tsx`, `APPS/_actions/scroll-watch.action.tsx` + test, `public/apps/{watch-frame.webp,watch-crown.png}`
**Produces:**
- `PhoneFrame({ image, className, sizes })` — 폭은 className이 정한다
- `WatchFrame({ children, className })`, `WatchScreen({ image, sizes })` — 기기 틀 없이 찍은 화면을 검은 화면 영역에 맞춰 넣는다
- `AppDownloadButton({ appStoreUrl, note?, className, buttonClassName })`
- `AppFinalCta({ heading, body, appStoreUrl, privacyHref, supportEmail, className, buttonClassName })`
- `ScrollWatchAction({ label, screens: { from, to, toggled }, tap: {x,y}, progress: MotionValue<number>, className })` — 구간값은 시안 확정 댓글의 표와 같다

### Task 4: 하루치핏 부품과 페이지

**Files:** `APPS/haruchi-fit/_utils/haruchi-fit-content.ts`, `_components/workout-grid.tsx`, `_actions/time-bar.action.tsx`, `_areas/{hero,grid,watch,health,records,final-cta}.area.tsx`, `page.tsx`, `src/styles/haruchi-fit.css`, `globals.css` 색 토큰, `layout.tsx`의 `has-[#haruchi-fit]:min-w-0`, `public/haruchi-fit/*`
**Produces:** `WorkoutGrid({ levels, todayIndex, months, label })` — `levels: number[]` 0~4, 오늘 뒤의 칸은 그리지 않는다
- [x] 테스트: 제목 6개, 문장과 버튼, 스토어 링크 2개, 방침·메일 링크, `lang="en"`, 칸 58개 + 오늘 1개, 메타데이터, 움직임 줄이기 hydration
- [x] 구현 → 통과 → 커밋

### Task 5: 앱 목록 카드

**Files:** `APPS/_utils/apps-data.ts`, `APPS/_components/app-list-item.tsx`(+test), `APPS/_components/{app-cover,character-counter-preview}.tsx`, `sitemap.test.ts`
- [x] `App`에 `cover` 추가, 하루치핏을 목록 맨 앞에 넣는다. 설명 `운동한 날마다 한 칸, 근력·유산소 기록 앱`
- [x] 글자 수 세기 카드는 실제 화면의 이름표(공백 포함/공백 제외)를 쓰고, 숫자는 보이는 글을 실제로 센 값으로 한다
- [x] 사이트맵에 `/apps/haruchi-fit`이 나오는지 테스트, 커밋

### Task 6: 화면 테스트와 확인

**Files:** `apps/web/e2e/haruchi-fit.spec.ts`
- [x] 제목, CTA, 방침 이동, 목록 진입, 워치 구간 진행, 가로 넘침(390·320), 움직임 줄이기, 낮은 화면, 저작권 줄 색
- [x] test:run, build, lint, format:check, e2e, Lighthouse SEO 100
- [x] 1440x900, 1280x800, 390x844에서 시안과 나란히 비교. Ralli·GolfCounter 전후 비교
- [x] 푸시, develop으로 draft PR (`YJ-65` 포함, 임시 이미지 목록)
