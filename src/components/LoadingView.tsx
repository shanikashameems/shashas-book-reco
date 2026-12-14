import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';

const LOADING_PHRASES = [
  'Searching the shelves...',
  'Finding the right story...',
  'Verifying the edition...',
  'Almost there...',
];

export function LoadingView() {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const textRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % LOADING_PHRASES.length);
    }, 2200);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    gsap.fromTo(
      el,
      { opacity: 0, y: 6 },
      { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out' }
    );
  }, [phraseIndex]);

  return (
    <main
      className="pointer-events-none relative z-10 flex min-h-screen flex-col items-center justify-between px-6 py-10"
      aria-live="polite"
    >
      <header>
        <span className="text-sm font-semibold tracking-[0.18em] text-[#E5D9C3]/80 uppercase sm:text-base">
          SHASHA&apos;S BOOK RECO
        </span>
      </header>

      {/* Center stays open for the 3D HeroBook opening & turning pages */}
      <div className="h-44" aria-hidden="true" />

      <div className="mb-8 flex flex-col items-center text-center">
        <p
          ref={textRef}
          className="text-xl font-medium tracking-wide text-[#F5EFE4] sm:text-2xl"
        >
          {LOADING_PHRASES[phraseIndex]}
        </p>
        <div className="mt-4 h-[1px] w-24 bg-[#C59B5F]/45" />
      </div>
    </main>
  );
}
