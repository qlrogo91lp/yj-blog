# 한잔 처리방침·소개 페이지 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. 서브에이전트를 띄우지 않고 순서대로 직접 실행한다.

> **완료 (2026-12-30):** 단위 테스트, 린트, 타입 검사, 빌드(가짜 DB 응답), 390·375px 넘침 검사 통과. 1440px·390px에서 두 주소를 눈으로 확인했다. 운영 배포는 하지 않았다.

**Goal:** `/apps/hanjan`(지원 주소 겸용 소개)과 `/apps/hanjan/privacy`(처리방침)를 연다.

**Architecture:** 기존 소개페이지의 공통 부품(`PhoneFrame`, `WatchFrame`, `PointList`, `PhoneGallery`, `landing-styles`, `buildAppMetadata`)으로 정적 area를 조립한다. 처리방침은 하루치핏·Ralli와 같은 `ArticleContainer` + `prose` 틀이다. 앱 목록 데이터에는 넣지 않는다.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, Vitest, Playwright

**Spec:** Linear YJ-94 본문, 스토어 이름은 2026-12-30 Manager 메시지. APPS = `apps/web/src/app/(main)/apps`

## Global Constraints

- 스토어 이름 ko `한잔 - 음주 기록과 주량 관리`, en `Hanjan - Drink Tracker`. 상수 한 곳에 두고 페이지 제목에만 쓴다. 본문은 `한잔`(Hanjan)
- 부제 `내가 정한 한도까지만, 천천히`
- 처리방침은 기존처럼 영어, 소개는 한국어(앱 화면이 한국어뿐이다)
- 처리방침 문장은 앱 코드로 확인된 것만. yj-apps는 읽기만 한다
- 다운로드 버튼, 술잔 그림(앱 아이콘 포함), 한도를 넘긴 화면, 술을 부추기는 말은 넣지 않는다
- 아이폰 화면 804px 폭 webp, 워치 422x514 webp
- 앱 목록·사이트맵에는 넣지 않는다. 출시할 때 다운로드 링크와 함께 넣는다

## Review Focus

- 390px에서 긴 메일 주소와 한국어 제목이 넘치지 않는다 (Task 3)
- 사이트가 밝은 테마여도 소개 페이지의 저작권 줄이 읽힌다 (Task 2, 3)
- 스토어 이름이 다시 바뀌면 상수만 고쳐 두 페이지 제목이 함께 바뀐다 (Task 1, 2)
- 앱 목록 주소와 사이트맵에 출시 전 앱이 나오지 않는다 (Task 2)

---

### Task 1: 처리방침

**Files:** Create `APPS/hanjan/_utils/hanjan-content.ts`, `APPS/hanjan/privacy/page.tsx`, `APPS/hanjan/privacy/page.test.tsx`

**Produces:** `hanjanMeta { slug, name, nameEn, storeName, storeNameEn, description, supportEmail, privacyHref }`

- [x] 단언: 구간 제목 순서, 문의 메일 링크, 뒤로 가기 링크 `/apps/hanjan`, 제목이 `storeNameEn`에서 나온다
- [x] 실패 확인 → 구현 → 통과 → 커밋

### Task 2: 소개 페이지

**Files:** Create `APPS/hanjan/page.tsx`(+test), `_areas/{hero,watch,records,contact}.area.tsx`, `_utils/hanjan-styles.ts`, `src/styles/hanjan.css`, `public/hanjan/*.webp`; Modify `APPS/_utils/app-metadata.ts`(+test), `src/app/globals.css`, `src/app/sitemap.test.ts`

**Interfaces:** `buildAppMetadata({ ..., locale?: 'en_US' | 'ko_KR' })`, 기본값 `en_US`

- [x] 단언: 구간 제목 순서, 첫 화면과 문의 구간의 메일 링크, 처리방침 링크, `apps.apple.com` 링크 없음, `lang="ko"`, 제목과 대표 주소, `og:locale` `ko_KR`
- [x] 단언: 사이트맵에 `/apps/hanjan`이 없다
- [x] 실패 확인 → 이미지 변환 → 구현 → 통과 → 커밋

### Task 3: 화면 확인과 PR

**Files:** Modify `e2e/mobile-overflow.spec.ts`

- [x] 가로 넘침 검사에 두 주소를 더한다
- [x] 가짜 환경 변수로 띄워 1440px·390px에서 두 주소를 본다
- [x] 단위 테스트, 린트, 타입 검사, 빌드
- [x] 처리방침 문장마다 근거 파일을 표로 적어 develop으로 PR을 연다
