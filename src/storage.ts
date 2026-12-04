import { loadBooksFromJson } from "./library";
import type { Book } from "./types";

export const STORAGE_KEY = "bookshelf-tracker:books";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type SaveResult = "saved" | "unavailable" | "failed";

function getLocalStorage(): StorageLike | null {
  try {
    if (typeof localStorage === "undefined") {
      return null;
    }
    const probeKey = `${STORAGE_KEY}:probe`;
    localStorage.setItem(probeKey, "ok");
    localStorage.removeItem(probeKey);
    return localStorage;
  } catch {
    return null;
  }
}

export function loadBooks(store: StorageLike | null = getLocalStorage()): Book[] {
  if (store === null) {
    return [];
  }

  try {
    return loadBooksFromJson(store.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

export function saveBooks(books: readonly Book[], store: StorageLike | null = getLocalStorage()): SaveResult {
  if (store === null) {
    return "unavailable";
  }

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(books));
    return "saved";
  } catch {
    return "failed";
  }
}
