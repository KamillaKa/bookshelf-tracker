export const READING_STATUSES = ["want-to-read", "reading", "finished"] as const;

export type ReadingStatus = (typeof READING_STATUSES)[number];

export interface Book {
  id: string;
  title: string;
  author: string;
  status: ReadingStatus;
  rating: number | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BookDraft {
  title: string;
  author: string;
  status: ReadingStatus;
  rating: number | null;
}

export interface FieldErrors {
  title?: string;
  author?: string;
  status?: string;
  rating?: string;
}

export interface BookFilters {
  query: string;
  status: ReadingStatus | "all";
}

export interface LibraryStats {
  total: number;
  wantToRead: number;
  reading: number;
  finished: number;
  averageRating: number | null;
  finishedThisYear: number;
}
