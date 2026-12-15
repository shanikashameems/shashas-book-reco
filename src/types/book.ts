export type OptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export interface QuestionOption {
  key: OptionKey;
  label: string;
}

export interface QuestionItem {
  id: 'q1' | 'q2' | 'q3' | 'q4' | 'q5' | 'q6' | 'q7';
  indexLabel: string;
  parameterLabel: string;
  weight: number;
  prompt: string;
  options: QuestionOption[];
}

export type ReaderAnswers = Record<'q1' | 'q2' | 'q3' | 'q4' | 'q5' | 'q6' | 'q7', OptionKey>;

export interface VerifiedBook {
  title: string;
  subtitle?: string;
  authors: string[];
  publishedDate: string;
  publisher?: string;
  pageCount?: number;
  categories: string[];
  description: string;
  isbn?: string;
  coverUrl: string | null;
  proxiedCoverUrl: string | null;
  source: 'google_books' | 'open_library' | 'apple_books' | 'hybrid';
  infoLink?: string;
}

export interface BookRecommendation {
  book: VerifiedBook;
  whyThisBook: string;
  whatYouMightDiscover: string;
  aNoteForYou: string;
  profileSummary: string;
}
