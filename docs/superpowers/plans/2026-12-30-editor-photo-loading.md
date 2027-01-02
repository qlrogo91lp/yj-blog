# 편집 화면 사진 로딩 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 편집 화면에 넣은 사진을 바로 제자리와 제 크기로 보여 주고, 올리는 중·실패·저장 대기를 알리며, 함께 찾은 오류를 고친다.

**Architecture:** 본문 문서에는 처음부터 `image`/`gallery` 노드를 넣고 `uploadId`만 적는다. 파일, 임시 주소, 상태, 올라간 주소는 편집 store의 `photos[uploadId]`에 둔다. 다 올라가도 문서를 바꾸지 않으므로 되돌리기가 깨지지 않는다. 저장할 HTML은 `toSavedHtml(doc, photos)`만 만들며, 올라간 사진은 주소로 바꾸고 나머지는 뺀다.

**Tech Stack:** Next.js 16, TipTap 3 / ProseMirror, zustand, Vitest, Playwright

**Spec:** Linear YJ-90의 "확정"(PR 2)과 "PR 2에 더할 것" 댓글, 시안 paste-v1.html의 1안

## Global Constraints

- CSP는 `img-src`에 `blob:`만 더한다. DB는 바꾸지 않는다. 사진은 한 장씩 차례로 올린다
- `blob:`은 저장되는 본문에 절대 들어가지 않는다 (저장, 자동 저장, 발행)
- 글을 바꾸거나 떠나면 그 사진은 다른 글에 들어가지 않는다. 임시 주소는 다 쓰면 해제한다
- 문구: "올리는 중", "대기 중", "올렸습니다"(1초), "올리지 못했습니다", "다시 시도", "지우기", "못 올린 사진 N장", "사진 올리는 중 k/n", "사진 올린 뒤 저장 k/n", "사진을 모두 올린 뒤 발행합니다. (k/n)", "올리지 못한 사진 N장은 빠집니다.", "열 수 없는 사진이라 넣지 않았습니다. JPG나 PNG로 바꿔 주세요." 한 장이면 k/n을 쓰지 않는다

## 결정

- **사진은 Server Action이 아니라 `POST /admin/posts/images`로 올린다.** Next는 화면의 Server Action을 한 줄로 실행한다. 답 없는 업로드를 화면에서만 실패로 바꾸면 그 뒤의 저장이 줄에서 계속 기다린다. fetch는 60초에 끊을 수 있다. 서버 쪽 로직은 그대로 옮긴다
- 발행을 확인한 뒤 새로 실패한 사진이 생기면 발행하지 않고 창에 남아 알린다
- 공개된 글의 "완료"는 실패한 사진이 있으면 저장만 하고 글 화면으로 옮기지 않는다
- 끌어 놓은 자리가 글 중간이면 문단을 쪼개지 않고 가장 가까운 문단 사이에 넣는다 (본문 안에서 사진을 옮길 때와 같다)

## Review Focus

- 크기를 읽는 사이 글을 이어 쓰거나 되돌림 → 붙여넣은 자리에 들어간다 (Task 4)
- 올리는 중인 사진을 잘라내 다른 곳에 붙임 → 상태가 이어지고 끝나면 주소가 들어간다 (Task 2, 4)
- 차례가 오기 전에 지운 사진 → 올리지 않고, 되돌리면 "다시 시도"가 뜬다 (Task 4)
- 인용문이나 목록 안의 유일한 사진이 실패 → 저장되는 HTML이 올바른 구조다 (Task 2)
- 다른 화면의 `blob:` 주소가 든 HTML을 붙여넣음 → 저장되지 않는다 (Task 2)

---

### Task 1: 사진을 끊을 수 있는 요청으로 올린다

**Files:** Create `src/app/admin/posts/images/{route.ts,route.test.ts}`, `new/_utils/send-photo.ts(.test.ts)`; Move `new/_services/upload-image.ts(.test.ts)` → `src/app/admin/posts/images/`; Modify `next.config.ts(.test.ts)`, `_store.ts`, `auto-save.provider.tsx`

**Interfaces:** Produces `sendPhoto(file: File, postId: number | null, type: 'thumbnail' | 'content'): Promise<{url; postId} | {error}>`

- [x] 실패하는 테스트: CSP `img-src`에 `blob:`; 60초 동안 답이 없으면 `sendPhoto`가 요청을 끊고 거절, store의 `uploadPhoto`는 `{ error: '업로드에 실패했습니다' }`; 다른 사이트에서 온 요청은 403, 로그인하지 않으면 error
- [x] 구현하고 통과 확인, 커밋

### Task 2: 문서에는 uploadId만, 저장에는 주소만

**Files:** Create `new/_utils/{photo-state,to-saved-html}.ts(.test.ts)`; Modify `_store.ts`, `image-extension.ts`, `gallery-extension.ts`, `has-image.ts`

**Interfaces:** Produces
`Photo = { file; previewUrl; width; height; status: 'waiting'|'uploading'|'uploaded'|'failed'; url; isRemoteReady; isJustUploaded }`,
store `photos`, `photoIds`, `photoBatch`, `addPhotos`, `patchPhoto`, `startPhotos(ids)`, `setPhotoIds`,
`selectPhotoProgress(s): string | null`, `selectFailedPhotoIds(s): string[]`, `getPhotoSrc(attrs, photos): string | null`, `toSavedHtml(doc, photos): string`, `collectPhotoIds(doc): string[]`

- [x] 실패하는 테스트: 올라간 사진은 src만 남고 `uploadId` 없음; 대기·올리는 중·실패는 빠짐; 묶음은 올라간 장만, 하나도 없으면 묶음도 빠짐; 인용문 속 유일한 사진; 붙여넣은 `blob:`; 진행 k/n; reset과 initializePost가 임시 주소를 해제
- [x] 구현하고 통과 확인

### Task 3: 사진 읽기와 줄이기

**Files:** Create `new/_utils/open-photo.ts(.test.ts)`; Modify `compress-image.ts(.test.ts)`; Delete `read-image-size.ts`

**Interfaces:** Produces `openPhoto(file): Promise<{ previewUrl; width; height } | null>`, `isPhotoFile(file)`, `getUploadSize(file, size)`, `compressImage(file)`(HEIC는 JPG, 못 바꾸면 throw)

- [x] 실패하는 테스트: 못 여는 파일은 null이고 임시 주소 해제; HEIC → `.jpg`; WebP를 못 만드는 브라우저가 PNG를 돌려주면 `.webp`로 이름 붙이지 않고 JPG로 줄임
- [x] 구현하고 통과 확인

### Task 4: 넣기, 올리기, 다시 시도

**Files:** Create `new/_utils/upload-photos.ts(.test.tsx)`; Modify `wysiwyg-editor.action.tsx`; Delete `imageUploading` 노드와 `replace-uploading-node`

**Interfaces:** Produces `insertPhotos(editor, files, dropPos?)`, `retryPhoto(editor, id)`, `scrollToPhoto(editor, id)`

- [x] 실패하는 테스트: 되돌리기 뒤 자리 표시가 남지 않고 다시 실행하면 사진이 돌아옴; 놓은 자리에 들어감; Review Focus의 세 가지; 저장·자동 저장·발행에 `blob:` 없음; 다른 글을 열면 들어가지 않음; 임시 주소 해제
- [x] 구현하고 통과 확인

### Task 5: 화면

**Files:** Create `new/_actions/photo-status.action.tsx`, `new/_components/photo-image.tsx`; Modify `image-node-view.tsx`, `gallery-node-view.tsx`, `save-status.action.tsx`, `publish.action.tsx`, `publish-confirm-dialog.tsx`, `image-upload.action.tsx`

- [x] 실패하는 테스트: 상태별 표시와 "대표"가 뜨는 때; 아래 줄 문구와 이동; 발행 창 문구; 확인 뒤 실패하면 발행하지 않음; "완료"는 옮기지 않음; "이미지" 버튼은 고르면 닫히고 바로 넣음; 못 그리는 미리보기는 같은 크기의 회색 칸
- [x] 구현하고 통과 확인, 커밋

### Task 6: 브라우저 확인과 PR

- [x] `e2e/admin-photo-upload.spec.ts` (관리자 토큰이 있을 때만, 업로드 응답은 흉내)
- [x] 메모리 DB 화면에서 한 장·여러 장·세로·작은 캡처·실패·일부 실패를 1280과 390, 한국어판과 영어판에서 보고, 아래 글이 움직인 거리를 잰다. WebKit에서 HEIC와 줄이기를 본다
- [x] 단위 테스트, E2E, 린트, `tsc`, 빌드, #155의 새 커밋 합치기, PR

---

## 결과 (2026-12-30 완료)

PR #157. 단위 테스트 1,303개, E2E 78개, 타입 검사, 빌드가 통과했고 린트 오류는 없다. 아래 글이 움직인 거리는 사진 7가지, 폭 1280과 390, 한국어판과 영어판 모두 0px다. 실제 Safari와 실제 R2 업로드는 확인하지 못했다.
