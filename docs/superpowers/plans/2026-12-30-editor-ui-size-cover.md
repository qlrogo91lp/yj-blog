# 편집 화면 버튼 크기·배치·대표 사진·흔들림 (YJ-90 PR 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

> **완료:** 2026-12-30. 단위 1,234개, E2E 74개, 린트, 타입, 빌드 통과. 안내 줄이 처음에 나오지 않던 결함을 확인 중에 찾아 `_hooks/useEditorDoc.ts`로 고쳤다.

**Goal:** 편집 화면을 확정 시안 크기와 배치로 맞추고, 본문 사진에서 대표 사진을 정하게 하고, 셀렉트와 창을 열 때의 좌우 흔들림을 없앤다.

**Architecture:** `PostEditor`가 새 글·한국어판·영어판의 배치를 함께 가지므로 배치는 거기서만 바꾼다. 공용 `components/ui`는 두고 편집 화면 전용 얇은 부품(`editor-button`·`editor-input`·`editor-select`)으로 크기를 준다. 대표인지는 store의 `thumbnailUrl`과 사진 주소를 비교해 안다.

**Tech Stack:** Next.js 16, React 19, TipTap 3, Radix, Tailwind v4, Vitest, Playwright

**Spec:** Linear YJ-90(나중 댓글이 기준), 시안 `editor-rep-v1.html`

## Global Constraints

- DB 변경 없음. 저장·발행·자동 저장·태그·사진 넣기의 동작은 그대로
- 버튼·셀렉트·입력칸 높이 40, 글자 15, 버튼 속 그림 18. 도구 칸 40, 그림 20, 칸 사이 2, 묶음 사이 12. 태그 32, 글자 14, X 칸 28, X 그림 16
- 640 미만: 도구 한 줄(옆으로 밀기), 도구 줄과 저장 줄은 화면 폭 끝까지, 미리보기는 눈 그림만
- 순서: 카테고리·시리즈 → 태그 → 제목 → (본문에 없는 대표 사진) → 본문
- 문구: "지금 대표 사진은 본문에 없어서, 바꾸면 이 글에서 빠집니다." / "빼면 이 글에서 빠집니다."
- 사진 로딩(PR 2)은 하지 않는다

## Review Focus

- 따로 올린 썸네일이 있는 글을 열고 고쳐 저장해도 `thumbnailUrl`이 그대로 → Task 3
- 대표 사진을 본문에서 지웠을 때 대표가 풀리지 않고 안내 줄이 나옴 → Task 3
- 다른 사이트 사진(`example.com`, `http:`)에는 버튼이 없음 → Task 3
- 영어판에서 대표를 바꾸거나 뺄 수 없고 안내 줄도 없음 → Task 3
- 확인 창에서 취소하면 아무것도 바뀌지 않음 → Task 3

## 흔들림의 원인 (확인함)

`html { scrollbar-gutter: stable }`이 막대 자리를 늘 남기는데, Radix가 창을 열 때 `react-remove-scroll-bar`로 `body`에 막대 폭만큼(`margin-right: 11px`) 여백을 또 준다. 폭 1280에서 가운데 정렬된 본문이 274.5 → 269로 5.5px, 도구 줄 오른쪽 끝이 1237 → 1226으로 11px 움직인다. gutter와 여백 중 하나만 빼면 움직임이 0이다.

---

### Task 1: 흔들림

**Files:** Modify `src/app/globals.css`; Create `e2e/scroll-lock.spec.ts`

- [x] E2E: `/series`가 아닌 DB 없이 열리는 `/apps/ralli`에서 `<body data-scroll-locked>`에 Radix와 같은 여백 규칙을 넣고 `margin-right`가 `0px`인지 본다. 실패 확인
- [x] `@layer base`의 html 규칙 옆에 `@supports (scrollbar-gutter: stable) { body[data-scroll-locked] { margin-right: 0 !important } }`
- [x] 셀렉트 셋·미리보기·발행·링크의 전후 위치를 재고, 방문자 화면의 휴대폰 메뉴도 잰다
- [x] Commit

### Task 2: 크기와 배치

**Files:** Create `new/_components/editor-{button,input,select}.tsx`; Modify `post-editor`, `bottom-bar`, `toolbar-button`, `color-picker`, `shared-fields-box`, `image-toolbar`, `gallery-slide-toolbar`, 창 부품들, `_actions/*`, 세 page; Delete `thumbnail-upload.action.tsx`

**Interfaces — Produces:** `EditorButton(props: ComponentProps<typeof Button>)`, `EditorInput(props: ComponentProps<typeof Input>)`, `EditorSelectTrigger`, `EditorSelectItem`; `TagSelectorAction({ allTags, placeholder? })`; `PostEditor`에서 `thumbnail` prop 제거, `tagPlaceholder?: string` 추가

- [x] 테스트: 태그 X의 이름이 `"<태그> 태그 빼기"`이고 누르면 그 태그만 빠진다. 미리보기 버튼의 이름은 늘 "미리보기". 태그가 제목보다 앞에 있다
- [x] 구현, 테스트 통과, Commit

### Task 3: 대표 사진

**Files:** Create `src/lib/asset-url.ts`(+test), `new/_utils/has-image.ts`(+test), `new/_actions/cover-button.action.tsx`(+test), `new/_actions/outside-cover.action.tsx`(+test), `new/_components/cover-confirm-dialog.tsx`; Modify `next.config.ts`, `image-node-view`, `gallery-node-view`, `post-editor`

**Interfaces — Produces:**
- `assetHostname`, `isAssetUrl(url: string): boolean` — `https:`이고 목록이 열 수 있는 host인지
- `hasImage(doc: Node, src: string): boolean` — 단일 사진과 묶음을 모두 본다
- `CoverButtonAction({ editor, src, selected })`, `OutsideCoverAction()`

- [x] 테스트: Review Focus 다섯 줄과 지정·해제·바꾸기 확인
- [x] 구현, 테스트 통과, Commit

### Task 4: 확인과 PR

- [x] 폭 1609·1280·768·390, 한국어판·영어판·새 글을 시안과 비교. 가로 스크롤 0
- [x] 저장 왕복: 따로 올린 썸네일 글을 고쳐 저장한 뒤 DB 값이 그대로인지
- [x] 단위 테스트·E2E·린트·타입·빌드, #154 새 커밋 합치기, PR
