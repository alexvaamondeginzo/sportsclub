/** Volcano's mark: a volcano with a magma spark. Decorative (aria-hidden). */
export function VolcanoIcon({ className, size = 24 }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden className={className} fill="none">
      <path d="M3 27 12.2 12.5a2 2 0 0 1 1.7-.9h4.2a2 2 0 0 1 1.7.9L29 27Z" fill="currentColor" opacity=".9" />
      <path d="M12.6 12.2 15 16l1-2 1 2 2.4-3.8" stroke="#ff6a1a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 9.5c-.4-2.2.6-3.6 2-4.8M13.2 8.6c-1.2-1.5-1.3-3-.6-4.6M19.6 9c1-1 2.4-1.4 3.9-1.2" stroke="#ff6a1a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
