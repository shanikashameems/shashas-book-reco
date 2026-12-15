import type { VerifiedBook } from '../src/types/book.ts';

const ALLOWED_COVER_HOSTS = new Set([
  'books.google.com',
  'books.googleusercontent.com',
  'covers.openlibrary.org',
  'lh3.googleusercontent.com',
  'is1-ssl.mzstatic.com',
  'is2-ssl.mzstatic.com',
  'is3-ssl.mzstatic.com',
  'is4-ssl.mzstatic.com',
  'is5-ssl.mzstatic.com',
]);

const MIN_YEAR = 1990;
const MAX_YEAR = new Date().getFullYear();
const MAX_PAGES = 300;

const verifiedCache = new Map<string, { book: VerifiedBook | null; ts: number }>();
const canonicalCache = new Map<string, { book: VerifiedBook; ts: number }>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 12;
let googleRateLimitedUntil = 0;

export function isAllowedCoverUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && ALLOWED_COVER_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const DERIVATIVE_EDITION_PATTERN =
  /\b(activity pack|study guide|summary|workbook|sparknotes|cliffnotes|teacher'?s guide|lesson plans|omnibus|box\s*set|boxed\s*set|collection\s*set|books?\s*collection|\d+\s*books?\b|bundle|trilogy|complete\s*series|coloring book|board book|a day with)\b/i;

function titlesMatch(expectedTitle: string, candidateTitle: string): boolean {
  if (
    DERIVATIVE_EDITION_PATTERN.test(candidateTitle) &&
    !DERIVATIVE_EDITION_PATTERN.test(expectedTitle)
  ) {
    return false;
  }
  if (
    (!expectedTitle.includes(' - ') &&
      candidateTitle.includes(' - ') &&
      candidateTitle.length > expectedTitle.length * 2.1) ||
    (!expectedTitle.includes(',') &&
      candidateTitle.includes(',') &&
      candidateTitle.length > expectedTitle.length * 2.1)
  ) {
    return false;
  }
  const a = normalizeText(expectedTitle);
  const b = normalizeText(candidateTitle);
  if (!a || !b) return false;
  if (a === b || b.startsWith(a) || a.startsWith(b)) return true;

  const aWords = a.split(' ').filter((w) => w.length > 2);
  if (aWords.length === 0) return false;
  const matched = aWords.filter((w) => b.includes(w));
  return matched.length / aWords.length >= 0.75;
}

function authorsMatch(expectedAuthor: string, candidateAuthors: string[]): boolean {
  const normExpected = normalizeText(expectedAuthor);
  const lastName = normExpected.split(' ').pop() || normExpected;
  return candidateAuthors.some((author) => {
    const normCand = normalizeText(author);
    return normCand.includes(lastName) || normExpected.includes(normCand);
  });
}

function extractYear(dateStr?: string): number | null {
  if (!dateStr) return null;
  const match = dateStr.match(/\b(1[89]\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : null;
}

function meetsYearAndPageConstraints(
  publishedYear: number | null,
  pageCount: number | undefined,
  maxPages = MAX_PAGES,
  allowPre1990 = false
): boolean {
  if (!allowPre1990 && publishedYear !== null && (publishedYear < MIN_YEAR || publishedYear > MAX_YEAR)) {
    return false;
  }
  if (typeof pageCount === 'number' && pageCount > 0 && (pageCount < 45 || pageCount > maxPages)) {
    return false;
  }
  return true;
}

function upgradeGoogleCoverUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  let upgraded = rawUrl.replace(/^http:\/\//i, 'https://').replace('&edge=curl', '');
  if (upgraded.includes('zoom=1')) {
    upgraded = upgraded.replace('zoom=1', 'zoom=2');
  }
  return upgraded;
}

interface OpenLibraryDoc {
  title?: string;
  subtitle?: string;
  author_name?: string[];
  first_publish_year?: number;
  publisher?: string[];
  number_of_pages_median?: number;
  subject?: string[];
  isbn?: string[];
  cover_i?: number;
  key?: string;
}

interface GoogleBooksItem {
  volumeInfo?: {
    title?: string;
    subtitle?: string;
    authors?: string[];
    publishedDate?: string;
    publisher?: string;
    pageCount?: number;
    categories?: string[];
    description?: string;
    infoLink?: string;
    industryIdentifiers?: Array<{ type?: string; identifier?: string }>;
    imageLinks?: {
      large?: string;
      medium?: string;
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
}

async function queryOpenLibrary(
  title: string,
  author: string,
  timeoutMs: number,
  maxPages: number,
  allowPre1990: boolean
): Promise<VerifiedBook | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const params = new URLSearchParams({
      title,
      author,
      limit: '6',
      fields:
        'key,title,subtitle,author_name,first_publish_year,number_of_pages_median,subject,isbn,cover_i',
    });
    const url = `https://openlibrary.org/search.json?${params.toString()}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'ShashasBookReco/1.0' },
    });
    if (!res.ok) return null;

    const data = (await res.json()) as { docs?: OpenLibraryDoc[] };
    const normExpectedTitle = normalizeText(title);
    const matchingDocs = (data.docs || [])
      .filter((doc) => {
        if (!doc.title || !doc.author_name?.length) return false;
        if (!titlesMatch(title, doc.title) || !authorsMatch(author, doc.author_name)) return false;
        const year = typeof doc.first_publish_year === 'number' ? doc.first_publish_year : null;
        return meetsYearAndPageConstraints(year, doc.number_of_pages_median, maxPages, allowPre1990);
      })
      .sort((a, b) => {
        const aExact = normalizeText(a.title || '') === normExpectedTitle ? 2 : 0;
        const bExact = normalizeText(b.title || '') === normExpectedTitle ? 2 : 0;
        const aScore =
          aExact + (a.cover_i ? 2 : 0) + (typeof a.number_of_pages_median === 'number' ? 1 : 0);
        const bScore =
          bExact + (b.cover_i ? 2 : 0) + (typeof b.number_of_pages_median === 'number' ? 1 : 0);
        return bScore - aScore;
      });

    const doc = matchingDocs[0];
    if (doc && doc.title && doc.author_name) {
      const year = typeof doc.first_publish_year === 'number' ? doc.first_publish_year : null;
      const coverUrl = doc.cover_i
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`
        : null;

      return {
        title: doc.title,
        subtitle: doc.subtitle,
        authors: doc.author_name,
        publishedDate: year ? String(year) : 'Contemporary Edition',
        pageCount: doc.number_of_pages_median,
        categories: (doc.subject || []).slice(0, 3),
        description: '',
        isbn: doc.isbn?.[0],
        coverUrl,
        proxiedCoverUrl: coverUrl ? `/api/cover?url=${encodeURIComponent(coverUrl)}` : null,
        source: 'open_library',
        infoLink: doc.key ? `https://openlibrary.org${doc.key}` : undefined,
      };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function queryGoogleBooks(
  title: string,
  author: string,
  timeoutMs: number,
  maxPages: number,
  allowPre1990: boolean
): Promise<VerifiedBook | null> {
  if (Date.now() < googleRateLimitedUntil) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const q = `intitle:${encodeURIComponent(title)}+inauthor:${encodeURIComponent(author)}`;
    const url = `https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=3&printType=books&langRestrict=en`;
    const res = await fetch(url, { signal: controller.signal });
    if (res.status === 429) {
      googleRateLimitedUntil = Date.now() + 60_000;
      return null;
    }
    if (!res.ok) return null;

    const data = (await res.json()) as { items?: GoogleBooksItem[] };
    for (const item of data.items || []) {
      const info = item.volumeInfo;
      if (!info?.title || !info.authors?.length) continue;
      if (!titlesMatch(title, info.title) || !authorsMatch(author, info.authors)) continue;

      const year = extractYear(info.publishedDate);
      if (!meetsYearAndPageConstraints(year, info.pageCount, maxPages, allowPre1990)) continue;

      const isbn13 = info.industryIdentifiers?.find((id) => id.type === 'ISBN_13')?.identifier;
      const isbn10 = info.industryIdentifiers?.find((id) => id.type === 'ISBN_10')?.identifier;
      const rawCover =
        info.imageLinks?.large ||
        info.imageLinks?.medium ||
        info.imageLinks?.thumbnail ||
        info.imageLinks?.smallThumbnail;
      const coverUrl = upgradeGoogleCoverUrl(rawCover);

      return {
        title: info.title,
        subtitle: info.subtitle,
        authors: info.authors,
        publishedDate: year ? String(year) : info.publishedDate || 'Classic Edition',
        publisher: info.publisher,
        pageCount: info.pageCount,
        categories: (info.categories || []).slice(0, 3),
        description: info.description || '',
        isbn: isbn13 || isbn10,
        coverUrl,
        proxiedCoverUrl: coverUrl ? `/api/cover?url=${encodeURIComponent(coverUrl)}` : null,
        source: 'google_books',
        infoLink: info.infoLink,
      };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

interface AppleBookItem {
  trackName?: string;
  artistName?: string;
  releaseDate?: string;
  genres?: string[];
  description?: string;
  artworkUrl100?: string;
  trackViewUrl?: string;
}

async function queryAppleBooks(
  title: string,
  author: string,
  timeoutMs: number,
  allowPre1990: boolean
): Promise<VerifiedBook | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const params = new URLSearchParams({
      term: `${title} ${author}`,
      media: 'ebook',
      limit: '5',
      country: 'us',
    });
    const url = `https://itunes.apple.com/search?${params.toString()}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;

    const data = (await res.json()) as { results?: AppleBookItem[] };
    for (const item of data.results || []) {
      if (!item.trackName || !item.artistName) continue;
      if (!titlesMatch(title, item.trackName) || !authorsMatch(author, [item.artistName])) {
        continue;
      }

      const year = extractYear(item.releaseDate);
      if (!allowPre1990 && year !== null && (year < MIN_YEAR || year > MAX_YEAR)) {
        continue;
      }

      const coverUrl = item.artworkUrl100
        ? item.artworkUrl100.replace(/^http:\/\//i, 'https://').replace(/100x100bb\.jpg/i, '600x600bb.jpg')
        : null;
      if (!coverUrl || !isAllowedCoverUrl(coverUrl)) continue;

      return {
        title: item.trackName,
        authors: [item.artistName],
        publishedDate: year ? String(year) : 'Contemporary Edition',
        categories: (item.genres || []).filter((g) => g !== 'Books').slice(0, 3),
        description: '',
        coverUrl,
        proxiedCoverUrl: `/api/cover?url=${encodeURIComponent(coverUrl)}`,
        source: 'apple_books',
        infoLink: item.trackViewUrl,
      };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function verifyBookInCatalogueFast(
  candidateTitle: string,
  candidateAuthor: string,
  timeoutMs = 1100,
  maxPages = MAX_PAGES,
  allowPre1990 = false
): Promise<VerifiedBook | null> {
  const baseKey = `${normalizeText(candidateTitle)}::${normalizeText(candidateAuthor)}`;
  const cacheKey = `${baseKey}::${maxPages}::${allowPre1990}`;

  const exactCached = verifiedCache.get(cacheKey);
  if (exactCached && Date.now() - exactCached.ts < CACHE_TTL_MS) {
    return exactCached.book;
  }

  const canonical = canonicalCache.get(baseKey);
  if (canonical && Date.now() - canonical.ts < CACHE_TTL_MS) {
    const yr = extractYear(canonical.book.publishedDate);
    if (meetsYearAndPageConstraints(yr, canonical.book.pageCount, maxPages, allowPre1990)) {
      verifiedCache.set(cacheKey, { book: canonical.book, ts: Date.now() });
      return canonical.book;
    }
    if (typeof canonical.book.pageCount === 'number' && canonical.book.pageCount > maxPages) {
      return null;
    }
  }

  // Run Open Library (includes pageCount) and Apple Books (~250ms, reliable covers) in parallel
  const [olBook, appleBook] = await Promise.all([
    queryOpenLibrary(candidateTitle, candidateAuthor, Math.min(timeoutMs, 600), maxPages, allowPre1990),
    queryAppleBooks(candidateTitle, candidateAuthor, Math.min(timeoutMs, 750), allowPre1990),
  ]);

  const best = olBook || appleBook;
  if (best) {
    const now = Date.now();
    verifiedCache.set(cacheKey, { book: best, ts: now });
    if (!canonicalCache.has(baseKey)) {
      canonicalCache.set(baseKey, { book: best, ts: now });
    }
    return best;
  }

  const gbBook = await queryGoogleBooks(
    candidateTitle,
    candidateAuthor,
    Math.min(timeoutMs, 550),
    maxPages,
    allowPre1990
  );
  if (gbBook) {
    const now = Date.now();
    verifiedCache.set(cacheKey, { book: gbBook, ts: now });
    if (!canonicalCache.has(baseKey)) {
      canonicalCache.set(baseKey, { book: gbBook, ts: now });
    }
  }
  return gbBook;
}
