import gsap from 'gsap';
import { BookOpen, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { BookRecommendation } from '../types/book';

interface ResultViewProps {
  recommendation: BookRecommendation;
  onDiscoverAnother: () => void;
}

export function ResultView({
  recommendation,
  onDiscoverAnother,
}: ResultViewProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);

  const { book, whyThisBook, whatYouMightDiscover, aNoteForYou } = recommendation;
  const authorLine = book.authors.join(', ');
  const genreLine =
    book.categories.length > 0 ? book.categories.slice(0, 3).join(' · ') : 'Curated Edition';

  useEffect(() => {
    setCoverFailed(false);
  }, [book.title, book.proxiedCoverUrl]);

  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { y: 20, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.7,
          delay: 0.75,
          ease: 'power3.out',
          clearProps: 'transform',
        }
      );
    }, el);

    return () => ctx.revert();
  }, [recommendation]);

  return (
    <main className="relative z-10 flex min-h-screen flex-col justify-between px-5 py-6 sm:px-10 sm:py-8 lg:px-14">
      {/* Minimal Header */}
      <header className="flex items-center">
        <span className="text-sm font-semibold tracking-[0.18em] text-[#E5D9C3] uppercase whitespace-nowrap shrink-0 sm:text-base">
          SHASHA&apos;S BOOK RECO
        </span>
      </header>

      {/* Editorial Showcase Split: Left open for 3D Book, Right holds Editorial Dossier */}
      <section className="mx-auto my-auto grid w-full max-w-7xl grid-cols-1 items-center gap-6 py-4 lg:grid-cols-12 lg:gap-10">
        {/* 3D Book Showcase Space (pointer-events-none so user can rotate the 3D book directly) */}
        <div
          className="pointer-events-none min-h-[38vh] lg:col-span-5 lg:min-h-[68vh]"
          aria-hidden="true"
        />

        {/* Right Editorial Recommendation Dossier */}
        <div
          ref={panelRef}
          className="lg:col-span-7 rounded-sm border border-[#C59B5F]/24 bg-[#150E0A]/92 p-6 shadow-[0_32px_72px_rgba(0,0,0,0.8)] sm:p-9 lg:p-10"
        >
          {/* 01-03: Book Cover Thumbnail + Title, Author & Genre */}
          <div className="flex flex-col gap-5 border-b border-[#F5EFE4]/12 pb-6 sm:flex-row sm:items-start sm:gap-6">
            {/* Verified Cover Frame */}
            <div className="w-24 shrink-0 overflow-hidden rounded-sm border border-[#C59B5F]/30 bg-[#21150E] shadow-[0_12px_28px_rgba(0,0,0,0.65)] sm:w-28">
              {book.proxiedCoverUrl && !coverFailed ? (
                <img
                  src={book.proxiedCoverUrl}
                  alt={`Cover of ${book.title} by ${authorLine}`}
                  referrerPolicy="no-referrer"
                  onError={() => setCoverFailed(true)}
                  className="aspect-[2/3] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[2/3] w-full flex-col items-center justify-between bg-[#241710] p-2.5 text-center">
                  <span className="text-[9px] tracking-[0.16em] text-[#C59B5F] uppercase">
                    Edition
                  </span>
                  <BookOpen className="h-5 w-5 text-[#C59B5F]/70" aria-hidden="true" />
                  <span className="line-clamp-2 text-[11px] font-medium leading-tight text-[#E5D9C3]">
                    {book.title}
                  </span>
                </div>
              )}
            </div>

            {/* Title, Author, Unboxed Genre & Edition Metadata */}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium tracking-[0.16em] text-[#C59B5F] uppercase">
                {genreLine}
              </p>

              <h1
                className="mt-2 text-2xl font-semibold leading-[1.15] text-[#F5EFE4] sm:text-3xl lg:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                {book.title}
              </h1>

              <p className="mt-2 text-base font-medium text-[#D8B476] sm:text-lg">
                by {authorLine}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#9E8F78] tabular-nums">
                {book.publishedDate && <span>{book.publishedDate}</span>}
                {book.pageCount ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{book.pageCount} pages</span>
                  </>
                ) : null}
                {book.isbn ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">ISBN {book.isbn}</span>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          {/* 04. WHY THIS BOOK? */}
          <div className="mt-6 space-y-5">
            <div>
              <h2 className="text-xs font-semibold tracking-[0.18em] text-[#C59B5F] uppercase">
                WHY THIS BOOK?
              </h2>
              <p className="mt-2 text-sm leading-[1.7] text-[#EDE3D2] sm:text-[15px]">
                {whyThisBook}
              </p>
            </div>

            {/* 05. WHAT YOU MIGHT DISCOVER */}
            <div className="border-t border-[#F5EFE4]/8 pt-5">
              <h2 className="text-xs font-semibold tracking-[0.18em] text-[#C59B5F] uppercase">
                WHAT YOU MIGHT DISCOVER
              </h2>
              <p className="mt-2 text-sm leading-[1.7] text-[#DFD3BE] sm:text-[15px]">
                {whatYouMightDiscover}
              </p>
            </div>

            {/* 06. A NOTE FOR YOU */}
            <div className="border-t border-[#F5EFE4]/8 pt-5">
              <h2 className="text-xs font-semibold tracking-[0.18em] text-[#C59B5F] uppercase">
                A NOTE FOR YOU
              </h2>
              <p className="mt-2 text-base font-medium leading-relaxed text-[#F5EFE4] sm:text-lg">
                &ldquo;{aNoteForYou}&rdquo;
              </p>
            </div>
          </div>

          {/* Single Primary Action */}
          <div className="mt-8 border-t border-[#F5EFE4]/12 pt-6">
            <button
              type="button"
              onClick={onDiscoverAnother}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-sm border border-[#C59B5F]/75 bg-[#C59B5F] px-7 py-3 text-xs font-semibold tracking-[0.16em] text-[#140D08] uppercase transition-colors duration-200 hover:bg-[#D8B476] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5EFE4] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>DISCOVER ANOTHER BOOK</span>
            </button>
          </div>
        </div>
      </section>

      <div aria-hidden="true" />
    </main>
  );
}
