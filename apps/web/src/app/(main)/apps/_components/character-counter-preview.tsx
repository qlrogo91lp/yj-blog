const sampleText =
  '저는 사용자의 불편을 작은 도구로 풀어내는 일을 좋아합니다. 지난 프로젝트에서는 반복 작업을 줄였습니다.';

const counts = [
  { label: '공백 포함', value: Array.from(sampleText).length },
  { label: '공백 제외', value: sampleText.replace(/\s/g, '').length },
];

/**
 * 글자 수 세기 화면을 카드 크기로 줄여 그린 것. 숫자는 보이는 글을 센 값이다.
 *
 * 카드 높이가 정해져 있어, 카드가 좁으면 글 상자를 넓히고 위로 올려 늘어난 줄이 들어갈
 * 자리를 만든다. 폰뿐 아니라 두 줄로 놓이는 태블릿에서도 좁아지므로 카드 폭으로 나눈다.
 */
export function CharacterCounterPreview() {
  return (
    <div
      role="img"
      aria-label="글자 수 세기 화면"
      className="@container h-full"
    >
      <div className="mx-auto h-full w-[76%] pt-10 @max-[370px]:w-[88%] @max-[370px]:pt-6">
        <div className="h-full rounded-t-2xl bg-background p-4 lg:p-5">
          <p className="min-h-24 rounded-xl border p-3 text-sm leading-relaxed break-keep @max-[370px]:text-[13px] lg:min-h-26 lg:text-[15px]">
            {sampleText}
          </p>
          <dl className="mt-3 grid grid-cols-2 divide-x rounded-xl border bg-muted/30">
            {counts.map(({ label, value }) => (
              <div key={label} className="px-3 py-2">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-xl font-semibold tabular-nums">
                  {value}자
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
