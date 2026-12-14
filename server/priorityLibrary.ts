export interface PriorityBookEntry {
  title: string;
  author: string;
}

// Deduplicated curated priority library provided by Shasha
export const PRIORITY_LIBRARY: PriorityBookEntry[] = [
  { title: 'Shoe Dog', author: 'Phil Knight' },
  { title: 'The Psychology of Money', author: 'Morgan Housel' },
  { title: 'The Art of Spending Money', author: 'Morgan Housel' },
  { title: 'The Diary of a CEO', author: 'Steven Bartlett' },
  { title: 'The 5 AM Club', author: 'Robin Sharma' },
  { title: 'The Monk Who Sold His Ferrari', author: 'Robin Sharma' },
  { title: 'Who Will Cry When You Die?', author: 'Robin Sharma' },
  { title: 'The Leader Who Had No Title', author: 'Robin Sharma' },
  { title: 'The Greatness Guide', author: 'Robin Sharma' },
  { title: 'The Everyday Hero Manifesto', author: 'Robin Sharma' },
  { title: 'Tuesdays with Morrie', author: 'Mitch Albom' },
  { title: 'The Five People You Meet in Heaven', author: 'Mitch Albom' },
  { title: 'For One More Day', author: 'Mitch Albom' },
  { title: 'Have a Little Faith', author: 'Mitch Albom' },
  { title: 'The Time Keeper', author: 'Mitch Albom' },
  { title: "Man's Search for Meaning", author: 'Viktor E. Frankl' },
  { title: 'Atomic Habits', author: 'James Clear' },
  { title: 'Deep Work', author: 'Cal Newport' },
  { title: 'The 7 Habits of Highly Effective People', author: 'Stephen R. Covey' },
  { title: 'Think and Grow Rich', author: 'Napoleon Hill' },
  { title: 'How to Win Friends and Influence People', author: 'Dale Carnegie' },
  { title: 'The Lean Startup', author: 'Eric Ries' },
  { title: 'Zero to One', author: 'Peter Thiel' },
  { title: 'Good to Great', author: 'Jim Collins' },
  { title: 'Start with Why', author: 'Simon Sinek' },
  { title: 'The Hard Thing About Hard Things', author: 'Ben Horowitz' },
  { title: 'Principles', author: 'Ray Dalio' },
  { title: 'The Intelligent Investor', author: 'Benjamin Graham' },
  { title: 'Rich Dad Poor Dad', author: 'Robert T. Kiyosaki' },
  { title: 'The Millionaire Next Door', author: 'Thomas J. Stanley' },
  { title: 'The Almanack of Naval Ravikant', author: 'Eric Jorgenson' },
  { title: 'The Essays of Warren Buffett', author: 'Warren Buffett' },
  { title: 'The Snowball', author: 'Alice Schroeder' },
  { title: 'Thinking, Fast and Slow', author: 'Daniel Kahneman' },
  { title: 'Influence', author: 'Robert B. Cialdini' },
  { title: 'The Laws of Human Nature', author: 'Robert Greene' },
  { title: 'The 48 Laws of Power', author: 'Robert Greene' },
  { title: 'Mastery', author: 'Robert Greene' },
  { title: 'The Art of Seduction', author: 'Robert Greene' },
  { title: 'The 33 Strategies of War', author: 'Robert Greene' },
  { title: 'Surrounded by Idiots', author: 'Thomas Erikson' },
  { title: 'Emotional Intelligence', author: 'Daniel Goleman' },
  { title: 'Mindset', author: 'Carol S. Dweck' },
  { title: 'Grit', author: 'Angela Duckworth' },
  { title: 'The Power of Habit', author: 'Charles Duhigg' },
  { title: 'Essentialism', author: 'Greg McKeown' },
  { title: 'The One Thing', author: 'Gary Keller' },
  { title: 'The Compound Effect', author: 'Darren Hardy' },
  { title: "Can't Hurt Me", author: 'David Goggins' },
  { title: 'Never Finished', author: 'David Goggins' },
  { title: 'The Subtle Art of Not Giving a F*ck', author: 'Mark Manson' },
  { title: 'Everything Is F*cked', author: 'Mark Manson' },
  { title: 'The Courage to Be Disliked', author: 'Ichiro Kishimi' },
  { title: 'The Mountain Is You', author: 'Brianna Wiest' },
  { title: 'The Gifts of Imperfection', author: 'Brené Brown' },
  { title: 'Dare to Lead', author: 'Brené Brown' },
  { title: 'The Culture Code', author: 'Daniel Coyle' },
  { title: 'Leaders Eat Last', author: 'Simon Sinek' },
  { title: 'The Infinite Game', author: 'Simon Sinek' },
  { title: 'Radical Candor', author: 'Kim Scott' },
  { title: 'Measure What Matters', author: 'John Doerr' },
  { title: 'The Five Dysfunctions of a Team', author: 'Patrick Lencioni' },
  { title: 'The E-Myth Revisited', author: 'Michael E. Gerber' },
  { title: 'Rework', author: 'Jason Fried' },
  { title: 'Built to Last', author: 'Jim Collins' },
  { title: "The Innovator's Dilemma", author: 'Clayton M. Christensen' },
  { title: 'Crossing the Chasm', author: 'Geoffrey A. Moore' },
  { title: 'Blue Ocean Strategy', author: 'W. Chan Kim' },
  { title: 'The Personal MBA', author: 'Josh Kaufman' },
  { title: 'Never Split the Difference', author: 'Chris Voss' },
  { title: 'The Art of War', author: 'Sun Tzu' },
  { title: 'Meditations', author: 'Marcus Aurelius' },
  { title: 'Letters from a Stoic', author: 'Seneca' },
  { title: 'The Obstacle Is the Way', author: 'Ryan Holiday' },
  { title: 'Ego Is the Enemy', author: 'Ryan Holiday' },
  { title: 'Stillness Is the Key', author: 'Ryan Holiday' },
  { title: 'The Alchemist', author: 'Paulo Coelho' },
  { title: 'Siddhartha', author: 'Hermann Hesse' },
  { title: 'The Prophet', author: 'Kahlil Gibran' },
  { title: 'The Midnight Library', author: 'Matt Haig' },
  { title: 'The Little Prince', author: 'Antoine de Saint-Exupéry' },
  { title: 'The Kite Runner', author: 'Khaled Hosseini' },
  { title: 'A Thousand Splendid Suns', author: 'Khaled Hosseini' },
  { title: 'The Book Thief', author: 'Markus Zusak' },
  { title: 'The Great Gatsby', author: 'F. Scott Fitzgerald' },
  { title: '1984', author: 'George Orwell' },
  { title: 'Brave New World', author: 'Aldous Huxley' },
  { title: 'The Stranger', author: 'Albert Camus' },
  { title: 'Crime and Punishment', author: 'Fyodor Dostoevsky' },
  { title: 'The Picture of Dorian Gray', author: 'Oscar Wilde' },
  { title: 'Sapiens', author: 'Yuval Noah Harari' },
  { title: 'Homo Deus', author: 'Yuval Noah Harari' },
  { title: 'Factfulness', author: 'Hans Rosling' },
  { title: 'The Black Swan', author: 'Nassim Nicholas Taleb' },
  { title: 'Outliers', author: 'Malcolm Gladwell' },
  { title: 'The Tipping Point', author: 'Malcolm Gladwell' },
  { title: 'The Design of Everyday Things', author: 'Don Norman' },
  { title: 'The Everything Store', author: 'Brad Stone' },
];

function normalizeForLookup(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const PRIORITY_TITLE_SET = new Set(PRIORITY_LIBRARY.map((b) => normalizeForLookup(b.title)));

export function isInPriorityLibrary(title: string): boolean {
  const norm = normalizeForLookup(title);
  if (PRIORITY_TITLE_SET.has(norm)) return true;
  for (const entry of PRIORITY_TITLE_SET) {
    if (norm.includes(entry) || entry.includes(norm)) return true;
  }
  return false;
}

export function formatPriorityLibraryPromptList(excludeTitles: string[] = []): string {
  const excluded = new Set(excludeTitles.map(normalizeForLookup));
  return PRIORITY_LIBRARY.filter((b) => !excluded.has(normalizeForLookup(b.title)))
    .map((b) => `${b.title} — ${b.author}`)
    .join('\n');
}
