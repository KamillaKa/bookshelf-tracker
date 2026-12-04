import { describe, expect, it } from "vitest";
import {
  AUTHOR_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  computeStats,
  createBook,
  filterBooks,
  hasFieldErrors,
  loadBooksFromJson,
  parseBook,
  parseBooks,
  setBookRating,
  setBookStatus,
  sortBooks,
  statusLabel,
  updateBook,
  validateDraft,
} from "./library";
import type { Book } from "./types";

function book(overrides: Partial<Book> = {}): Book {
  return {
    id: "book-1",
    title: "The Left Hand of Darkness",
    author: "Ursula K. Le Guin",
    status: "finished",
    rating: 5,
    finishedAt: "2026-02-10T12:00:00.000Z",
    createdAt: "2026-01-01T12:00:00.000Z",
    updatedAt: "2026-02-10T12:00:00.000Z",
    ...overrides,
  };
}

describe("validateDraft", () => {
  it("accepts a complete draft", () => {
    expect(
      hasFieldErrors(
        validateDraft({
          title: "  Circe  ",
          author: " Madeline Miller ",
          status: "reading",
          rating: 4,
        }),
      ),
    ).toBe(false);
  });

  it("requires title and author", () => {
    const errors = validateDraft({ title: "   ", author: "", status: "reading", rating: null });
    expect(errors.title).toBe("Enter a title.");
    expect(errors.author).toBe("Enter an author.");
  });

  it("rejects overlong fields, invalid status, and invalid ratings", () => {
    const errors = validateDraft({
      title: "A".repeat(TITLE_MAX_LENGTH + 1),
      author: "B".repeat(AUTHOR_MAX_LENGTH + 1),
      status: "abandoned",
      rating: 6,
    });
    expect(errors.title).toContain("200");
    expect(errors.author).toContain("200");
    expect(errors.status).toBe("Choose a reading status.");
    expect(errors.rating).toContain("1 to 5");
  });

  it("allows an unrated book", () => {
    expect(hasFieldErrors(validateDraft({ title: "Dune", author: "Frank Herbert", status: "want-to-read", rating: null }))).toBe(
      false,
    );
  });
});

describe("parseBook and loadBooksFromJson", () => {
  it("returns an empty list for missing, blank, or invalid JSON", () => {
    expect(loadBooksFromJson(null)).toEqual([]);
    expect(loadBooksFromJson("")).toEqual([]);
    expect(loadBooksFromJson("{not json")).toEqual([]);
    expect(loadBooksFromJson("{}")).toEqual([]);
    expect(loadBooksFromJson("null")).toEqual([]);
  });

  it("keeps valid books and drops corrupt entries", () => {
    const parsed = parseBooks([
      book(),
      { title: "No id" },
      book({ id: "book-2", title: "  Klara and the Sun  ", author: "Kazuo Ishiguro", status: "reading", rating: null }),
      book({ id: "book-1", title: "duplicate id" }),
      "not a book",
    ]);

    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.title).toBe("The Left Hand of Darkness");
    expect(parsed[1]?.title).toBe("Klara and the Sun");
    expect(parsed[1]?.rating).toBeNull();
  });

  it("rejects books with invalid ratings or statuses", () => {
    expect(parseBook(book({ rating: 0 }))).toBeNull();
    expect(parseBook({ ...book(), status: "abandoned" })).toBeNull();
    expect(parseBook({ ...book(), createdAt: "not-a-date" })).toBeNull();
    expect(parseBook({ ...book(), title: "   " })).toBeNull();
  });

  it("fills finishedAt when a finished book is missing one", () => {
    const parsed = parseBook({ ...book(), finishedAt: null });
    expect(parsed?.finishedAt).toBe(book().updatedAt);
  });
});

describe("createBook and updateBook", () => {
  const now = new Date("2026-11-28T10:00:00.000Z");

  it("trims fields and stamps finishedAt when a book is created as finished", () => {
    const created = createBook(
      { title: "  Piranesi  ", author: " Susanna Clarke ", status: "finished", rating: 5 },
      now,
    );
    expect(created.title).toBe("Piranesi");
    expect(created.author).toBe("Susanna Clarke");
    expect(created.finishedAt).toBe(now.toISOString());
  });

  it("sets finishedAt the first time a book is marked finished, then keeps it", () => {
    const reading = createBook(
      { title: "Piranesi", author: "Susanna Clarke", status: "reading", rating: null },
      now,
    );
    expect(reading.finishedAt).toBeNull();

    const firstFinish = setBookStatus(reading, "finished", new Date("2026-11-29T10:00:00.000Z"));
    expect(firstFinish.finishedAt).toBe("2026-11-29T10:00:00.000Z");

    const stillFinished = setBookRating(firstFinish, 5, new Date("2026-11-30T10:00:00.000Z"));
    expect(stillFinished.finishedAt).toBe("2026-11-29T10:00:00.000Z");
    expect(stillFinished.rating).toBe(5);

    const reopened = setBookStatus(stillFinished, "reading", new Date("2026-12-01T10:00:00.000Z"));
    expect(reopened.finishedAt).toBeNull();
  });

  it("updates title, author, and rating through the shared draft helper", () => {
    const original = book();
    const updated = updateBook(
      original,
      { title: "A Wizard of Earthsea", author: "Ursula K. Le Guin", status: "want-to-read", rating: 4 },
      now,
    );
    expect(updated.title).toBe("A Wizard of Earthsea");
    expect(updated.status).toBe("want-to-read");
    expect(updated.rating).toBe(4);
    expect(updated.finishedAt).toBeNull();
    expect(updated.createdAt).toBe(original.createdAt);
  });
});

describe("filterBooks", () => {
  const books = [
    book({ id: "1", title: "The Left Hand of Darkness", author: "Ursula K. Le Guin", status: "finished" }),
    book({ id: "2", title: "Klara and the Sun", author: "Kazuo Ishiguro", status: "reading", rating: 4, finishedAt: null }),
    book({ id: "3", title: "Circe", author: "Madeline Miller", status: "want-to-read", rating: null, finishedAt: null }),
  ];

  it("filters by case-insensitive title or author", () => {
    expect(filterBooks(books, { query: "  le guin ", status: "all" }).map((item) => item.id)).toEqual(["1"]);
    expect(filterBooks(books, { query: "SUN", status: "all" }).map((item) => item.id)).toEqual(["2"]);
  });

  it("filters by status and combines it with search", () => {
    expect(filterBooks(books, { query: "", status: "reading" })).toHaveLength(1);
    expect(filterBooks(books, { query: "circe", status: "finished" })).toEqual([]);
    expect(filterBooks(books, { query: "circe", status: "want-to-read" }).map((item) => item.title)).toEqual(["Circe"]);
  });
});

describe("computeStats", () => {
  it("returns empty stats for an empty shelf", () => {
    expect(computeStats([])).toEqual({
      total: 0,
      wantToRead: 0,
      reading: 0,
      finished: 0,
      averageRating: null,
      finishedThisYear: 0,
    });
  });

  it("counts statuses, averages ratings, and totals books finished in the given year", () => {
    const stats = computeStats(
      [
        book({ id: "1", status: "finished", rating: 5, finishedAt: "2026-02-10T00:00:00.000Z" }),
        book({ id: "2", status: "finished", rating: 4, finishedAt: "2025-12-01T00:00:00.000Z" }),
        book({ id: "3", status: "reading", rating: 3, finishedAt: null }),
        book({ id: "4", status: "want-to-read", rating: null, finishedAt: null }),
      ],
      2026,
    );

    expect(stats).toEqual({
      total: 4,
      wantToRead: 1,
      reading: 1,
      finished: 2,
      averageRating: 4,
      finishedThisYear: 1,
    });
  });

  it("rounds the average rating to one decimal place", () => {
    const stats = computeStats([
      book({ id: "1", rating: 5 }),
      book({ id: "2", rating: 4 }),
      book({ id: "3", rating: 4 }),
    ]);
    expect(stats.averageRating).toBe(4.3);
  });
});

describe("statusLabel", () => {
  it("returns a readable label for each status", () => {
    expect(statusLabel("want-to-read")).toBe("Want to read");
    expect(statusLabel("reading")).toBe("Reading");
    expect(statusLabel("finished")).toBe("Finished");
  });
});

describe("sortBooks", () => {
  it("sorts by title, author, rating, and most recently added", () => {
    const books = [
      book({ id: "1", title: "Circe", author: "Madeline Miller", rating: 4, createdAt: "2026-01-01T00:00:00.000Z" }),
      book({ id: "2", title: "Dune", author: "Frank Herbert", rating: 5, createdAt: "2026-03-01T00:00:00.000Z" }),
      book({ id: "3", title: "Beloved", author: "Toni Morrison", rating: null, createdAt: "2026-02-01T00:00:00.000Z" }),
    ];

    expect(sortBooks(books, "title").map((item) => item.title)).toEqual(["Beloved", "Circe", "Dune"]);
    expect(sortBooks(books, "author").map((item) => item.author)).toEqual([
      "Frank Herbert",
      "Madeline Miller",
      "Toni Morrison",
    ]);
    expect(sortBooks(books, "rating").map((item) => item.title)).toEqual(["Dune", "Circe", "Beloved"]);
    expect(sortBooks(books, "recent").map((item) => item.title)).toEqual(["Dune", "Beloved", "Circe"]);
  });
});
