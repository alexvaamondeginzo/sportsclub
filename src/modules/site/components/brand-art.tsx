function Crest({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 44 52" className={className}>
      <path d="M22 2 L41 9 V26 C41 38 32 46 22 50 C12 46 3 38 3 26 V9 Z" fill="currentColor" />
    </svg>
  );
}

/** Background for clubs without a cover photo: light from the brand colour, fine lines, the crest shape and grain. */
export function BrandArt({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`site-art site-grain absolute inset-0 overflow-hidden ${className}`}>
      <Crest className="absolute top-[8%] right-[-6%] h-[120%] text-white opacity-[0.06]" />
    </div>
  );
}

