import {
  READING_STATUSES,
  type Book,
  type BookDraft,
  type BookFilters,
  type FieldErrors,
  type LibraryStats,
  type ReadingStatus,
} from "./types";

export const TITLE_MAX_LENGTH = 200;
export const AUTHOR_MAX_LENGTH = 200;

const STATUS_SET = new Set<string>(READING_STATUSES);

export function isReadingStatus(value: unknown): value is ReadingStatus {
  return typeof value === "string" && STATUS_SET.has(value);
}

export function isRating(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}

export function statusLabel(status: ReadingStatus): string {
  switch (status) {
    case "want-to-read":
      return "Want to read";
    case "reading":
      return "Reading";
    case "finished":
      return "Finished";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `book-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function validateDraft(draft: {
  title: string;
  author: string;
  status: string;
  rating: number | null;
}): FieldErrors {
  const errors: FieldErrors = {};
  const title = draft.title.trim();
  const author = draft.author.trim();

  if (title === "") {
    errors.title = "Enter a title.";
  } else if (title.length > TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`;
  }

  if (author === "") {
    errors.author = "Enter an author.";
  } else if (author.length > AUTHOR_MAX_LENGTH) {
    errors.author = `Author must be ${AUTHOR_MAX_LENGTH} characters or fewer.`;
  }

  if (!isReadingStatus(draft.status)) {
    errors.status = "Choose a reading status.";
  }

  if (draft.rating !== null && !isRating(draft.rating)) {
    errors.rating = "Rating must be a whole number from 1 to 5, or left unrated.";
  }

  return errors;
}

export function hasFieldErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function parseBook(value: unknown): Book | null {
  if (!isRecord(value)) {
    return null;
  }

  if (typeof value.id !== "string" || value.id.trim() === "") {
    return null;
  }

  if (typeof value.title !== "string" || typeof value.author !== "string") {
    return null;
  }

  const title = value.title.trim();
  const author = value.author.trim();
  if (title === "" || author === "" || title.length > TITLE_MAX_LENGTH || author.length > AUTHOR_MAX_LENGTH) {
    return null;
  }

  if (!isReadingStatus(value.status)) {
    return null;
  }

  let rating: number | null = null;
  if (value.rating !== null && value.rating !== undefined && value.rating !== "") {
    if (!isRating(value.rating)) {
      return null;
    }
    rating = value.rating;
  }

  const createdAt = isIsoDate(value.createdAt) ? value.createdAt : null;
  if (createdAt === null) {
    return null;
  }

  const updatedAt = isIsoDate(value.updatedAt) ? value.updatedAt : createdAt;

  let finishedAt: string | null = null;
  if (value.finishedAt !== null && value.finishedAt !== undefined && value.finishedAt !== "") {
    if (!isIsoDate(value.finishedAt)) {
      return null;
    }
    finishedAt = value.finishedAt;
  }

  if (value.status === "finished" && finishedAt === null) {
    finishedAt = updatedAt;
  }

  return {
    id: value.id.trim(),
    title,
    author,
    status: value.status,
    rating,
    finishedAt,
    createdAt,
    updatedAt,
  };
}

export function parseBooks(value: unknown): Book[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const books: Book[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    const book = parseBook(entry);
    if (book === null || seen.has(book.id)) {
      continue;
    }
    seen.add(book.id);
    books.push(book);
  }

  return books;
}

export function loadBooksFromJson(raw: string | null): Book[] {
  if (raw === null || raw.trim() === "") {
    return [];
  }

  try {
    return parseBooks(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function createBook(draft: BookDraft, now = new Date()): Book {
  const timestamp = now.toISOString();
  return {
    id: createId(),
    title: draft.title.trim(),
    author: draft.author.trim(),
    status: draft.status,
    rating: draft.rating,
    finishedAt: draft.status === "finished" ? timestamp : null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function updateBook(book: Book, draft: BookDraft, now = new Date()): Book {
  const timestamp = now.toISOString();
  let finishedAt = book.finishedAt;

  if (draft.status === "finished") {
    finishedAt = book.status === "finished" && book.finishedAt ? book.finishedAt : timestamp;
  } else {
    finishedAt = null;
  }

  return {
    ...book,
    title: draft.title.trim(),
    author: draft.author.trim(),
    status: draft.status,
    rating: draft.rating,
    finishedAt,
    updatedAt: timestamp,
  };
}

export function setBookStatus(book: Book, status: ReadingStatus, now = new Date()): Book {
  return updateBook(book, { title: book.title, author: book.author, status, rating: book.rating }, now);
}

export function setBookRating(book: Book, rating: number | null, now = new Date()): Book {
  return updateBook(book, { title: book.title, author: book.author, status: book.status, rating }, now);
}

export function filterBooks(books: readonly Book[], filters: BookFilters): Book[] {
  const query = filters.query.trim().toLowerCase();

  return books.filter((book) => {
    if (filters.status !== "all" && book.status !== filters.status) {
      return false;
    }

    if (query === "") {
      return true;
    }

    return book.title.toLowerCase().includes(query) || book.author.toLowerCase().includes(query);
  });
}

export function computeStats(books: readonly Book[], year = new Date().getFullYear()): LibraryStats {
  let wantToRead = 0;
  let reading = 0;
  let finished = 0;
  let ratingTotal = 0;
  let ratingCount = 0;
  let finishedThisYear = 0;

  for (const book of books) {
    if (book.status === "want-to-read") {
      wantToRead += 1;
    } else if (book.status === "reading") {
      reading += 1;
    } else {
      finished += 1;
    }

    if (book.rating !== null) {
      ratingTotal += book.rating;
      ratingCount += 1;
    }

    if (book.finishedAt !== null && new Date(book.finishedAt).getFullYear() === year) {
      finishedThisYear += 1;
    }
  }

  return {
    total: books.length,
    wantToRead,
    reading,
    finished,
    averageRating: ratingCount === 0 ? null : Math.round((ratingTotal / ratingCount) * 10) / 10,
    finishedThisYear,
  };
}

export function formatAverageRating(average: number | null): string {
  return average === null ? "—" : average.toFixed(1);
}

export function accentForBook(book: Pick<Book, "id" | "title">): string {
  const palettes = ["#7a2e1f", "#2c5f4a", "#3d4c7a", "#8a5a1f", "#5a3d6e"];
  let hash = 0;
  const seed = `${book.id}:${book.title}`;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return palettes[hash % palettes.length] ?? "#7a2e1f";
}

export type SortOption = "recent" | "title" | "author" | "rating";

export function sortBooks(books: readonly Book[], sort: SortOption): Book[] {
  const sorted = [...books];

  sorted.sort((left, right) => {
    switch (sort) {
      case "title":
        return left.title.localeCompare(right.title) || left.author.localeCompare(right.author);
      case "author":
        return left.author.localeCompare(right.author) || left.title.localeCompare(right.title);
      case "rating":
        return (right.rating ?? -1) - (left.rating ?? -1) || left.title.localeCompare(right.title);
      case "recent":
        return right.createdAt.localeCompare(left.createdAt);
    }
  });

  return sorted;
}
