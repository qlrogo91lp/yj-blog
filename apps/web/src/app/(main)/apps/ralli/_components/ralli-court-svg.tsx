type Props = {
  className?: string;
};

export function RalliCourtSvg({ className }: Props) {
  return (
    <svg viewBox="0 0 800 600" aria-hidden="true" className={className}>
      <g fill="none" stroke="rgba(200,255,61,0.34)" strokeWidth="1.6">
        <path d="M120 560 L680 560 L560 200 L240 200 Z" />
        <path d="M170 420 L630 420" />
        <path d="M255 310 L545 310" />
        <path d="M400 200 L400 560" />
      </g>
      <path
        d="M185 200 L615 200"
        stroke="rgba(242,245,240,0.3)"
        strokeWidth="2.5"
        strokeDasharray="4 7"
      />
    </svg>
  );
}
