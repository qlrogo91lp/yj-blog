# Writer 봇 초안 저장 API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. 서브에이전트를 띄우지 않고 순서대로 직접 실행한다.

> **완료 (2026-12-28):** 단위 테스트 697개, 린트(오류 0), 빌드 통과. 빌드와 HTTP 확인은 운영 DB 대신 메모리 Postgres와 가짜 키로 했다. 시리즈 번호를 알 수 있도록 `GET /api/bot/series`를 더했다. 결과는 PR #131과 #133으로 머지되고 운영에 배포됐다.

**Goal:** Writer 봇이 전용 키로 초안을 만들고, 읽고, 고치고, 사진을 올리는 `/api/bot/*`를 만들고, 초안과 새 태그가 공개 화면에 나오지 않게 한다.

**Architecture:** Route Handler는 인증·검증·응답만 맡고, 원자적인 쓰기는 `src/db/queries/bot-posts.ts`의 SQL 한 문장(CTE)이 맡는다. 본문은 Markdown이든 HTML이든 허용 목록으로 거른 HTML로 바꿔 저장한다(관리자 저장과 같은 `contentFormat: 'html'`). R2 업로드는 관리자 서버 액션과 같은 함수를 쓴다.

**Tech Stack:** Next.js 16 Route Handler, Drizzle(neon-http), Zod 4, rehype-sanitize(신규), Vitest, PGlite(신규, 테스트용 메모리 Postgres)

**Spec:** Linear YJ-71 본문 + 코디네이터 답변(공개 태그 화면은 발행 글 기준, A안)

## Global Constraints

- `apps/web`만 바꾼다. DB 구조 변경, `drizzle-kit push`, 실제 DB·R2 쓰기는 하지 않는다
- 상태는 무엇을 보내도 `draft`. 발행·삭제 API는 없다
- 환경 변수 `BLOG_BOT_API_KEY`. 없으면 모두 거절, 비교는 `timingSafeEqual`
- 사진: JPEG, PNG, WebP, GIF, AVIF. SVG 거절. 파일 4MB까지(Vercel 요청 제한 4.5MB)
- 관리자 저장·발행·업로드의 결과는 그대로. 태그 노출 수정은 따로 커밋한다

## 결정

- **버전:** `updated_at`을 마이크로초까지 문자열로 만든 `version`을 읽기 응답에 주고, PATCH에서 그대로 받는다. JS Date로 바꾸지 않으므로 정밀도가 어긋나지 않는다. 새 `updated_at`은 이전 값보다 항상 크다
- **사진 정리:** 봇 저장은 안 쓰는 사진을 지우지 않는다. 올린 사진을 본문에 넣기 전에 다른 항목을 고쳐도 사진이 남아야 한다. 정리는 기존 관리자 저장이 한다
- **태그:** 이름(대소문자 무시)으로 찾는다. slug로 찾으면 `C++`와 `C`가 같은 태그가 된다
- **캐시:** `revalidateTag(tag, { expire: 0 })`. `'max'`는 다음 방문자에게 옛 화면을 한 번 더 준다

## Review Focus

- 읽은 직후 윤재가 저장하거나 발행한 초안을 PATCH → 409, 글과 태그 모두 그대로 (Task 4)
- 같은 버전으로 동시에 PATCH 두 번 → 하나만 성공 (Task 4)
- 편집기가 저장한 HTML을 읽어 그대로 PATCH → 색, 정렬, 표 너비, 갤러리, 유튜브가 남는다 (Task 2)
- `image/png`라고 보낸 SVG → 415 (Task 3, 5)
- 한글 태그 여러 개, 기존 태그와 대소문자만 다른 이름 → 충돌 없이 저장 (Task 4)

---

### Task 1: 공개 태그 화면은 발행 글 기준

**Files:** Modify `src/db/queries/tags.ts`, `src/app/(main)/tags/page.tsx`, `src/app/(main)/tags/[slug]/page.tsx`, `src/app/(main)/posts/page.tsx`, `save-post.ts`, `edit-post-status.ts`, `remove-post.ts`; Create `src/lib/revalidate-posts.ts`, `src/test/test-db.ts`, `src/db/queries/tags.test.ts`

**Interfaces:** Produces `selectPublishedTags(): Promise<TagWithCount[]>`, `revalidatePostCaches(): void`, `createTestDb()`

- [x] 실패하는 테스트: 초안만 붙은 태그, 글 없는 태그, 발행 글이 있는 태그 각각에 대해 `selectPublishedTags`·`getTagBySlug`·`getPostsByTag`·`getAllTags`(관리자, 그대로)
- [x] 구현: 발행 글 조인, `posts` 캐시 태그 추가, 공개 화면 연결
- [x] 발행·되돌리기·삭제·저장이 `{ expire: 0 }`으로 무효화하는지 테스트하고 구현
- [x] 공개 API, 사이트맵, 시리즈, 카테고리에 초안이 새지 않는지 PGlite로 확인
- [x] 커밋 (따로)

### Task 2: 본문 안전 처리

**Files:** Create `src/lib/sanitize-html.ts`, `src/lib/sanitize-html.test.ts`

**Interfaces:** Produces `toSafePostHtml(content: string, format: 'markdown' | 'html'): Promise<string>`

- [x] 실패하는 테스트: script, on*, `javascript:`(대소문자·제어문자·엔티티), Markdown 속 HTML, svg, 유튜브가 아닌 iframe, style의 url(); 남아야 할 것(`data-size`·`data-align`·`data-caption`·`div[data-gallery]`·유튜브·표·코드); 편집기 왕복 결과 동일
- [x] 구현하고 커밋

### Task 3: 업로드 공유 함수

**Files:** Create `src/lib/post-image-upload.ts`, `src/lib/detect-image-type.ts`(+test); Modify `upload-image.ts`

**Interfaces:** Produces `putPostImage({ postId, type, body, contentType }): Promise<{ key: string; index: number; url: string }>`, `detectImageType(bytes: Uint8Array): BotImageType | null`

- [x] 파일 앞부분으로 형식을 판별하는 테스트와 구현(SVG·HTML은 null)
- [x] `uploadImage`가 `putPostImage`를 쓰게 옮긴다. 기존 테스트는 고치지 않고 통과
- [x] 커밋

### Task 4: 원자적인 초안 쿼리

**Files:** Create `src/db/queries/bot-posts.ts`(+test); Modify `src/db/queries/tags.ts`

**Interfaces:** Produces `selectBotPosts`, `selectBotPostById`, `insertDraft(values, tagIds)`, `updateDraft(id, version, values, tagIds?)`, `insertDraftImage(row): Promise<boolean>`, `upsertTagsByName(names): Promise<TagSummary[]>`

- [x] PGlite 테스트: 생성, 마이크로초 버전 일치, 버전 불일치, 발행 글, 태그 교체·유지, slug 중복, 동시 수정
- [x] 구현하고 커밋

### Task 5: Route Handler

**Files:** Create `src/types/bot-post.ts`, `src/app/api/bot/_utils/*`, `src/app/api/bot/{posts,posts/[id],posts/[id]/images,categories,series,tags}/route.ts`(+test)

- [x] 테스트: 키 없음·틀린 키·키 미설정, status 무시, 각 오류 코드, SVG·용량 초과, 발행 글 업로드 거절, 업로드 중 발행되면 R2 파일 정리
- [x] 구현하고 커밋

### Task 6: 문서와 검증

- [x] `.env.example`, `README.md`
- [x] `pnpm test:run`, `pnpm lint`, `pnpm build`, 바꾼 파일 Prettier
- [x] 푸시, `develop` 대상 PR
