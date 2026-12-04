import {
  accentForBook,
  computeStats,
  createBook,
  filterBooks,
  formatAverageRating,
  hasFieldErrors,
  setBookRating,
  setBookStatus,
  sortBooks,
  isReadingStatus,
  statusLabel,
  updateBook,
  validateDraft,
} from "./library";
import type { SortOption } from "./library";
import { loadBooks, saveBooks } from "./storage";
import type { Book, FieldErrors } from "./types";
import "./style.css";

const currentYear = new Date().getFullYear();

const addBookButton = requiredElement("add-book-button", HTMLButtonElement);
const searchInput = requiredElement("search-input", HTMLInputElement);
const statusFilter = requiredElement("status-filter", HTMLSelectElement);
const sortSelect = requiredElement("sort-select", HTMLSelectElement);
const storageWarning = requiredElement("storage-warning", HTMLElement);
const emptyShelf = requiredElement("empty-shelf", HTMLElement);
const emptyResults = requiredElement("empty-results", HTMLElement);
const bookList = requiredElement("book-list", HTMLUListElement);
const visibleCount = requiredElement("visible-count", HTMLElement);
const announcer = requiredElement("announcer", HTMLElement);
const bookDialog = requiredElement("book-dialog", HTMLDialogElement);
const bookForm = requiredElement("book-form", HTMLFormElement);
const dialogTitle = requiredElement("dialog-title", HTMLElement);
const bookIdInput = requiredElement("book-id", HTMLInputElement);
const titleInput = requiredElement("title-input", HTMLInputElement);
const authorInput = requiredElement("author-input", HTMLInputElement);
const statusInput = requiredElement("status-input", HTMLSelectElement);
const saveButton = requiredElement("save-button", HTMLButtonElement);
const cancelButton = requiredElement("cancel-button", HTMLButtonElement);
const confirmDialog = requiredElement("confirm-dialog", HTMLDialogElement);
const confirmDescription = requiredElement("confirm-description", HTMLElement);

const statTotal = requiredElement("stat-total", HTMLElement);
const statWantToRead = requiredElement("stat-want-to-read", HTMLElement);
const statReading = requiredElement("stat-reading", HTMLElement);
const statFinished = requiredElement("stat-finished", HTMLElement);
const statAverage = requiredElement("stat-average", HTMLElement);
const statFinishedYear = requiredElement("stat-finished-year", HTMLElement);
const statFinishedYearLabel = requiredElement("stat-finished-year-label", HTMLElement);

let books = loadBooks();
let pendingRemovalId: string | null = null;

function requiredElement<T extends HTMLElement>(id: string, Constructor: { new (): T; prototype: T }): T {
  const element = document.getElementById(id);
  if (!(element instanceof Constructor)) {
    throw new Error(`Expected #${id} to be available in the page.`);
  }
  return element;
}

function announce(message: string): void {
  announcer.textContent = "";
  announcer.textContent = message;
}

function persist(): void {
  const result = saveBooks(books);
  const failed = result !== "saved";
  storageWarning.hidden = !failed;
  if (failed) {
    announce("This browser could not save your bookshelf. Changes may be lost if you reload.");
  }
}

function selectedRating(): number | null {
  const checked = bookForm.querySelector('input[name="rating"]:checked');
  if (!(checked instanceof HTMLInputElement) || checked.value === "") {
    return null;
  }
  return Number(checked.value);
}

function setSelectedRating(rating: number | null): void {
  const value = rating === null ? "" : String(rating);
  const option = bookForm.querySelector(`input[name="rating"][value="${value}"]`);
  if (option instanceof HTMLInputElement) {
    option.checked = true;
  }
}

function clearFieldErrors(): void {
  showFieldErrors({});
}

function showFieldErrors(errors: FieldErrors): void {
  const fields = {
    title: titleInput,
    author: authorInput,
    status: statusInput,
  } as const;

  for (const [field, input] of Object.entries(fields)) {
    const message = errors[field as keyof FieldErrors] ?? "";
    const errorElement = requiredElement(`${field}-error`, HTMLElement);
    errorElement.textContent = message;
    if (message) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", `${field}-error`);
    } else {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
  }

  const ratingError = requiredElement("rating-error", HTMLElement);
  ratingError.textContent = errors.rating ?? "";

  const firstInvalid =
    (errors.title ? titleInput : null) ?? (errors.author ? authorInput : null) ?? (errors.status ? statusInput : null);
  firstInvalid?.focus();
}

function openBookDialog(book: Book | null): void {
  clearFieldErrors();
  if (book) {
    dialogTitle.textContent = "Edit book";
    saveButton.textContent = "Save changes";
    bookIdInput.value = book.id;
    titleInput.value = book.title;
    authorInput.value = book.author;
    statusInput.value = book.status;
    setSelectedRating(book.rating);
  } else {
    dialogTitle.textContent = "Add book";
    saveButton.textContent = "Save book";
    bookForm.reset();
    bookIdInput.value = "";
    statusInput.value = "want-to-read";
    setSelectedRating(null);
  }
  bookDialog.showModal();
  titleInput.focus();
}

function currentFilters() {
  const statusValue = statusFilter.value;
  return {
    query: searchInput.value,
    status: isReadingStatus(statusValue) ? statusValue : ("all" as const),
  };
}

function currentSort(): SortOption {
  const value = sortSelect.value;
  if (value === "title" || value === "author" || value === "rating" || value === "recent") {
    return value;
  }
  return "recent";
}

function renderStats(): void {
  const stats = computeStats(books, currentYear);
  statFinishedYearLabel.textContent = `Finished in ${currentYear}`;
  statTotal.textContent = String(stats.total);
  statWantToRead.textContent = String(stats.wantToRead);
  statReading.textContent = String(stats.reading);
  statFinished.textContent = String(stats.finished);
  statAverage.textContent = formatAverageRating(stats.averageRating);
  statFinishedYear.textContent = String(stats.finishedThisYear);
}

function ratingStars(book: Book): string {
  const buttons = [1, 2, 3, 4, 5]
    .map((value) => {
      const pressed = book.rating !== null && book.rating >= value;
      const label =
        book.rating === value
          ? `Clear rating for ${book.title}`
          : `Rate ${book.title} ${value} ${value === 1 ? "star" : "stars"}`;
      return `<button
        type="button"
        class="star-button${pressed ? " is-active" : ""}"
        data-action="rate"
        data-id="${escapeAttribute(book.id)}"
        data-rating="${value}"
        aria-pressed="${pressed ? "true" : "false"}"
        aria-label="${escapeAttribute(label)}"
      >★</button>`;
    })
    .join("");

  return `<div class="star-group" role="group" aria-label="Rating for ${escapeAttribute(book.title)}">${buttons}</div>`;
}

function bookCard(book: Book): string {
  return `
    <li>
      <article class="book-card" data-book-id="${escapeAttribute(book.id)}" style="--card-accent: ${accentForBook(book)}">
        <div class="book-card-stripe" aria-hidden="true" style="background: ${accentForBook(book)}"></div>
        <span class="status-badge" data-status="${book.status}">${statusLabel(book.status)}</span>
        <div>
          <h3>${escapeHtml(book.title)}</h3>
          <p class="book-author">${escapeHtml(book.author)}</p>
        </div>
        <div class="card-controls">
          <div class="field">
            <label for="status-${escapeAttribute(book.id)}">Status</label>
            <select id="status-${escapeAttribute(book.id)}" data-action="status" data-id="${escapeAttribute(book.id)}">
              <option value="want-to-read" ${book.status === "want-to-read" ? "selected" : ""}>Want to read</option>
              <option value="reading" ${book.status === "reading" ? "selected" : ""}>Reading</option>
              <option value="finished" ${book.status === "finished" ? "selected" : ""}>Finished</option>
            </select>
          </div>
          ${ratingStars(book)}
        </div>
        <div class="card-actions">
          <button type="button" class="button" data-action="edit" data-id="${escapeAttribute(book.id)}">Edit</button>
          <button type="button" class="button button-ghost" data-action="remove" data-id="${escapeAttribute(book.id)}">Remove</button>
        </div>
      </article>
    </li>
  `;
}

function renderShelf(): void {
  const visible = sortBooks(filterBooks(books, currentFilters()), currentSort());
  const hasBooks = books.length > 0;
  const hasMatches = visible.length > 0;

  emptyShelf.hidden = hasBooks;
  emptyResults.hidden = !hasBooks || hasMatches;
  bookList.hidden = !hasMatches;
  bookList.innerHTML = visible.map(bookCard).join("");

  if (!hasBooks) {
    visibleCount.textContent = "No books yet";
  } else if (!hasMatches) {
    visibleCount.textContent = "0 books shown";
  } else if (visible.length === books.length) {
    visibleCount.textContent = visible.length === 1 ? "1 book" : `${visible.length} books`;
  } else {
    visibleCount.textContent = `Showing ${visible.length} of ${books.length}`;
  }
}

function render(): void {
  renderStats();
  renderShelf();
}

function findBook(id: string): Book | undefined {
  return books.find((book) => book.id === id);
}

function replaceBook(updated: Book): void {
  books = books.map((book) => (book.id === updated.id ? updated : book));
  persist();
  render();
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttribute(value: string): string {
  return escapeHtml(value);
}

addBookButton.addEventListener("click", () => {
  openBookDialog(null);
});

cancelButton.addEventListener("click", () => {
  bookDialog.close();
});

bookDialog.addEventListener("close", () => {
  clearFieldErrors();
  bookForm.reset();
});

bookForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const draft = {
    title: titleInput.value,
    author: authorInput.value,
    status: statusInput.value,
    rating: selectedRating(),
  };
  const errors = validateDraft(draft);
  if (hasFieldErrors(errors) || !isReadingStatus(draft.status)) {
    showFieldErrors(errors);
    return;
  }

  const validDraft = {
    title: draft.title,
    author: draft.author,
    status: draft.status,
    rating: draft.rating,
  };
  const editingId = bookIdInput.value;

  if (editingId) {
    const existing = findBook(editingId);
    if (!existing) {
      showFieldErrors({ title: "That book is no longer on your shelf." });
      return;
    }
    replaceBook(updateBook(existing, validDraft));
    announce(`Updated ${validDraft.title.trim()}.`);
  } else {
    const created = createBook(validDraft);
    books = [created, ...books];
    persist();
    render();
    announce(`Added ${created.title}.`);
  }

  bookDialog.close();
});

searchInput.addEventListener("input", renderShelf);
statusFilter.addEventListener("change", renderShelf);
sortSelect.addEventListener("change", renderShelf);

bookList.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const button = target.closest("button");
  if (!(button instanceof HTMLButtonElement)) {
    return;
  }

  const id = button.dataset.id;
  const action = button.dataset.action;
  if (!id || !action) {
    return;
  }

  const book = findBook(id);
  if (!book) {
    return;
  }

  if (action === "edit") {
    openBookDialog(book);
    return;
  }

  if (action === "remove") {
    pendingRemovalId = id;
    confirmDescription.textContent = `Remove “${book.title}” by ${book.author} from your bookshelf?`;
    confirmDialog.returnValue = "cancel";
    confirmDialog.showModal();
    return;
  }

  if (action === "rate") {
    const nextRating = Number(button.dataset.rating);
    const rating = book.rating === nextRating ? null : nextRating;
    replaceBook(setBookRating(book, rating));
    announce(rating === null ? `Removed the rating for ${book.title}.` : `Rated ${book.title} ${rating} out of 5.`);
  }
});

bookList.addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLSelectElement) || target.dataset.action !== "status" || !target.dataset.id) {
    return;
  }

  const book = findBook(target.dataset.id);
  if (!book || !isReadingStatus(target.value)) {
    return;
  }

  replaceBook(setBookStatus(book, target.value));
  announce(`Moved ${book.title} to ${statusLabel(target.value)}.`);
});

confirmDialog.addEventListener("close", () => {
  if (confirmDialog.returnValue !== "confirm" || pendingRemovalId === null) {
    pendingRemovalId = null;
    return;
  }

  const removed = findBook(pendingRemovalId);
  books = books.filter((book) => book.id !== pendingRemovalId);
  pendingRemovalId = null;
  persist();
  render();
  if (removed) {
    announce(`Removed ${removed.title}.`);
  }
});

statFinishedYearLabel.textContent = `Finished in ${currentYear}`;
render();
