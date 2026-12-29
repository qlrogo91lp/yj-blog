# yj-blog

Next.js 16 기반 개인 블로그. App Router + Drizzle ORM + Neon PostgreSQL + Tailwind CSS v4 + shadcn/ui + Clerk 인증.

## 기술 스택

- **Framework**: Next.js 16 (App Router), React 19, TypeScript strict
- **Database**: Neon PostgreSQL + Drizzle ORM
- **Styling**: Tailwind CSS v4 + shadcn/ui
- **Auth**: Clerk (관리자 전용)
- **유효성 검사**: Zod (Server Action 입력 검증, 폼 스키마)
- **상태관리**: Zustand (클라이언트 전역 상태), TanStack Query (서버 상태 캐싱, 필요 시)
- **Storage**: Cloudflare R2 (이미지 업로드, `@aws-sdk/client-s3`)
- **알림**: Resend (이메일), Discord Webhook (댓글 알림), Sonner (토스트 UI)
- **Deploy**: Vercel

## 환경 변수

| 변수                                | 설명                                      | 필수 |
| ----------------------------------- | ----------------------------------------- | ---- |
| `DATABASE_URL`                      | Neon PostgreSQL 연결 문자열               | ✅   |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk 공개 키                             | ✅   |
| `CLERK_SECRET_KEY`                  | Clerk 비밀 키                             | ✅   |
| `R2_ACCOUNT_ID`                     | Cloudflare R2 계정 ID                     | ✅   |
| `R2_ACCESS_KEY_ID`                  | Cloudflare R2 액세스 키                   | ✅   |
| `R2_SECRET_ACCESS_KEY`              | Cloudflare R2 시크릿 키                   | ✅   |
| `R2_BUCKET_NAME`                    | R2 버킷 이름                              | ✅   |
| `R2_PUBLIC_URL`                     | R2 퍼블릭 도메인 URL                      | ✅   |
| `NEXT_PUBLIC_SITE_URL`              | 사이트 URL (기본값: `https://yjlogs.com`) | -    |
| `NEXT_PUBLIC_BASE_URL`              | sitemap/robots 기준 URL                   | -    |
| `RESEND_API_KEY`                    | Resend 이메일 전송 API 키                 | -    |
| `DISCORD_WEBHOOK_URL`               | Discord 댓글 알림 Webhook URL             | -    |
| `BLOG_BOT_API_KEY`                  | 봇 초안 API(`/api/bot`) 전용 비밀 키      | -    |

## 봇 초안 API

Writer 봇이 글을 **초안으로** 넣는 API다. 발행과 삭제는 없다. 발행은 관리자 화면에서 직접 한다.

### 인증

모든 요청에 `Authorization: Bearer <BLOG_BOT_API_KEY>` 헤더를 보낸다. 키는 `openssl rand -base64 32`로 만들어 환경 변수에 넣는다. 키가 없거나 32자보다 짧은 환경에서는 모든 요청을 거절한다.

### 경로

| 요청                                       | 하는 일                                                           | 성공 응답                           |
| ------------------------------------------ | ----------------------------------------------------------------- | ----------------------------------- |
| `GET /api/bot/posts`                       | 글 목록. `status`(`draft`·`published`), `page`, `limit`(최대 100) | `200 { items, total, page, limit }` |
| `POST /api/bot/posts`                      | 초안 만들기                                                       | `201 { post }`                      |
| `GET /api/bot/posts/:id`                   | 초안 또는 발행된 글의 현재 내용과 `version`                       | `200 { post }`                      |
| `PATCH /api/bot/posts/:id`                 | 초안 고치기. 보낸 항목만 바꾼다                                   | `200 { post }`                      |
| `GET /api/bot/posts/:id/translations/en`   | 영어판의 현재 내용과 `version`                                    | `200 { translation }`               |
| `POST /api/bot/posts/:id/translations/en`  | 영어 초안 만들기                                                  | `201 { translation }`               |
| `PATCH /api/bot/posts/:id/translations/en` | 영어 초안 고치기. 보낸 항목만 바꾼다                              | `200 { translation }`               |
| `POST /api/bot/posts/:id/images`           | 초안에 사진 올리기. `multipart/form-data`의 `file`, `type`        | `201 { image: { url, type } }`      |
| `GET /api/bot/categories`                  | 카테고리 목록                                                     | `200 { categories }`                |
| `GET /api/bot/tags`                        | 태그 목록                                                         | `200 { tags }`                      |
| `GET /api/bot/series`                      | 시리즈 목록                                                       | `200 { series }`                    |

만들기와 고치기의 응답 `post`는 `{ id, slug, status, version, editUrl }`이다. `editUrl`은 관리자 편집 화면 주소다.

글 읽기와 글 목록의 응답에는 영어판의 상태가 `translations`로 들어 있다. 영어판이 없으면 `{ "en": null }`, 있으면 `{ "en": { "status": "draft" } }`(`draft` 또는 `published`)다.

### 초안 항목

| 항목            | 만들기 | 설명                                                                          |
| --------------- | ------ | ----------------------------------------------------------------------------- |
| `title`         | 필수   | 200자까지                                                                     |
| `slug`          | 필수   | 영소문자, 숫자, 한글, 하이픈. 200자까지                                       |
| `content`       | 필수   | 본문. 안전하지 않은 내용을 지운 HTML로 바꿔 저장한다                          |
| `contentFormat` | 필수   | 보내는 본문의 형식. `markdown` 또는 `html`. 고칠 때도 `content`와 함께 보낸다 |
| `excerpt`       | -      | 요약. 500자까지                                                               |
| `metaTitle`     | -      | SEO 제목. 100자까지                                                           |
| `categoryId`    | -      | 카테고리 번호 또는 `null`                                                     |
| `seriesId`      | -      | 시리즈 번호 또는 `null`                                                       |
| `tags`          | -      | 태그 이름 목록. 대소문자를 무시하고 찾고, 없으면 만든다. 보내면 통째로 바뀐다 |
| `thumbnailUrl`  | -      | 사진 올리기가 돌려준 주소 또는 `null`                                         |
| `version`       | -      | 고칠 때 필수. 마지막으로 읽거나 저장할 때 받은 값을 그대로 보낸다             |

`status`는 보내도 무시하고 항상 초안으로 저장한다.

```bash
curl -X POST https://yjlogs.com/api/bot/posts \
  -H "Authorization: Bearer $BLOG_BOT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"title":"제목","slug":"my-post","content":"## 소제목","contentFormat":"markdown","tags":["React"]}'

curl -X POST https://yjlogs.com/api/bot/posts/42/images \
  -H "Authorization: Bearer $BLOG_BOT_API_KEY" \
  -F "file=@photo.jpg" -F "type=content"
```

### 영어판

글 하나에 영어판을 붙인다. 위의 `/api/bot/posts` 주소는 한국어판 전용이고, 영어판은 `/api/bot/posts/:id/translations/en`을 쓴다. `:id`는 한국어판과 같은 글 번호다.

| 항목            | 만들기 | 설명                                                                      |
| --------------- | ------ | ------------------------------------------------------------------------- |
| `title`         | 필수   | 영어 제목. 200자까지                                                      |
| `content`       | 필수   | 영어 본문. 한국어판과 같은 규칙으로 안전하지 않은 내용을 지운다           |
| `contentFormat` | 필수   | `markdown` 또는 `html`. 고칠 때도 `content`와 함께 보낸다                 |
| `excerpt`       | -      | 영어 요약. 500자까지. 검색 결과의 설명으로 쓴다                           |
| `metaTitle`     | -      | 영어 SEO 제목. 100자까지. 없으면 영어 제목을 쓴다                         |
| `tags`          | -      | 영어판에만 붙는 태그 이름 목록. 한국어판의 태그는 바뀌지 않는다           |
| `version`       | -      | 고칠 때 필수. 한국어판이 아니라 **영어판을** 읽거나 저장할 때 받은 값이다 |

- slug, 썸네일, 카테고리, 시리즈는 한국어판과 함께 쓴다. `status`처럼 보내도 무시한다.
- 한국어판이 발행된 글에도 영어 초안을 만들고 고칠 수 있다. 영어판이 발행된 뒤에는 읽기만 된다.
- 만들기와 고치기의 응답 `translation`은 `{ postId, locale, status, version }`이다.
- 사진은 한국어판에 올린 것을 쓴다. 한국어판을 읽어 본문에 있는 주소를 그대로 넣는다. 한국어판이 발행된 글에는 새 사진을 올릴 수 없다.

```bash
# 한국어판을 읽어 사진 주소를 확인하고, 영어 초안을 만든다
curl https://yjlogs.com/api/bot/posts/42 \
  -H "Authorization: Bearer $BLOG_BOT_API_KEY"

curl -X POST https://yjlogs.com/api/bot/posts/42/translations/en \
  -H "Authorization: Bearer $BLOG_BOT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"title":"Title","content":"## Heading","contentFormat":"markdown","excerpt":"Summary","tags":["Seiko"]}'

# 고칠 때는 영어판의 version을 보낸다
curl -X PATCH https://yjlogs.com/api/bot/posts/42/translations/en \
  -H "Authorization: Bearer $BLOG_BOT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"version":"2026-12-29T01:23:45.678000","title":"New title"}'
```

### 사진

- JPEG, PNG, WebP, GIF, AVIF만 받는다. 형식은 파일 내용으로 확인한다. SVG는 받지 않는다.
- 사진은 4MB, 요청 전체는 4.5MB까지다. Vercel이 4.5MB를 넘는 요청을 먼저 막으면 JSON 대신 `413 FUNCTION_PAYLOAD_TOO_LARGE`가 온다. 상태 코드 413으로 판단한다.
- 초안을 만들고 → 사진을 올리고 → 받은 `url`을 본문이나 `thumbnailUrl`에 넣어 고친다. 사진을 올려도 `version`은 바뀌지 않는다.
- 관리자 화면에서 저장하면 올린 지 24시간이 지났고 어떤 글의 어떤 언어판에서도 쓰지 않는 사진은 지워진다. 올린 사진은 바로 본문에 넣는다.

### 본문에 남는 것

허용 목록(`src/lib/sanitize-html.ts`)에 있는 태그와 속성만 남긴다. 스크립트, 이벤트 속성, `javascript:` 링크, 유튜브가 아닌 iframe은 지운다. 편집기의 이미지 크기·정렬·캡션, 갤러리(`div[data-gallery]`), 유튜브(`::youtube[영상ID]`), 표, 글자색은 그대로 남는다. 편집기에 새 블록을 추가하면 이 목록에도 추가한다.

- 본문은 150,000자까지, Markdown 표는 모두 합쳐 5,000칸까지 받는다. 짧은 행도 머리글 칸 수만큼 센다.
- 8만 자쯤 넘는 Markdown은 HTML로 바뀌며 길어져, 읽은 본문을 그대로 다시 저장하면 상한(150,000자)에 걸릴 수 있다.
- **편집기가 모르는 형식은 쓰지 않는다:** h4~h6, 체크 목록(`- [ ]`), 접기(`details`), 위·아래 첨자(`sup`, `sub`. 각주 포함), `kbd`. 저장은 되지만 관리자 편집기에서 열어 저장하면 일반 글자로 바뀌거나 사라진다.

### 오류

`{ "error": { "code", "message" } }` 형태다.

| 상태 | `code`                                                      | 뜻                                     |
| ---- | ----------------------------------------------------------- | -------------------------------------- |
| 400  | `invalid_request`, `category_not_found`, `series_not_found` | 입력이 잘못됐거나 없는 카테고리·시리즈 |
| 401  | `missing_api_key`, `invalid_api_key`                        | 키가 없거나 틀림                       |
| 404  | `post_not_found`                                            | 없는 글                                |
| 404  | `translation_not_found`                                     | 글은 있지만 영어판이 없음              |
| 409  | `post_published`                                            | 발행된 글이라 바꿀 수 없음             |
| 409  | `translation_published`                                     | 발행된 영어판이라 바꿀 수 없음         |
| 409  | `translation_exists`                                        | 이미 영어판이 있음. 읽고 고친다        |
| 409  | `version_conflict`                                          | 읽은 뒤 글이 바뀜. 다시 읽고 고친다    |
| 409  | `slug_conflict`                                             | 이미 쓰는 slug                         |
| 413  | `payload_too_large`                                         | 사진이나 요청이 너무 큼                |
| 415  | `unsupported_image_type`                                    | 받지 않는 사진 형식                    |
| 500  | `internal_error`                                            | 처리 중 오류                           |
| 503  | `api_key_not_configured`                                    | 이 환경에 키가 없거나 32자보다 짧음    |

## 브랜치 전략

| 브랜치      | 역할                                                  |
| ----------- | ----------------------------------------------------- |
| `main`      | 프로덕션 배포 브랜치                                  |
| `develop`   | 통합 개발 브랜치. 기능 브랜치의 merge 대상            |
| `feature/*` | 기능 단위 개발 브랜치. 작업 완료 후 `develop`에 merge |

```
feature/xxx → develop → main
```

## 명령어

의존성 설치와 pnpm 세팅은 저장소 루트 `README.md`의 "처음 세팅"을 따른다. 아래는 이 폴더(`apps/web`) 안에서 실행하는 기준이다.

```bash
pnpm dev         # 개발 서버 (http://localhost:3000)
pnpm build       # 프로덕션 빌드
pnpm lint        # ESLint

# 테스트
pnpm test        # Vitest 단위/통합 테스트 (watch 모드)
pnpm test:run    # Vitest 1회 실행 (CI용)
pnpm test:e2e    # Playwright E2E 테스트

# DB
pnpm exec drizzle-kit push    # schema.ts 변경 후 DB에 바로 반영
pnpm exec drizzle-kit studio  # DB 데이터 GUI로 확인
```

## DB 스키마

| 테이블              | 설명                                                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `posts`             | 블로그 글. slug 기반 URL, draft/published 상태, 조회수, 썸네일, SEO 메타(metaTitle, metaDescription), markdown/html 콘텐츠                       |
| `post_translations` | 글의 영어판. 제목, 본문, 요약, 태그, 발행 상태, 조회수를 한국어판(`posts`)과 따로 갖는다. slug, 썸네일, 카테고리, 시리즈, 사진, 댓글은 함께 쓴다 |
| `categories`        | 글 분류 (1:N). slug 기반 URL, 설명 필드, 영어 글에 보이는 이름(`name_en`)                                                                        |
| `comments`          | 비밀번호(bcrypt) 기반 댓글. parentId로 대댓글 지원, 소프트 삭제(isDeleted)                                                                       |

**관계**: categories 1:N posts, posts 1:N post_translations(언어마다 하나), posts 1:N comments, comments 셀프 참조(parentId → 대댓글)

## 프로젝트 구조

```
src/
├── app/
│   ├── layout.tsx                          # 루트 레이아웃 (ClerkProvider, Toaster)
│   │
│   ├── (main)/                             # 공개 페이지 그룹
│   │   ├── layout.tsx                      # Header, Footer
│   │   ├── page.tsx                        # 홈 (최신 글 목록)
│   │   ├── posts/
│   │   │   ├── page.tsx                    # 글 목록
│   │   │   └── [slug]/page.tsx             # 글 상세 + 댓글
│   │   ├── en/posts/[slug]/page.tsx        # 영어 글 상세 (화면 조각은 posts/[slug]의 것을 쓴다)
│   │   └── categories/[slug]/page.tsx      # 카테고리별 글 목록
│   │
│   └── admin/                              # 관리자 페이지
│       ├── layout.tsx                      # 관리자 확인, AdminSidebar
│       ├── page.tsx                        # 대시보드
│       ├── posts/
│       │   ├── page.tsx                    # 글 관리 목록
│       │   └── new/page.tsx                # 글 작성 (layout.tsx 포함)
│       ├── categories/page.tsx             # 카테고리 관리
│       ├── comments/page.tsx               # 댓글 관리
│       ├── statistics/
│       │   ├── page.tsx                    # 통계
│       │   └── referrers/page.tsx          # 유입 경로
│       └── settings/page.tsx               # 설정
│
├── styles/
│   ├── prose.css                           # 글 상세 .prose 스타일
│   └── highlight.css                       # .hljs-* 토큰 색상 (github-dark 기반)
│
├── components/
│   ├── ui/                                 # shadcn/ui 자동 생성
│   ├── layout/                             # Header, Footer
│   └── post/                               # PostCard, PostList, PostListItem
│
├── hooks/                                  # 공통 커스텀 훅
│
├── db/
│   ├── index.ts                            # Drizzle + Neon 인스턴스
│   ├── schema.ts                           # 테이블 & 관계 정의
│   └── queries/                            # Server Component용 쿼리 함수
│
├── lib/
│   ├── utils.ts                            # cn() 유틸
│   ├── markdown.ts                         # remark/rehype 파이프라인
│   └── slugify.ts                          # 슬러그 변환
│
└── types/                                  # Zod 스키마 & 타입 정의

e2e/                                        # Playwright E2E 테스트
```

> 각 라우트 폴더에는 `_actions`, `_components`, `_hooks`, `_store.ts` 등 private 폴더/파일이 포함될 수 있다.

## 데이터 흐름

- **Server Component** → `db/queries/*.ts` 직접 호출 (DB 읽기)
- **Client Component** → `actions/*.ts` Server Actions 호출 (데이터 변경)
- **입력 검증** → Zod 스키마로 Server Action 진입 시 검증 (`types/` 폼 스키마 재사용)
- **전역 클라이언트 상태** → Zustand (UI 상태, 모달, 에디터 임시 데이터 등)
- **서버 상태 캐싱** → TanStack Query (필요 시 — 실시간 데이터, 낙관적 업데이트 등)
- **관리자 화면·Actions·API** → 저마다 데이터를 읽거나 일을 하기 전에 `lib/admin-auth.ts`로 관리자인지 확인 (화면 `requireAdmin()`, 그 외 `isAdmin()`). 빠뜨리면 `app/admin/admin-auth.test.ts`가 실패한다
- **댓글 Actions** → bcrypt로 비밀번호 검증 후 처리
- **캐시 무효화** → `revalidatePath()` / `revalidateTag()`

## 테스트 전략

### Vitest — 단위/통합 테스트

- 테스트 파일은 대상 파일 옆에 `*.test.ts(x)` 로 위치 (예: `PostCard.tsx` → `PostCard.test.tsx`)
- `types/` Zod 스키마 유효성 검증
- `components/` 컴포넌트 렌더링 및 인터랙션

### Playwright — E2E 테스트

- 실제 브라우저(Chromium)에서 사용자 시나리오 실행

```
e2e/                     # E2E 테스트
└── home.spec.ts
```
