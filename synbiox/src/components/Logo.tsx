export function Logo({ size = 28, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
        <rect width="64" height="64" rx="14" fill="#101A30" stroke="#22304f" />
        <path d="M20 12c0 14 24 14 24 20s-24 6-24 20" fill="none" stroke="#00D5FF" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M44 12c0 14-24 14-24 20s24 6 24 20" fill="none" stroke="#865DFF" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="32" cy="32" r="4" fill="#F4F7FC" />
      </svg>
      {withText && (
        <span className="text-[17px] tracking-tight text-white font-medium">
          SynBio<span className="text-cyan">X</span>
        </span>
      )}
    </span>
  );
}
