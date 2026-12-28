/** A poltrona de quem escuta, vista de frente. O corpo segue a cor do texto ao redor. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      <path d="M10 34v3M30 34v3" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <rect x="9" y="4" width="22" height="22" rx="8" fill="var(--now)" />
      <path
        d="M3 20a4.5 4.5 0 0 1 9 0v4h16v-4a4.5 4.5 0 0 1 9 0v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"
        fill="currentColor"
      />
    </svg>
  );
}
