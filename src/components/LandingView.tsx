import gsap from 'gsap';
import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface LandingViewProps {
  onStart: () => void;
}

export function LandingView({ onStart }: LandingViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.landing-reveal',
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.05,
          stagger: 0.14,
          ease: 'power3.out',
          clearProps: 'transform',
        }
      );
    }, el);

    return () => ctx.revert();
  }, []);

  const handleBtnMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const btn = btnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -8;
    const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
    btn.style.transform = `perspective(600px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-2px)`;
  };

  const handleBtnLeave = () => {
    const btn = btnRef.current;
    if (!btn) return;
    btn.style.transform = 'perspective(600px) rotateX(0deg) rotateY(0deg) translateY(0px)';
  };

  return (
    <main
      ref={containerRef}
      className="relative z-10 flex min-h-screen flex-col justify-between px-6 py-8 sm:px-12 sm:py-10 lg:px-16"
    >
      {/* Minimal single-line wordmark */}
      <header className="landing-reveal flex items-center justify-between">
        <span className="text-base font-semibold tracking-[0.18em] text-[#E5D9C3] uppercase whitespace-nowrap shrink-0 sm:text-lg">
          SHASHA&apos;S BOOK RECO
        </span>
      </header>

      {/* Editorial Hero Focal Anchor */}
      <section className="mx-auto my-auto flex max-w-3xl flex-col items-center py-12 text-center">
        <h1
          className="landing-reveal text-4xl font-semibold leading-[1.1] tracking-tight text-[#F5EFE4] sm:text-6xl lg:text-[4rem]"
          style={{ textWrap: 'balance' }}
        >
          Some books find you at the right time.
        </h1>

        <p className="landing-reveal mt-6 max-w-xl text-base leading-relaxed text-[#D8CBB6] sm:text-lg">
          Answer seven questions. Discover the book that belongs on your shelf.
        </p>

        <div className="landing-reveal mt-10">
          <button
            ref={btnRef}
            type="button"
            onClick={onStart}
            onPointerMove={handleBtnMove}
            onPointerLeave={handleBtnLeave}
            className="group inline-flex min-h-[52px] cursor-pointer items-center gap-3.5 rounded-sm border border-[#C59B5F]/65 bg-[#1B120C]/92 px-8 py-3.5 text-sm font-medium tracking-[0.16em] text-[#F5EFE4] uppercase shadow-[0_18px_40px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(216,180,118,0.22)] transition-[border-color,background-color,box-shadow,transform] duration-200 ease-out hover:border-[#D8B476] hover:bg-[#241810] hover:shadow-[0_22px_48px_rgba(0,0,0,0.75),0_0_24px_rgba(197,155,95,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B5F] whitespace-nowrap shrink-0"
          >
            <span>FIND MY BOOK</span>
            <ArrowRight
              className="h-4 w-4 text-[#C59B5F] transition-transform duration-200 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>

      <div aria-hidden="true" />
    </main>
  );
}
