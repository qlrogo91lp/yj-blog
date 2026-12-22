const sampleText =
  '저는 사용자의 불편을 작은 도구로 풀어내는 일을 좋아합니다. 지난 프로젝트에서는 반복 작업을 줄였습니다.';

const counts = [
  { label: '공백 포함', value: Array.from(sampleText).length },
  { label: '공백 제외', value: sampleText.replace(/\s/g, '').length },
];

/** 글자 수 세기 화면을 카드 크기로 줄여 그린 것. 숫자는 보이는 글을 센 값이다. */
export function CharacterCounterPreview() {
  return (
    <div
      role="img"
      aria-label="글자 수 세기 화면"
      className="mx-auto h-full w-[76%] pt-10"
    >
      <div className="h-full rounded-t-2xl bg-background p-4 lg:p-5">
        <p className="h-24 rounded-xl border p-3 text-sm leading-relaxed break-keep lg:h-26 lg:text-[15px]">
          {sampleText}
        </p>
        <dl className="mt-3 grid grid-cols-2 divide-x rounded-xl border bg-muted/30">
          {counts.map(({ label, value }) => (
            <div key={label} className="px-3 py-2">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{value}자</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
