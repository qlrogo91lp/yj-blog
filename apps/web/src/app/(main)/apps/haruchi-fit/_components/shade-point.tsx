type Props = {
  label: string;
};

/** 항목 목록의 첫 줄. 4단계 색을 함께 보여 준다. */
export function ShadePoint({ label }: Props) {
  return (
    <li className="flex items-center gap-2.5 lg:gap-3.5">
      <span aria-hidden="true" className="flex gap-1.25">
        <span className="size-5 rounded-[22%] bg-haruchi-shade-1 lg:size-6" />
        <span className="size-5 rounded-[22%] bg-haruchi-shade-2 lg:size-6" />
        <span className="size-5 rounded-[22%] bg-haruchi-shade-3 lg:size-6" />
        <span className="size-5 rounded-[22%] bg-haruchi-shade-4 lg:size-6" />
      </span>
      {label}
    </li>
  );
}
