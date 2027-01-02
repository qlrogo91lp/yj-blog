# 블로그 DB 구조

블로그(`apps/web`)의 DB는 Neon PostgreSQL이고, 구조는 [`apps/web/src/db/schema.ts`](../apps/web/src/db/schema.ts)에서 정합니다. `schema.ts`를 바꾸면 이 문서도 함께 고칩니다.

## 테이블 목록

| 테이블                                            | 담는 것                               |
| ------------------------------------------------- | ------------------------------------- |
| [`posts`](#posts)                                 | 블로그 글 (한국어판)                  |
| [`post_translations`](#post_translations)         | 글의 영어판                           |
| [`categories`](#categories)                       | 글 분류                               |
| [`series`](#series)                               | 연재 시리즈                           |
| [`tags`](#tags)                                   | 태그                                  |
| [`post_tags`](#post_tags)                         | 한국어판에 붙은 태그                  |
| [`post_translation_tags`](#post_translation_tags) | 영어판에 붙은 태그                    |
| [`post_images`](#post_images)                     | 글에 올린 사진의 기록 (파일은 R2)     |
| [`comments`](#comments)                           | 댓글과 답글                           |
| [`daily_stats`](#daily_stats)                     | 하루 단위 조회수와 방문자 수          |
| [`referrers`](#referrers)                         | 방문 한 번마다 남기는 유입 경로       |
| [`blog_settings`](#blog_settings)                 | 블로그 설정 (한 줄만 있음, `id` = 1)  |

## 관계

```mermaid
erDiagram
    categories |o--o{ posts : "category_id (set null)"
    series |o--o{ posts : "series_id (set null)"
    posts ||--o{ post_translations : "post_id (cascade)"
    posts ||--o{ post_tags : "post_id (cascade)"
    tags ||--o{ post_tags : "tag_id (cascade)"
    post_translations ||--o{ post_translation_tags : "translation_id (cascade)"
    tags ||--o{ post_translation_tags : "tag_id (cascade)"
    posts ||--o{ post_images : "post_id (cascade)"
    posts ||--o{ comments : "post_id (cascade)"
    posts |o--o{ referrers : "post_id (cascade)"
    comments |o..o{ comments : "parent_id (외래 키 없음)"
    daily_stats
    blog_settings
```

괄호 안은 왼쪽 행을 지울 때의 동작입니다. `cascade`는 함께 지우고, `set null`은 그 칸만 비웁니다.

## 테이블

표를 읽는 법입니다.

- **비움**: `O`는 비워 둘 수 있고(`NULL`), `X`는 반드시 값이 있습니다.
- **기본값**: `자동`은 DB가 번호를 매깁니다. `-`는 기본값이 없습니다.
- **종류**: `timestamp`는 시간대 정보가 없는 시각입니다. UTC로 저장하므로 한국 시각보다 9시간 이릅니다.

### posts

| 칸               | 종류          | 비움 | 기본값       | 뜻                                        |
| ---------------- | ------------- | ---- | ------------ | ----------------------------------------- |
| `id`             | `integer`     | X    | 자동         | 글 번호                                   |
| `title`          | `text`        | X    | -            | 제목                                      |
| `slug`           | `text`        | X    | -            | 주소 `/posts/<slug>`                      |
| `content`        | `text`        | X    | `''`         | 본문                                      |
| `content_format` | `text`        | X    | `'markdown'` | 본문 형식. `markdown` 또는 `html`         |
| `excerpt`        | `text`        | O    | -            | 요약. 목록 미리보기와 검색 결과 설명      |
| `thumbnail_url`  | `text`        | O    | -            | 썸네일 주소                               |
| `status`         | `post_status` | X    | `'draft'`    | `draft`(초안) 또는 `published`(발행)      |
| `views`          | `integer`     | X    | `0`          | 한국어판 조회수                           |
| `category_id`    | `integer`     | O    | -            | 카테고리                                  |
| `series_id`      | `integer`     | O    | -            | 시리즈. 순서는 `published_at` 순          |
| `meta_title`     | `text`        | O    | -            | 검색용 제목. 비어 있으면 `title`          |
| `published_at`   | `timestamp`   | O    | -            | 처음 발행한 시각                          |
| `created_at`     | `timestamp`   | X    | `now()`      | 만든 시각                                 |
| `updated_at`     | `timestamp`   | X    | `now()`      | 고친 시각                                 |

- 기본 키: `id`
- 고유: `slug`
- 외래 키: `category_id` → `categories.id` (지우면 `set null`)
- 외래 키: `series_id` → `series.id` (지우면 `set null`)
- 글을 지우면 함께 지워지는 것: 영어판, 태그 연결, 사진 기록, 댓글, 유입 경로. 다른 글이 쓰는 사진의 기록은 지우지 않고 그 글로 옮깁니다([사진](#사진)).

### post_translations

| 칸               | 종류          | 비움 | 기본값    | 뜻                                   |
| ---------------- | ------------- | ---- | --------- | ------------------------------------ |
| `id`             | `integer`     | X    | 자동      | 영어판 번호                          |
| `post_id`        | `integer`     | X    | -         | 어느 글의 영어판인지                 |
| `locale`         | `text`        | X    | -         | 언어. 지금은 `en`만 씀               |
| `title`          | `text`        | X    | -         | 영어 제목                            |
| `content`        | `text`        | X    | `''`      | 영어 본문                            |
| `content_format` | `text`        | X    | `'html'`  | 본문 형식. `markdown` 또는 `html`    |
| `excerpt`        | `text`        | O    | -         | 영어 요약                            |
| `meta_title`     | `text`        | O    | -         | 영어 검색용 제목                     |
| `status`         | `post_status` | X    | `'draft'` | `draft` 또는 `published`             |
| `views`          | `integer`     | X    | `0`       | 영어판 조회수                        |
| `published_at`   | `timestamp`   | O    | -         | 발행한 시각                          |
| `created_at`     | `timestamp`   | X    | `now()`   | 만든 시각                            |
| `updated_at`     | `timestamp`   | X    | `now()`   | 고친 시각                            |

- 기본 키: `id`
- 고유: `post_id` + `locale` (글 하나에 언어마다 하나)
- 외래 키: `post_id` → `posts.id` (지우면 `cascade`)
- 영어판을 지우면 함께 지워지는 것: 영어판의 태그 연결

### categories

| 칸            | 종류        | 비움 | 기본값  | 뜻                                           |
| ------------- | ----------- | ---- | ------- | -------------------------------------------- |
| `id`          | `integer`   | X    | 자동    | 카테고리 번호                                |
| `name`        | `text`      | X    | -       | 이름                                         |
| `name_en`     | `text`      | O    | -       | 영어 글에 보이는 이름. 비어 있으면 `name`    |
| `slug`        | `text`      | X    | -       | 주소에 쓰는 이름                             |
| `description` | `text`      | O    | -       | 설명                                         |
| `created_at`  | `timestamp` | X    | `now()` | 만든 시각                                    |

- 기본 키: `id`
- 고유: `slug`
- 카테고리를 지우면 글은 남고 `posts.category_id`만 비워집니다.
- `name_en`은 관리자 화면의 카테고리 관리에서 넣습니다.

### series

| 칸            | 종류            | 비움 | 기본값      | 뜻                                        |
| ------------- | --------------- | ---- | ----------- | ----------------------------------------- |
| `id`          | `integer`       | X    | 자동        | 시리즈 번호                               |
| `name`        | `varchar(100)`  | X    | -           | 이름                                      |
| `slug`        | `varchar(100)`  | X    | -           | 주소 `/series/<slug>`                     |
| `description` | `text`          | O    | -           | 소개                                      |
| `status`      | `series_status` | X    | `'ongoing'` | `ongoing`(연재 중) 또는 `completed`(완결) |
| `created_at`  | `timestamp`     | X    | `now()`     | 만든 시각                                 |

- 기본 키: `id`
- 고유: `slug`
- 시리즈를 지우면 글은 남고 `posts.series_id`만 비워집니다.

### tags

| 칸           | 종류          | 비움 | 기본값  | 뜻               |
| ------------ | ------------- | ---- | ------- | ---------------- |
| `id`         | `serial`      | X    | 자동    | 태그 번호        |
| `name`       | `varchar(50)` | X    | -       | 이름             |
| `slug`       | `varchar(50)` | X    | -       | 주소에 쓰는 이름 |
| `created_at` | `timestamp`   | X    | `now()` | 만든 시각        |

- 기본 키: `id`
- 고유: `name`
- 고유: `slug`
- 태그를 지우면 함께 지워지는 것: 두 언어판의 태그 연결 (글은 남음)

### post_tags

| 칸        | 종류      | 비움 | 기본값 | 뜻        |
| --------- | --------- | ---- | ------ | --------- |
| `post_id` | `integer` | X    | -      | 글 번호   |
| `tag_id`  | `integer` | X    | -      | 태그 번호 |

- 기본 키: `post_id` + `tag_id`
- 외래 키: `post_id` → `posts.id` (지우면 `cascade`)
- 외래 키: `tag_id` → `tags.id` (지우면 `cascade`)

### post_translation_tags

| 칸               | 종류      | 비움 | 기본값 | 뜻          |
| ---------------- | --------- | ---- | ------ | ----------- |
| `translation_id` | `integer` | X    | -      | 영어판 번호 |
| `tag_id`         | `integer` | X    | -      | 태그 번호   |

- 기본 키: `translation_id` + `tag_id`
- 외래 키: `translation_id` → `post_translations.id` (지우면 `cascade`)
- 외래 키: `tag_id` → `tags.id` (지우면 `cascade`)

### post_images

| 칸           | 종류        | 비움 | 기본값  | 뜻                                  |
| ------------ | ----------- | ---- | ------- | ----------------------------------- |
| `id`         | `serial`    | X    | 자동    | 기록 번호                           |
| `post_id`    | `integer`   | X    | -       | 사진을 맡은 글. 처음에는 올린 글    |
| `key`        | `text`      | X    | -       | R2 저장소 안의 파일 경로            |
| `type`       | `text`      | X    | -       | `thumbnail` 또는 `content`(본문)    |
| `index`      | `integer`   | X    | -       | 본문 사진 순번. 썸네일은 `0`        |
| `created_at` | `timestamp` | X    | `now()` | 올린 시각                           |

- 기본 키: `id`
- 외래 키: `post_id` → `posts.id` (지우면 `cascade`)

### comments

| 칸              | 종류        | 비움 | 기본값  | 뜻                                      |
| --------------- | ----------- | ---- | ------- | --------------------------------------- |
| `id`            | `integer`   | X    | 자동    | 댓글 번호                               |
| `post_id`       | `integer`   | X    | -       | 댓글이 달린 글                          |
| `parent_id`     | `integer`   | O    | -       | 답글이면 윗 댓글 번호                   |
| `author_name`   | `text`      | X    | -       | 쓴 사람 이름                            |
| `email`         | `text`      | O    | -       | 답글 알림을 받을 때만 입력              |
| `password_hash` | `text`      | X    | -       | 비밀번호의 bcrypt 해시                  |
| `content`       | `text`      | X    | -       | 내용                                    |
| `is_deleted`    | `boolean`   | X    | `false` | 지운 댓글 표시                          |
| `locale`        | `text`      | X    | `'ko'`  | 댓글을 쓴 글의 언어. `ko` 또는 `en`. 답글 알림 메일의 언어를 정할 때 씀 |
| `is_author`     | `boolean`   | X    | `false` | 블로그 주인의 답글인지                  |
| `created_at`    | `timestamp` | X    | `now()` | 쓴 시각                                 |
| `updated_at`    | `timestamp` | X    | `now()` | 지운 시각. 지우지 않았으면 쓴 시각과 같음 |

- 기본 키: `id`
- 외래 키: `post_id` → `posts.id` (지우면 `cascade`)
- `parent_id`에는 외래 키가 없습니다.

### daily_stats

| 칸           | 종류        | 비움 | 기본값  | 뜻             |
| ------------ | ----------- | ---- | ------- | -------------- |
| `date`       | `date`      | X    | -       | 날짜           |
| `views`      | `integer`   | X    | `0`     | 그날 조회수    |
| `visitors`   | `integer`   | X    | `0`     | 그날 방문자 수 |
| `created_at` | `timestamp` | X    | `now()` | 만든 시각      |

- 기본 키: `date`

### referrers

| 칸           | 종류            | 비움 | 기본값  | 뜻                                        |
| ------------ | --------------- | ---- | ------- | ----------------------------------------- |
| `id`         | `integer`       | X    | 자동    | 기록 번호                                 |
| `post_id`    | `integer`       | O    | -       | 방문한 글. 글 화면이 아니면 비어 있음     |
| `locale`     | `text`          | X    | `'ko'`  | 방문한 언어판. 글이 아닌 화면은 `ko`      |
| `referrer`   | `varchar(2048)` | O    | -       | 어디서 왔는지. 빈 문자열이면 직접 접속    |
| `visited_at` | `timestamp`     | X    | `now()` | 방문 시각                                 |

- 기본 키: `id`
- 외래 키: `post_id` → `posts.id` (지우면 `cascade`)

### blog_settings

| 칸                         | 종류           | 비움 | 기본값  | 뜻                                    |
| -------------------------- | -------------- | ---- | ------- | ------------------------------------- |
| `id`                       | `integer`      | X    | `1`     | 항상 `1`                              |
| `blog_name`                | `varchar(100)` | X    | -       | 블로그 이름. 관리자 답글의 이름       |
| `tagline`                  | `varchar(255)` | O    | -       | 한 줄 소개                            |
| `author_bio`               | `text`         | O    | -       | 홈 문구                               |
| `site_url`                 | `varchar(255)` | O    | -       | 사이트 주소                           |
| `social_links`             | `jsonb`        | O    | -       | 소셜 링크 (`github`, `twitter` 등)    |
| `default_meta_description` | `varchar(300)` | O    | -       | 기본 검색 설명                        |
| `referrer_excludes`        | `jsonb`        | X    | `[]`    | 유입 경로에서 항상 뺄 호스트 이름     |
| `updated_at`               | `timestamp`    | X    | `now()` | 고친 시각                             |

- 기본 키: `id`

## 코드에만 있는 규칙

DB가 막아 주지 않고 코드가 지키는 규칙입니다. DB를 직접 고칠 때 특히 주의합니다.

### 두 언어판

| 함께 쓰는 것 (`posts`의 값)                 | 따로 갖는 것                                  |
| ------------------------------------------- | --------------------------------------------- |
| slug, 썸네일, 카테고리, 시리즈, 사진, 댓글  | 제목, 본문, 요약, 검색용 제목                 |
|                                             | 태그, 발행 상태, 발행 시각, 조회수, 고친 시각 |

- 한국어판은 `posts`에, 영어판은 `post_translations`에 있습니다.
- 발행 상태는 서로 영향을 주지 않아, 영어판만 발행된 글도 댓글을 받습니다.
- 영어판은 관리자 화면에서 만들고, 고치고, 발행합니다. 봇 API는 초안을 만들고 고치는 것까지만 합니다.
- 태그 목록은 함께 씁니다. 공개 화면의 태그 목록은 한국어판의 태그만 봅니다.
- 태그 관리의 `미사용 N개 정리`는 두 언어판 어디에도 붙지 않은 태그만 지웁니다.

### 발행 시각

- `posts.published_at`은 처음 발행할 때 채우고, 그 뒤에는 바꾸지 않습니다.
- 초안으로 돌렸다가 다시 발행해도 처음 날짜를 씁니다.
- 공개 글 목록과 시리즈의 순서는 이 값으로 정합니다. 관리자 글 목록은 고친 시각 순입니다.

### 댓글 삭제

- 댓글을 지우면 행은 남기고 `is_deleted`만 `true`로 바꿉니다. 이름, 내용, 메일 주소도 DB에 남습니다.
- 화면에는 이름과 내용을 비워서 보내고 "삭제된 댓글"로 표시합니다. 답글은 그대로 보입니다.
- 댓글 행이 실제로 지워지는 것은 글을 삭제할 때입니다.

### 사진

| 언제                              | `post_images` 기록과 파일 |
| --------------------------------- | ------------------------- |
| 사진을 올릴 때                    | 기록을 남김               |
| 본문이나 썸네일에서 빼고 임시저장, 자동 저장할 때 | 지우지 않음 |
| 글을 발행하거나, 공개된 글을 직접 저장할 때 | 모든 글을 통틀어 안 쓰는 사진의 파일과 기록을 지움 |
| 글을 삭제할 때, 그 글만 쓰던 사진 | 파일과 기록을 지움        |
| 글을 삭제할 때, 다른 글도 쓰는 사진 | 파일을 남기고, 기록을 그 글로 옮김 |

- 사진은 처음 올린 글이 맡습니다. 그 글을 지우면 같은 사진을 쓰는 글 가운데 번호가 가장 작은 글이 맡습니다. 그래서 `key`의 `images/post-7/`과 `post_id`가 다를 수 있습니다.
- 안 쓰는 사진은 응답을 보내고 약 5초 뒤, 글 캐시를 한 번 더 비운 다음에 지웁니다. 관리자 글 목록의 스위치로 공개할 때도 같습니다. 글을 내릴 때와 봇 API로 저장할 때는 지우지 않습니다.
- 다음 사진은 안 쓰더라도 지우지 않습니다.
  - 올린 지 1시간이 안 된 사진. 다른 편집 화면에서 아직 저장하지 않았을 수 있습니다.
  - 제목이 빈 글이 맡은 사진. 새 글에 사진을 올리면 생기는 초안이고, 제목을 쓰기 전에는 자동 저장이 돌지 않습니다. 이 초안을 지우면 사진도 지워집니다.
- 지우지 못한 파일은 기록이 남아, 다음에 어느 글이든 발행할 때 다시 지웁니다. 결과는 서버 로그(`[clean-photos]`)에 남습니다.
- 쓰는지는 모든 글의 `posts.content`, `posts.thumbnail_url`, `post_translations.content`에서 찾습니다. 초안도 봅니다. 사진 주소를 담는 칸을 늘리면 `apps/web/src/db/queries/post-images.ts`도 고칩니다.
- 글을 삭제할 때는 글을 먼저 지우고 파일을 나중에 지웁니다. 파일을 지우지 못하면 화면에 알립니다. 이때 기록은 이미 없으므로, 남은 파일의 `key`는 서버 로그(`[remove-post]`)에서 찾습니다.
- 새 글에서 저장 전에 관리자 화면으로 사진을 올리면, 제목 없는 초안(`slug`가 `draft-`로 시작)이 먼저 생깁니다.
- 글은 관리자 화면에서 지웁니다. DB에서 직접 지우면 사진 기록만 없어지고 파일은 저장소에 남습니다.
- 저장하지 않은 편집 화면에만 있는 사진은 쓰는 사진으로 보지 않습니다. 오래전에 올린 사진을 다시 붙여 넣었으면, 저장한 뒤에 다른 글을 발행하거나 지웁니다.

### 조회수와 방문

- 로그인한 상태의 방문은 세지 않습니다.
- 조회수는 언어판마다 따로 세고, `daily_stats`에는 합쳐서 셉니다.
- 방문자 수는 쿠키로 하루에 한 번만 셉니다.
- 조회수를 올릴 때는 `updated_at`을 바꾸지 않습니다.

## DB 구조를 바꾸는 방법

모든 명령은 저장소 맨 위 폴더에서 실행합니다.

마이그레이션 파일 없이 `drizzle-kit push`로 바로 반영합니다.

> **`push`는 `apps/web/.env.local`의 `DATABASE_URL`이 가리키는 DB를 바로 바꿉니다. 따로 바꾸지 않았다면 지금 운영 중인 블로그의 DB입니다.** 실행하기 전에 아래 명령으로 서버 이름을 확인합니다. 비밀번호는 나오지 않습니다. 나온 이름은 GitHub에 올리지 않습니다.

```bash
sed -nE 's#^DATABASE_URL=.*@([^/:]+).*#\1#p' apps/web/.env.local
```

### 1. 순서 정하기

운영 중인 코드는 `schema.ts`에 있는 칸을 이름으로 읽습니다. DB에 없는 칸을 읽으면 그 테이블을 쓰는 화면이 오류가 납니다.

| 바꾸는 것                 | 순서                                                                       |
| ------------------------- | -------------------------------------------------------------------------- |
| 테이블이나 칸을 더하기    | DB에 먼저 반영하고, 그다음 코드를 배포                                     |
| 테이블이나 칸을 지우기    | 그 칸을 쓰지 않는 코드를 먼저 배포하고, 그다음 DB에 반영                   |
| 칸의 이름이나 종류 바꾸기 | 한 번에 하지 않음. 새 칸을 더해 값을 옮기고 코드를 배포한 뒤, 옛 칸을 지움 |

- 이미 데이터가 있는 테이블에 칸을 더할 때는 기본값을 주거나 비워 둘 수 있게 합니다. 둘 다 아니면 `push`가 그 테이블을 비우려고 합니다.
- 최신 `develop`을 합친 폴더에서 실행합니다. 옛 코드에서 실행하면 그 코드에 없는 테이블과 칸을 지우려고 합니다.

### 2. 반영

1. `apps/web/src/db/schema.ts`를 고치고, 이 문서도 고칩니다.
2. 아래 명령을 실행합니다.

   ```bash
   pnpm --filter web exec drizzle-kit push --strict --verbose
   ```

3. `You are about to execute current statements:` 아래의 문장이 내가 바꾼 것과 같은지 봅니다.
4. 맞으면 `Yes, I want to execute all statements`를 고르고 Enter를 누릅니다. `[✓] Changes applied`가 나오면 반영된 것입니다.

### 멈춰야 할 때

`No, abort`를 고르거나 `Ctrl+C`를 누릅니다.

- 내가 바꾸지 않은 문장이 하나라도 보일 때
- `TRUNCATE`나 `DELETE FROM`이 보일 때. 내가 바꾼 것 때문에 나왔어도 멈춥니다. 테이블의 데이터가 모두 지워집니다. (소문자여도 같음)
- 의도하지 않은 `DROP`이 보이거나, 의도하지 않았는데 데이터가 사라진다(data loss)고 물을 때. 일부러 칸이나 테이블을 지울 때는 이 질문이 나오는 것이 정상입니다. 지우려는 이름만 나오고 `truncate`가 없을 때만 `Yes`를 고릅니다.
- 이름을 바꾸는 것인지(rename) 물을 때
- `-pooler`가 붙은 주소에서 오류가 날 때

`[✓] Changes applied` 없이 오류가 나면 중간에 끊긴 것입니다. 원인을 확인합니다. 다시 실행하면 남은 문장만 나옵니다.

정상이라서 멈추지 않아도 되는 것입니다.

- `ADD CONSTRAINT` 줄의 `ON DELETE cascade`
- `--> statement-breakpoint` (문장을 나누는 표시)
- `'@neondatabase/serverless' can only connect to remote Neon…`으로 시작하는 노란 경고
- Postgres 18 이상에서 나올 수 있는 `post_tags`의 기본 키 두 줄(`DROP CONSTRAINT "post_tags_post_id_tag_id_pk"`와 다시 만드는 `ADD … PRIMARY KEY`). 글과 태그 연결은 지워지지 않습니다.

### 3. 확인

같은 명령을 한 번 더 실행해 `[i] No changes detected`가 나오면 끝입니다. Postgres 18 이상에서 위의 `post_tags` 두 줄만 다시 나오면 `No, abort`를 골라도 됩니다.

## 데이터 보기

```bash
pnpm --filter web exec drizzle-kit studio
```

터미널에 나오는 주소를 브라우저로 엽니다. `push`와 같은 `DATABASE_URL`에 연결되므로, 여기서 고치거나 지우면 그 DB가 실제로 바뀝니다. 블로그 화면은 캐시 때문에 바로 바뀌지 않을 수 있습니다.
