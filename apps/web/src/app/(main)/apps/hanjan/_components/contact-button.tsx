type Props = {
  email: string;
};

/** 지원 주소로도 쓰는 페이지라 첫 화면에서 바로 문의할 수 있게 한다. */
export function ContactButton({ email }: Props) {
  return (
    <a
      href={`mailto:${email}`}
      className="inline-flex h-13 flex-none items-center justify-center rounded-full bg-hanjan-amber px-6.5 text-base font-semibold whitespace-nowrap text-hanjan-on-amber transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-hanjan-fg"
    >
      메일로 문의하기
    </a>
  );
}
