/** A loose double pen stroke under a title. Stretches to the title's width. */
export function ScribbleUnderline({ className }: { className?: string }) {
  return (
    <svg
      className={className ? `scribble-underline ${className}` : 'scribble-underline'}
      viewBox="0 0 200 14"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3 7.5C30 4.5 62 9 95 6.8S160 4 197 6.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M14 11.2C48 8.6 90 12.4 128 10.1S176 9 190 9.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.7"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
