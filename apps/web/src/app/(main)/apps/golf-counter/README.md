# GolfCounter 소개페이지

하루치핏, Ralli 소개페이지와 같은 틀이다. 이 문서는 GolfCounter에만 있는 것과, 고칠 때 조심할 것만 적는다.
고정 구간과 "움직임 줄이기"는 `../ralli/README.md`와 같다.

## 화면을 HTML로 그리는 곳

움직여야 하는 워치 화면 두 장은 스크린샷이 아니다. 앱에서 찍은 422 x 514 화면의 1px이 `--spacing` 한 칸이다.

| 화면      | 파일                             | 쓰는 곳     |
| --------- | -------------------------------- | ----------- |
| 타수      | `_components/counter-screen.tsx` | 1, 2, 3구간 |
| 파 고르기 | `_components/par-screen.tsx`     | 2구간       |

둘 다 시계와 아래쪽 점을 그리는 `_components/watch-canvas.tsx` 안에 둔다. 링의 칸 나누기와 간격은 앱의
`RingSegments.swift`, `StrokeRing.swift`와 같다.

## 숫자

화면의 숫자는 모두 한 라운드에서 나온다. 앱은 치고 있는 홀의 타수까지 총타수와 오버파에 바로 더하고, 그 홀의 파는
첫 타부터 센다. 그래서 `roundScore()`가 총타수와 오버파를 함께 계산한다. 값을 직접 적지 않는다.

- 12번 홀까지 51타, +5: 첫 화면, 워치 구간의 타수 화면, 워치 스코어카드 두 장
- 18홀을 마치면 80타, +9, 퍼트 32개: iPhone 화면

홀별 파와 타수는 `_utils/golf-motion.test.ts`에 있다.

## 앱 화면

- 워치 스코어카드에는 퍼트가 없다. 앱에도 없다
- iPhone 통계는 Score Distribution 위에서 잘랐다. 항목 이름이 선, 막대와 겹쳐 보이는 앱의 문제다 (YJ-69)
