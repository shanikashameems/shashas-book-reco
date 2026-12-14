import gsap from 'gsap';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { READER_QUESTIONS } from '../data/questions';
import type { OptionKey, ReaderAnswers } from '../types/book';

interface QuestionnaireViewProps {
  currentStep: number;
  answers: Partial<ReaderAnswers>;
  onSelectAndAdvance: (questionId: keyof ReaderAnswers, option: OptionKey) => void;
  onJumpToStep: (stepIndex: number) => void;
  onPrevious: () => void;
  onNext: () => void;
  onSubmit: () => void;
  onReturnHome: () => void;
  isSubmitting: boolean;
  errorMessage: string | null;
}

export function QuestionnaireView({
  currentStep,
  answers,
  onSelectAndAdvance,
  onJumpToStep,
  onPrevious,
  onNext,
  onSubmit,
  onReturnHome,
  isSubmitting,
  errorMessage,
}: QuestionnaireViewProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const question = READER_QUESTIONS[currentStep];
  const selectedOption = answers[question.id];
  const isLastStep = currentStep === READER_QUESTIONS.length - 1;
  const progressRatio = (currentStep + 1) / READER_QUESTIONS.length;

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.4, ease: 'power3.out', clearProps: 'transform' }
      );
      gsap.fromTo(
        '.answer-card',
        { y: 8, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.34,
          stagger: 0.035,
          delay: 0.04,
          ease: 'power2.out',
          clearProps: 'transform',
        }
      );
    }, el);

    return () => ctx.revert();
  }, [currentStep]);

  return (
    <main className="relative z-10 flex h-dvh max-h-dvh flex-col justify-between overflow-hidden px-4 py-4 sm:px-10 sm:py-6 lg:px-16">
      {/* Compact Single-Row Top Bar */}
      <header className="mx-auto flex w-full max-w-2xl shrink-0 items-center justify-between gap-4">
        <button
          type="button"
          onClick={onReturnHome}
          className="cursor-pointer text-sm font-semibold tracking-[0.18em] text-[#E5D9C3] uppercase transition-colors hover:text-[#D8B476] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B5F] whitespace-nowrap shrink-0 sm:text-base"
        >
          SHASHA&apos;S BOOK RECO
        </button>

        <div className="font-mono text-xs tabular-nums text-[#B3A38B]">
          {question.indexLabel} / 0{READER_QUESTIONS.length}
        </div>
      </header>

      {/* Single-Screen Question Card */}
      <section className="mx-auto flex w-full max-w-2xl min-h-0 flex-1 flex-col justify-center py-2 sm:py-4">
        {/* Hairline Progress Bar */}
        <div className="mb-3 h-[1.5px] w-full shrink-0 overflow-hidden bg-[#F5EFE4]/12 sm:mb-4">
          <div
            className="h-full w-full origin-left bg-[#C59B5F] transition-transform duration-400 ease-out"
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>

        <div
          ref={cardRef}
          className="rounded-sm border border-[#C59B5F]/22 bg-[#160F0A]/90 p-4 shadow-[0_24px_56px_rgba(0,0,0,0.72)] sm:p-6"
        >
          <p className="text-[11px] font-medium tracking-[0.18em] text-[#C59B5F] uppercase">
            Question {question.indexLabel}
          </p>

          <h2
            className="mt-1.5 text-xl font-semibold leading-snug text-[#F5EFE4] sm:mt-2 sm:text-2xl"
            style={{ textWrap: 'balance' }}
          >
            {question.prompt}
          </h2>

          {/* Five Selectable Answer Cards — Auto-advance on click */}
          <div
            className="mt-4 flex flex-col gap-2 sm:mt-5 sm:gap-2.5"
            role="radiogroup"
            aria-label={question.prompt}
          >
            {question.options.map((opt) => {
              const isSelected = selectedOption === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isSubmitting}
                  onClick={() => onSelectAndAdvance(question.id, opt.key)}
                  className={`answer-card group flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-sm border px-3.5 py-2.5 text-left transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B5F] sm:px-4 sm:py-3 ${
                    isSelected
                      ? 'border-[#C59B5F] bg-[#281B12] shadow-[0_6px_18px_rgba(0,0,0,0.45)]'
                      : 'border-[#F5EFE4]/12 bg-[#1D140E]/80 hover:border-[#C59B5F]/45 hover:bg-[#231811]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center font-mono text-xs font-medium transition-colors ${
                        isSelected
                          ? 'text-[#D8B476]'
                          : 'text-[#8D7E68] group-hover:text-[#C59B5F]'
                      }`}
                    >
                      {opt.key}.
                    </span>
                    <span
                      className={`text-[13px] leading-snug sm:text-[15px] ${
                        isSelected
                          ? 'font-medium text-[#F5EFE4]'
                          : 'text-[#DFD3BE] group-hover:text-[#F5EFE4]'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </div>

                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      isSelected
                        ? 'border-[#C59B5F] bg-[#C59B5F] text-[#140D08]'
                        : 'border-[#F5EFE4]/18 bg-transparent text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="h-2.5 w-2.5 stroke-[2.5]" />
                  </span>
                </button>
              );
            })}
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-3 rounded-sm border border-[#C59B5F]/40 bg-[#2C1612]/90 px-3.5 py-2 text-xs text-[#F5EFE4] sm:text-sm"
            >
              {errorMessage}
            </div>
          )}

          {/* Previous / Next Navigation Bar */}
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-[#F5EFE4]/10 pt-3.5 sm:mt-5 sm:pt-4">
            <button
              type="button"
              onClick={onPrevious}
              disabled={isSubmitting}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs font-medium tracking-[0.14em] text-[#B3A38B] uppercase transition-colors hover:text-[#F5EFE4] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B5F] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{currentStep === 0 ? 'Library' : 'Previous'}</span>
            </button>

            {selectedOption && (
              <button
                type="button"
                onClick={isLastStep ? onSubmit : onNext}
                disabled={isSubmitting}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-sm border border-[#C59B5F]/75 bg-[#C59B5F] px-5 py-1.5 text-xs font-semibold tracking-[0.15em] text-[#140D08] uppercase transition-colors duration-150 hover:bg-[#D8B476] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5EFE4] whitespace-nowrap shrink-0"
              >
                <span>{isLastStep ? 'Reveal My Book' : 'Next'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Compact Interactive Step Indicators */}
      <footer className="mx-auto flex w-full max-w-2xl shrink-0 items-center justify-center gap-1">
        {READER_QUESTIONS.map((q, idx) => {
          const answered = Boolean(answers[q.id]);
          const isCurrent = idx === currentStep;
          const canJump = answered || idx < currentStep;
          return (
            <button
              key={q.id}
              type="button"
              disabled={!canJump && !isCurrent}
              onClick={() => canJump && onJumpToStep(idx)}
              aria-label={`Question ${idx + 1}${isCurrent ? ' (current)' : answered ? ' (answered, click to edit)' : ''}`}
              className={`flex h-6 items-center px-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C59B5F] ${
                canJump ? 'cursor-pointer' : 'cursor-default'
              }`}
            >
              <span
                className={`block h-1.5 transition-all duration-300 ${
                  isCurrent
                    ? 'w-7 bg-[#C59B5F]'
                    : answered
                      ? 'w-3.5 bg-[#C59B5F]/55 hover:bg-[#D8B476]'
                      : 'w-3 bg-[#F5EFE4]/15'
                }`}
              />
            </button>
          );
        })}
      </footer>
    </main>
  );
}
