import { useCallback, useEffect, useRef, useState } from 'react';
import { LandingView } from './components/LandingView';
import { LibraryCanvas } from './components/LibraryCanvas';
import { LoadingView } from './components/LoadingView';
import { QuestionnaireView } from './components/QuestionnaireView';
import { ResultView } from './components/ResultView';
import type { SceneStage } from './three/LibraryScene';
import type { BookRecommendation, OptionKey, ReaderAnswers } from './types/book';

const TOTAL_QUESTIONS = 7;

export default function App() {
  const [stage, setStage] = useState<SceneStage>('landing');
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<ReaderAnswers>>({});
  const [recommendation, setRecommendation] = useState<BookRecommendation | null>(null);
  const [excludeTitles, setExcludeTitles] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const advanceTimerRef = useRef<number | null>(null);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearAdvanceTimer, [clearAdvanceTimer]);

  const handleStart = useCallback(() => {
    clearAdvanceTimer();
    setErrorMessage(null);
    setCurrentStep(0);
    setStage('question');
  }, [clearAdvanceTimer]);

  const handleReturnHome = useCallback(() => {
    clearAdvanceTimer();
    setErrorMessage(null);
    setStage('landing');
  }, [clearAdvanceTimer]);

  const submitAnswers = useCallback(
    async (completeAnswers: ReaderAnswers) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setErrorMessage(null);
      setStage('loading');

      try {
        const response = await fetch('/api/recommend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers: completeAnswers,
            excludeTitles,
          }),
        });

        const data = (await response.json()) as BookRecommendation & { error?: string };

        if (!response.ok || !data.book) {
          throw new Error(
            data.error || 'We could not find a verified match right now. Please try again.'
          );
        }

        setRecommendation(data);
        setExcludeTitles((prev) => [...prev, data.book.title]);
        setStage('result');
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'A connection issue occurred while consulting the library.';
        setErrorMessage(message);
        setStage('question');
      } finally {
        inFlightRef.current = false;
      }
    },
    [excludeTitles]
  );

  const handleSelectAndAdvance = useCallback(
    (questionId: keyof ReaderAnswers, option: OptionKey) => {
      if (inFlightRef.current) return;
      clearAdvanceTimer();
      setErrorMessage(null);

      const updatedAnswers: Partial<ReaderAnswers> = {
        ...answers,
        [questionId]: option,
      };
      setAnswers(updatedAnswers);

      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null;
        if (currentStep < TOTAL_QUESTIONS - 1) {
          setCurrentStep((prev) => Math.min(TOTAL_QUESTIONS - 1, prev + 1));
        } else if (
          updatedAnswers.q1 &&
          updatedAnswers.q2 &&
          updatedAnswers.q3 &&
          updatedAnswers.q4 &&
          updatedAnswers.q5 &&
          updatedAnswers.q6 &&
          updatedAnswers.q7
        ) {
          void submitAnswers(updatedAnswers as ReaderAnswers);
        }
      }, 180);
    },
    [answers, clearAdvanceTimer, currentStep, submitAnswers]
  );

  const handlePrevious = useCallback(() => {
    clearAdvanceTimer();
    setErrorMessage(null);
    if (currentStep === 0) {
      setStage('landing');
    } else {
      setCurrentStep((prev) => Math.max(0, prev - 1));
    }
  }, [clearAdvanceTimer, currentStep]);

  const handleNext = useCallback(() => {
    clearAdvanceTimer();
    setErrorMessage(null);
    setCurrentStep((prev) => Math.min(TOTAL_QUESTIONS - 1, prev + 1));
  }, [clearAdvanceTimer]);

  const handleJumpToStep = useCallback(
    (stepIndex: number) => {
      clearAdvanceTimer();
      setErrorMessage(null);
      setCurrentStep(Math.max(0, Math.min(TOTAL_QUESTIONS - 1, stepIndex)));
    },
    [clearAdvanceTimer]
  );

  const handleSubmit = useCallback(() => {
    if (
      !answers.q1 ||
      !answers.q2 ||
      !answers.q3 ||
      !answers.q4 ||
      !answers.q5 ||
      !answers.q6 ||
      !answers.q7
    ) {
      setErrorMessage('Please select an answer for all seven questions.');
      return;
    }
    void submitAnswers(answers as ReaderAnswers);
  }, [answers, submitAnswers]);

  const handleDiscoverAnother = useCallback(() => {
    clearAdvanceTimer();
    setErrorMessage(null);
    setAnswers({});
    setCurrentStep(0);
    setRecommendation(null);
    setStage('question');
  }, [clearAdvanceTimer]);

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#110b07] text-[#F5EFE4]">
      <LibraryCanvas
        stage={stage}
        questionIndex={currentStep}
        revealedBook={recommendation?.book || null}
      />

      {stage === 'landing' && <LandingView onStart={handleStart} />}

      {stage === 'question' && (
        <QuestionnaireView
          currentStep={currentStep}
          answers={answers}
          onSelectAndAdvance={handleSelectAndAdvance}
          onJumpToStep={handleJumpToStep}
          onPrevious={handlePrevious}
          onNext={handleNext}
          onSubmit={handleSubmit}
          onReturnHome={handleReturnHome}
          isSubmitting={inFlightRef.current}
          errorMessage={errorMessage}
        />
      )}

      {stage === 'loading' && <LoadingView />}

      {stage === 'result' && recommendation && (
        <ResultView
          recommendation={recommendation}
          onDiscoverAnother={handleDiscoverAnother}
        />
      )}
    </div>
  );
}
