import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { rename, writeFile } from "node:fs/promises";

import { ConflictError, NotFoundError, ShelfError } from "./errors.js";
import type {
  Availability,
  Book,
  BookFilter,
  BookInput,
  BookPatch,
  Loan,
  LoanFilter,
  LoanInput,
  LoanStatus,
  LibraryStats,
  LoanView,
} from "./types.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** How a Library is set up. */
export interface LibraryOptions {
  /** JSON file to load from and save to; none keeps everything in memory. */
  dataFile?: string;
  /** Days a loan runs when the request does not say. */
  loanDays: number;
  /** Most loans one borrower may have out at a time. */
  maxLoans: number;
  /** The clock (tests set their own). */
  now?: () => Date;
}

interface Saved {
  version: 1;
  books: Book[];
  loans: Loan[];
}

/** The status of a loan at a moment: returned, overdue once past its due date, else active. */
export function loanStatus(loan: Loan, now: Date): LoanStatus {
  if (loan.returnedAt) return "returned";
  return new Date(loan.dueAt).getTime() < now.getTime() ? "overdue" : "active";
}

function newId(): string {
  return randomUUID().slice(0, 8);
}

/** The books, their copies and the loans, kept in memory and saved to a JSON file. */
export class Library {
  private books = new Map<string, Book>();
  private loans = new Map<string, Loan>();
  private readonly options: LibraryOptions;
  private readonly now: () => Date;

  constructor(options: LibraryOptions) {
    this.options = options;
    this.now = options.now ?? (() => new Date());
    if (options.dataFile) {
      this.load(options.dataFile);
    }
  }

  private load(path: string): void {
    let text: string;
    try {
      text = readFileSync(path, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return; // a new library
      throw error;
    }
    const saved = JSON.parse(text) as Saved;
    if (saved.version !== 1) {
      throw new ShelfError(`${path}: unknown data version ${String(saved.version)}`, 500);
    }
    for (const book of saved.books) this.books.set(book.id, book);
    for (const loan of saved.loans) this.loans.set(loan.id, loan);
  }

  /** Writes the data file whole to a temporary file first, then renames it into place, so a
   * crash never leaves half a file. */
  async save(): Promise<void> {
    const path = this.options.dataFile;
    if (!path) return;
    const saved: Saved = { version: 1, books: [...this.books.values()], loans: [...this.loans.values()] };
    const temporary = `${path}.${process.pid}.tmp`;
    await writeFile(temporary, JSON.stringify(saved, null, 2) + "\n", "utf8");
    await rename(temporary, path);
  }

  listBooks(filter: BookFilter = {}): Book[] {
    const q = filter.q?.toLowerCase();
    const author = filter.author?.toLowerCase();
    return [...this.books.values()]
      .filter((book) => !filter.genre || book.genre === filter.genre)
      .filter((book) => !author || book.author.toLowerCase() === author)
      .filter(
        (book) => !q || book.title.toLowerCase().includes(q) || book.author.toLowerCase().includes(q),
      )
      .sort((a, b) => a.title.localeCompare(b.title));
  }

  getBook(id: string): Book {
    const book = this.books.get(id);
    if (!book) throw new NotFoundError("book", id);
    return book;
  }

  async addBook(input: BookInput): Promise<Book> {
    const book: Book = {
      id: newId(),
      title: input.title,
      author: input.author,
      genre: input.genre,
      copies: input.copies ?? 1,
      createdAt: this.now().toISOString(),
    };
    if (input.year !== undefined) book.year = input.year;
    this.books.set(book.id, book);
    await this.save();
    return book;
  }

  async updateBook(id: string, patch: BookPatch): Promise<Book> {
    const book = this.getBook(id);
    if (patch.copies !== undefined && patch.copies < this.onLoan(id)) {
      throw new ConflictError(
        `book ${id} has ${this.onLoan(id)} copies on loan; copies cannot go below that`,
      );
    }
    const updated: Book = { ...book, ...patch };
    this.books.set(id, updated);
    await this.save();
    return updated;
  }

  /** Removes a book that has no copy on loan. */
  async removeBook(id: string): Promise<void> {
    this.getBook(id);
    if (this.onLoan(id) > 0) {
      throw new ConflictError(`book ${id} has copies on loan; return them first`);
    }
    this.books.delete(id);
    await this.save();
  }

  private onLoan(bookId: string): number {
    return [...this.loans.values()].filter((l) => l.bookId === bookId && !l.returnedAt).length;
  }

  availability(bookId: string): Availability {
    const book = this.getBook(bookId);
    const onLoan = this.onLoan(bookId);
    return { bookId, copies: book.copies, onLoan, available: book.copies - onLoan };
  }

  /** Counts of titles, copies, loans out, overdue loans and borrowers. */
  stats(): LibraryStats {
    const out = this.listLoans().filter((loan) => loan.status !== "returned");
    let copies = 0;
    for (const book of this.books.values()) copies += book.copies;
    return {
      books: this.books.size,
      copies,
      onLoan: out.length,
      overdue: out.filter((loan) => loan.status === "overdue").length,
      borrowers: new Set(out.map((loan) => loan.borrower)).size,
    };
  }

  /** Lends a copy: there must be one on the shelf, and the borrower must be under the limit. */
  async lend(input: LoanInput): Promise<LoanView> {
    const { available } = this.availability(input.bookId);
    if (available === 0) {
      throw new ConflictError(`no copy of book ${input.bookId} is available`);
    }
    const out = this.listLoans({ borrower: input.borrower }).filter((l) => l.status !== "returned");
    if (out.length >= this.options.maxLoans) {
      throw new ConflictError(
        `${input.borrower} already has ${out.length} loans (at most ${this.options.maxLoans})`,
      );
    }
    const now = this.now();
    const days = input.days ?? this.options.loanDays;
    const loan: Loan = {
      id: newId(),
      bookId: input.bookId,
      borrower: input.borrower,
      loanedAt: now.toISOString(),
      dueAt: new Date(now.getTime() + days * DAY_MS).toISOString(),
    };
    this.loans.set(loan.id, loan);
    await this.save();
    return this.view(loan);
  }

  /** Marks a loan returned; returning it twice is a conflict. */
  async returnLoan(id: string): Promise<LoanView> {
    const loan = this.loans.get(id);
    if (!loan) throw new NotFoundError("loan", id);
    if (loan.returnedAt) {
      throw new ConflictError(`loan ${id} was already returned`);
    }
    loan.returnedAt = this.now().toISOString();
    await this.save();
    return this.view(loan);
  }

  /** Renews a loan that is still out: it is due the library's loan length from now. */
  async renewLoan(id: string): Promise<LoanView> {
    const loan = this.loans.get(id);
    if (!loan) throw new NotFoundError("loan", id);
    if (loan.returnedAt) {
      throw new ConflictError(`loan ${id} was already returned`);
    }
    loan.dueAt = new Date(this.now().getTime() + this.options.loanDays * DAY_MS).toISOString();
    await this.save();
    return this.view(loan);
  }

  listLoans(filter: LoanFilter = {}): LoanView[] {
    return [...this.loans.values()]
      .map((loan) => this.view(loan))
      .filter((loan) => !filter.status || loan.status === filter.status)
      .filter((loan) => !filter.borrower || loan.borrower === filter.borrower)
      .sort((a, b) => a.loanedAt.localeCompare(b.loanedAt));
  }

  private view(loan: Loan): LoanView {
    return { ...loan, status: loanStatus(loan, this.now()) };
  }
}
