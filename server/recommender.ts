import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { READER_QUESTIONS } from '../src/data/questions.ts';
import type { BookRecommendation, OptionKey, ReaderAnswers, VerifiedBook } from '../src/types/book.ts';
import { verifyBookInCatalogueFast } from './bookVerifier.ts';
import {
  formatPriorityLibraryPromptList,
  isInPriorityLibrary,
} from './priorityLibrary.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getMaxPagesForSchedule(q6: OptionKey): number {
  if (q6 === 'C' || q6 === 'D') return 150;
  if (q6 === 'B') return 240;
  return 300;
}

function formatReaderProfile(answers: ReaderAnswers): string {
  return READER_QUESTIONS.map((q) => {
    const chosenKey = answers[q.id];
    const chosenOption = q.options.find((o) => o.key === chosenKey);
    return `Q${q.indexLabel} (${q.parameterLabel}): ${chosenOption?.label || chosenKey}`;
  }).join('\n');
}

function getAgeGuidance(q7: OptionKey): string {
  switch (q7) {
    case 'A':
      return 'Reader is 10 to 15 years old: recommend strictly age-appropriate, engaging, accessible books (no explicit adult content or profanity-heavy titles).';
    case 'B':
      return 'Reader is 16 to 20 years old: tailor to late-teen / young-adult sensibilities, relatable voice, and themes.';
    case 'C':
      return 'Reader is 21 to 25 years old: tailor to early-twenties life transitions, identity, ambition, and discovery.';
    case 'D':
      return 'Reader is 26 to 35 years old: tailor to adult growth, career, relationships, and deeper reflection.';
    case 'E':
      return 'Reader is 36 or above: tailor to mature perspective, depth, and resonant fiction or non-fiction.';
  }
}

interface ParsedCandidate {
  title: string;
  author: string;
  whyThisBook: string;
  whatYouMightDiscover: string;
  aNoteForYou: string;
}

const PRIMARY_BUDGET_MS = 1750;
const FALLBACK_BUDGET_MS = 4500;

function isTransientModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|UNAVAILABLE|high demand|overloaded|500|502|504|temporarily|ECONNRESET|ETIMEDOUT|aborted|abort|timeout/i.test(
    msg
  );
}

function formatReadableModelError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY') || raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return raw;
  }
  if (/503|UNAVAILABLE|high demand|aborted|abort|timeout/i.test(raw)) {
    return 'The curator AI is briefly busy. Please click "Reveal My Book" again in a moment.';
  }
  return raw;
}

async function attemptStreamAndVerify(params: {
  ai: GoogleGenAI;
  model: 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen';
  thinkingLevel: ThinkingLevel;
  contents: string;
  systemInstruction: string;
  maxPages: number;
  budgetMs: number;
}): Promise<BookRecommendation> {
  const { ai, model, thinkingLevel, contents, systemInstruction, maxPages, budgetMs } = params;
  const startedAt = Date.now();

  const streamTimeoutMs = model === 'gemini-3.5-flash-lite' ? 8000 : 20000;
  const stream = await ai.models.generateContentStream({
    model,
    contents,
    config: {
      abortSignal: AbortSignal.timeout(streamTimeoutMs),
      thinkingConfig: { thinkingLevel },
      systemInstruction,
    },
  });

  let fullText = '';
  const verificationPromises: Array<Promise<VerifiedBook | null> | null> = [null, null, null];
  const candidateTitles: Array<{ title: string; author: string } | null> = [null, null, null];
  const resolvedBooks: Array<VerifiedBook | null> = [null, null, null];

  const triggerVerificationIfReady = (streamEnded = false) => {
    for (let i = 1; i <= 3; i++) {
      const idx = i - 1;
      if (verificationPromises[idx]) continue;
      const pattern = streamEnded
        ? new RegExp(`^BOOK${i}:\\s*(.+?)\\s*\\|\\s*([^\\n]+)`, 'mi')
        : new RegExp(`^BOOK${i}:\\s*(.+?)\\s*\\|\\s*([^\\n]+)\\r?\\n`, 'mi');
      const match = fullText.match(pattern);
      if (match) {
        const title = match[1].trim();
        const author = match[2].trim();
        if (title && author) {
          candidateTitles[idx] = { title, author };
          const minVerifyMs = model === 'gemini-3.5-flash-lite' ? 1050 : 2200;
          const remaining = Math.max(minVerifyMs, budgetMs - (Date.now() - startedAt));
          const allowPre1990 = isInPriorityLibrary(title);
          verificationPromises[idx] = verifyBookInCatalogueFast(
            title,
            author,
            remaining,
            maxPages,
            allowPre1990
          ).then((book) => {
            resolvedBooks[idx] = book;
            return book;
          });
        }
      }
    }
  };

  for await (const chunk of stream) {
    if (chunk.text) {
      fullText += chunk.text;
      triggerVerificationIfReady(false);

      const primaryNotesComplete =
        /^WHY1:\s*.+\r?\n/mi.test(fullText) &&
        /^(?:DISC|DISCOVERY)1:\s*.+\r?\n/mi.test(fullText) &&
        /^NOTE1:\s*.+\r?\n/mi.test(fullText);
      if (
        primaryNotesComplete &&
        resolvedBooks[0]?.coverUrl &&
        (typeof resolvedBooks[0].pageCount !== 'number' || resolvedBooks[0].pageCount <= maxPages)
      ) {
        break;
      }
    }
  }
  triggerVerificationIfReady(true);

  const candidates: ParsedCandidate[] = [1, 2, 3].map((i) => {
    const idx = i - 1;
    const bookInfo = candidateTitles[idx];
    const whyMatch = fullText.match(new RegExp(`^WHY${i}:\\s*(.+)$`, 'mi'));
    const discMatch = fullText.match(new RegExp(`^(?:DISC|DISCOVERY)${i}:\\s*(.+)$`, 'mi'));
    const noteMatch = fullText.match(new RegExp(`^NOTE${i}:\\s*(.+)$`, 'mi'));
    return {
      title: bookInfo?.title || '',
      author: bookInfo?.author || '',
      whyThisBook:
        whyMatch?.[1]?.trim() ||
        'Chosen for its alignment with your curiosity, reading schedule, and current questions.',
      whatYouMightDiscover:
        discMatch?.[1]?.trim() ||
        'Fresh perspectives and understated insights suited to your pace.',
      aNoteForYou:
        noteMatch?.[1]?.trim() ||
        'May this volume meet you at the exact quiet moment you were ready for it.',
    };
  });

  if (!candidates.some((c) => c.title && c.author)) {
    throw new Error('Could not parse candidate recommendations. Please try again.');
  }

  const alreadyHasPrimaryCover =
    resolvedBooks[0] !== null &&
    resolvedBooks[0].coverUrl !== null &&
    (typeof resolvedBooks[0].pageCount !== 'number' || resolvedBooks[0].pageCount <= maxPages);

  if (!alreadyHasPrimaryCover) {
    const minWaitAfterStream = model === 'gemini-3.5-flash-lite' ? 650 : 1800;
    const remainingBudget = Math.max(minWaitAfterStream, budgetMs - (Date.now() - startedAt));
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          resolve();
        }
      };

      const timer = setTimeout(finish, remainingBudget);

      const active = verificationPromises
        .map((p, idx) => ({ p, idx }))
        .filter((x): x is { p: Promise<VerifiedBook | null>; idx: number } => x.p !== null);

      if (active.length === 0) {
        clearTimeout(timer);
        finish();
        return;
      }

      let settledCount = 0;
      for (const item of active) {
        item.p
          .then((book) => {
            settledCount++;
            if (item.idx === 0 && book && book.coverUrl) {
              clearTimeout(timer);
              finish();
              return;
            }
            if (settledCount >= active.length) {
              clearTimeout(timer);
              finish();
            }
          })
          .catch(() => {
            settledCount++;
            if (settledCount >= active.length) {
              clearTimeout(timer);
              finish();
            }
          });
      }
    });
  }

  // Prefer verified Priority Library books with confirmed pageCount <= maxPages first
  let chosenIdx = resolvedBooks.findIndex(
    (b, idx) =>
      b !== null &&
      b.coverUrl !== null &&
      typeof b.pageCount === 'number' &&
      b.pageCount <= maxPages &&
      isInPriorityLibrary(candidates[idx]?.title || b.title)
  );
  if (chosenIdx === -1) {
    chosenIdx = resolvedBooks.findIndex(
      (b, idx) =>
        b !== null &&
        b.coverUrl !== null &&
        isInPriorityLibrary(candidates[idx]?.title || b.title)
    );
  }
  if (chosenIdx === -1) {
    chosenIdx = resolvedBooks.findIndex(
      (b) =>
        b !== null &&
        b.coverUrl !== null &&
        typeof b.pageCount === 'number' &&
        b.pageCount <= maxPages
    );
  }
  if (chosenIdx === -1) {
    chosenIdx = resolvedBooks.findIndex((b) => b !== null && b.coverUrl !== null);
  }
  if (chosenIdx === -1) {
    chosenIdx = resolvedBooks.findIndex((b) => b !== null);
  }

  if (chosenIdx === -1 || !resolvedBooks[chosenIdx]) {
    throw new Error(
      `We could not verify a matching book under ${maxPages} pages right now. Please try again.`
    );
  }

  const chosenBook = resolvedBooks[chosenIdx]!;
  const chosenNotes = candidates[chosenIdx];

  return {
    book: chosenBook,
    whyThisBook: chosenNotes.whyThisBook,
    whatYouMightDiscover: chosenNotes.whatYouMightDiscover,
    aNoteForYou: chosenNotes.aNoteForYou,
    profileSummary: 'Curated for your current reading season.',
  };
}

export async function generateVerifiedRecommendation(
  answers: ReaderAnswers,
  excludeTitles: string[] = []
): Promise<BookRecommendation> {
  const ai = getGeminiClient();
  const profileText = formatReaderProfile(answers);
  const currentYear = new Date().getFullYear();
  const maxPages = getMaxPagesForSchedule(answers.q6);
  const targetMaxPages = maxPages <= 150 ? 145 : Math.max(150, maxPages - 20);
  const ageGuidance = getAgeGuidance(answers.q7);
  const priorityListText = formatPriorityLibraryPromptList(excludeTitles);
  const exclusionNote =
    excludeTitles.length > 0 ? `\nExclude: ${excludeTitles.join(', ')}.` : '';

  const contents = `Reader Profile:\n${profileText}${exclusionNote}\n\nSHASHA'S PRIORITY MAIN LIBRARY (pick from this list FIRST whenever a title genuinely fits their profile, age, and <= ${maxPages} pages limit; ONLY go outside this list if none of these books suit the reader):\n${priorityListText}\n\nOutput 3 ranked book matches strictly <= ${maxPages} pages (aim under ${targetMaxPages} pages), suited to their age group, in this exact tagged format:
BOOK1: Title | Author
WHY1: 1-2 crisp sentences why Book 1 fits their 7 answers.
DISC1: 1-2 crisp sentences what they might discover in Book 1.
NOTE1: 1 warm personal sentence for their current life phase.
BOOK2: Title | Author
WHY2: 1 short sentence why Book 2 fits.
DISC2: 1 short sentence what they might discover in Book 2.
NOTE2: 1 warm sentence.
BOOK3: Title | Author
WHY3: 1 short sentence why Book 3 fits.
DISC3: 1 short sentence what they might discover in Book 3.
NOTE3: 1 warm sentence.`;

  const systemInstruction = `You are Shasha's private librarian. Synthesize all 7 answers holistically (curiosity, life phase, outcome, reading experience, depth, reading schedule, and age group).
HARD RULES:
1. PRIORITY LIBRARY FIRST: Always prioritize recommending books from Shasha's Priority Main Library list provided in the prompt. Only recommend a book outside that list if NO book on the list fits the reader's answers, age group, and page limit (in which case pick a popular, trending book published 1990-${currentYear}).
2. ${ageGuidance}
3. Strictly <= ${maxPages} pages (do NOT pick 350+ page books like Thinking Fast and Slow, Shoe Dog, Sapiens, The Snowball, or 48 Laws of Power when <= 300 pages is required; if weekend/short-moment reader <= 150 pages, ONLY pick truly short books <= 150 pages such as The Little Prince, The Prophet, The Stranger, or The Art of War — or a popular 1990-${currentYear} book strictly <= 150 pages if none of those match their answers/age).
4. Use exact published book title and primary author.
5. Output ONLY the exact 12 tagged lines (BOOK1..3, WHY1..3, DISC1..3, NOTE1..3) with no markdown or extra text.`;

  const attempts: Array<{
    model: 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen';
    thinkingLevel: ThinkingLevel;
    budgetMs: number;
    delayMs: number;
  }> = [
    {
      model: 'gemini-3.5-flash-lite',
      thinkingLevel: ThinkingLevel.MINIMAL,
      budgetMs: PRIMARY_BUDGET_MS,
      delayMs: 0,
    },
    {
      model: 'gemini-4-hydrogen',
      thinkingLevel: ThinkingLevel.LOW,
      budgetMs: FALLBACK_BUDGET_MS,
      delayMs: 120,
    },
  ];

  let lastError: unknown;
  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    if (attempt.delayMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayMs));
    }
    try {
      return await attemptStreamAndVerify({
        ai,
        model: attempt.model,
        thinkingLevel: attempt.thinkingLevel,
        contents,
        systemInstruction,
        maxPages,
        budgetMs: attempt.budgetMs,
      });
    } catch (err) {
      lastError = err;
      if (!isTransientModelError(err) && i === 0) {
        // Retry once on fallback model only if transient upstream failure; otherwise rethrow unless last attempt
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('GEMINI_API_KEY') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
          throw err;
        }
      }
    }
  }

  throw new Error(formatReadableModelError(lastError));
}
