import { describe, expect, it } from "vitest";
import { loadBooks, saveBooks, STORAGE_KEY, type StorageLike } from "./storage";
import type { Book } from "./types";

class MemoryStore implements StorageLike {
  private readonly data = new Map<string, string>();

  constructor(initial?: Record<string, string>) {
    if (initial) {
      for (const [key, value] of Object.entries(initial)) {
        this.data.set(key, value);
      }
    }
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }
}

class ThrowingStore extends MemoryStore {
  setItem(): void {
    throw new Error("quota exceeded");
  }
}

class ThrowingReadStore implements StorageLike {
  getItem(): string {
    throw new Error("unavailable");
  }

  setItem(): void {}

  removeItem(): void {}
}

const sample: Book = {
  id: "book-1",
  title: "Circe",
  author: "Madeline Miller",
  status: "reading",
  rating: 5,
  finishedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("loadBooks", () => {
  it("returns an empty list when storage is unavailable", () => {
    expect(loadBooks(null)).toEqual([]);
  });

  it("returns an empty list when reading storage throws", () => {
    expect(loadBooks(new ThrowingReadStore())).toEqual([]);
  });

  it("loads valid books and ignores corrupt stored JSON", () => {
    expect(loadBooks(new MemoryStore({ [STORAGE_KEY]: "not-json" }))).toEqual([]);
    expect(loadBooks(new MemoryStore({ [STORAGE_KEY]: JSON.stringify([sample, { id: "bad" }]) }))).toEqual([sample]);
  });
});

describe("saveBooks", () => {
  it("reports unavailable storage without throwing", () => {
    expect(saveBooks([sample], null)).toBe("unavailable");
  });

  it("persists books so a later load can read them", () => {
    const store = new MemoryStore();
    expect(saveBooks([sample], store)).toBe("saved");
    expect(loadBooks(store)).toEqual([sample]);
  });

  it("reports a failure when writing throws", () => {
    expect(saveBooks([sample], new ThrowingStore())).toBe("failed");
  });
});
