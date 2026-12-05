/** The kinds of books the library shelves. */
export type Genre = "fiction" | "nonfiction" | "poetry" | "reference";

/** Every genre, in the order the API lists them. */
export const GENRES: readonly Genre[] = ["fiction", "nonfiction", "poetry", "reference"];

/** Where a loan stands: still out, brought back, or out past its due date. */
export type LoanStatus = "active" | "returned" | "overdue";

/** A title the library owns, with the number of copies it has. */
export interface Book {
  id: string;
  title: string;
  author: string;
  genre: Genre;
  /** Year of publication, when known. */
  year?: number;
  /** Copies the library owns (lent or not). */
  copies: number;
  createdAt: string;
}

/** What a client sends to add a book. */
export interface BookInput {
  title: string;
  author: string;
  genre: Genre;
  year?: number;
  copies?: number;
}

/** What a client sends to change a book: any of its fields. */
export type BookPatch = Partial<BookInput>;

/** One copy of a book lent to a borrower. */
export interface Loan {
  id: string;
  bookId: string;
  borrower: string;
  loanedAt: string;
  dueAt: string;
  returnedAt?: string;
}

/** What a client sends to lend a book. */
export interface LoanInput {
  bookId: string;
  borrower: string;
  /** Days until the loan is due; the library's default when left out. */
  days?: number;
}

/** A loan as the API returns it, with its status worked out. */
export interface LoanView extends Loan {
  status: LoanStatus;
}

/** How many copies of a book are on the shelf. */
export interface Availability {
  bookId: string;
  copies: number;
  onLoan: number;
  available: number;
}

/** Counts across the whole library, for GET /stats. */
export interface LibraryStats {
  /** Titles the library owns. */
  books: number;
  /** Copies of all titles together. */
  copies: number;
  /** Copies lent and not yet returned. */
  onLoan: number;
  /** Loans out past their due date. */
  overdue: number;
  /** People with at least one copy out. */
  borrowers: number;
}

/** The JSON body of every error response. */
export interface ErrorBody {
  error: string;
  /** The request field the error is about, for validation errors. */
  field?: string;
}

/** Filters for listing books. */
export interface BookFilter {
  genre?: Genre;
  author?: string;
  /** Text to find in the title or the author. */
  q?: string;
}

/** Filters for listing loans. */
export interface LoanFilter {
  status?: LoanStatus;
  borrower?: string;
}
