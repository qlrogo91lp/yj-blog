# Ralli 소개페이지

하루치핏 소개페이지와 같은 틀이다. 이 문서는 Ralli에만 있는 것과, 고칠 때 조심할 것만 적는다.

## 화면을 HTML로 그리는 곳

숫자와 스위치가 움직여야 하는 두 화면은 스크린샷이 아니다.

| 화면                | 파일                               | 눈금                        |
| ------------------- | ---------------------------------- | --------------------------- |
| 워치 점수 화면      | `_components/score-screen.tsx`     | 422 x 514 (찍은 화면의 1px) |
| iPhone 새 경기 화면 | `_components/new-match-screen.tsx` | 402 x 874 (찍은 화면의 1pt) |

안쪽에서 `--spacing`을 컨테이너 단위로 바꿔 두어 `top-81`은 "찍은 화면에서 81만큼 아래"라는 뜻이다. 기기 틀의
폭이 바뀌면 전체가 같은 비율로 커지고 작아진다. 앱 화면이 바뀌면 새로 찍은 화면에서 잰 값을 그대로 옮긴다.

## 움직임

- **되풀이 (첫 화면, 경기 방식):** `../_hooks/useTimeline`이 단계 번호를 돌려준다. 단계별 값은 `_utils/ralli-motion.ts`에
  있다. 화면 밖에 있으면 멈춘다.
- **스크롤 (워치 구간):** `../_hooks/usePinnedSection`의 진행도를 `ScrollWatchValueAction`(크라운, 화살표), 점수,
  Up / Down 표시가 함께 본다. 점수는 `scoreAt(진행도)`로만 정하므로 건너뛰거나 되감아도 맞는다.

## "움직임 줄이기"

- 서버는 이 설정을 모른다. 첫 렌더부터 설정에 따라 구조를 바꾸면 hydration이 어긋난다. 그래서 `useTimeline`은 `null`로,
  `usePinnedSection`은 `isStatic: false`로 시작하고 마운트한 뒤에 정한다.
- 고정을 푸는 일은 CSS(`pinned:`, `src/styles/app-landing.css`)가 한다. 스크립트가 뜨기 전에도 배치가 맞다.
- `useTransform`이 쓰던 인라인 스타일은 값을 끊어도 DOM에 남는다. 워치 구간은 `key`를 바꿔 새로 그린다.
