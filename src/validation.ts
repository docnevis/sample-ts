import { ValidationError } from "./errors.js";
import {
  GENRES,
  type BookFilter,
  type BookInput,
  type BookPatch,
  type Genre,
  type LoanFilter,
  type LoanInput,
  type LoanStatus,
} from "./types.js";

export const MAX_TITLE_LENGTH = 200;
export const MAX_NAME_LENGTH = 100;
export const MAX_COPIES = 1000;
export const MAX_LOAN_DAYS = 90;
const STATUSES: readonly LoanStatus[] = ["active", "returned", "overdue"];

type Body = Record<string, unknown>;

function object(body: unknown): Body {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new ValidationError("body", "must be a JSON object");
  }
  return body as Body;
}

function text(body: Body, field: string, max: number): string {
  const value = body[field];
  if (typeof value !== "string") {
    throw new ValidationError(field, "must be a string");
  }
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (trimmed === "") {
    throw new ValidationError(field, "must not be empty");
  }
  if (trimmed.length > max) {
    throw new ValidationError(field, `must be at most ${max} characters`);
  }
  return trimmed;
}

function wholeNumber(body: Body, field: string, min: number, max: number): number {
  const value = body[field];
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new ValidationError(field, "must be a whole number");
  }
  if (value < min || value > max) {
    throw new ValidationError(field, `must be between ${min} and ${max}`);
  }
  return value;
}

export function parseGenre(value: unknown, field = "genre"): Genre {
  if (typeof value !== "string" || !GENRES.includes(value as Genre)) {
    throw new ValidationError(field, `must be one of ${GENRES.join(", ")}`);
  }
  return value as Genre;
}

/** The book a POST /books body describes; `copies` defaults to 1. */
export function parseBookInput(raw: unknown): BookInput {
  const body = object(raw);
  const input: BookInput = {
    title: text(body, "title", MAX_TITLE_LENGTH),
    author: text(body, "author", MAX_NAME_LENGTH),
    genre: parseGenre(body.genre),
    copies: body.copies === undefined ? 1 : wholeNumber(body, "copies", 1, MAX_COPIES),
  };
  if (body.year !== undefined) {
    input.year = wholeNumber(body, "year", 0, new Date().getFullYear() + 1);
  }
  return input;
}

/** The changes a PATCH /books/:id body asks for; at least one field. */
export function parseBookPatch(raw: unknown): BookPatch {
  const body = object(raw);
  const patch: BookPatch = {};
  if (body.title !== undefined) patch.title = text(body, "title", MAX_TITLE_LENGTH);
  if (body.author !== undefined) patch.author = text(body, "author", MAX_NAME_LENGTH);
  if (body.genre !== undefined) patch.genre = parseGenre(body.genre);
  if (body.year !== undefined) patch.year = wholeNumber(body, "year", 0, new Date().getFullYear() + 1);
  if (body.copies !== undefined) patch.copies = wholeNumber(body, "copies", 1, MAX_COPIES);
  if (Object.keys(patch).length === 0) {
    throw new ValidationError("body", "must change at least one of title, author, genre, year, copies");
  }
  return patch;
}

/** The loan a POST /loans body asks for. */
export function parseLoanInput(raw: unknown): LoanInput {
  const body = object(raw);
  const input: LoanInput = {
    bookId: text(body, "bookId", 64),
    borrower: text(body, "borrower", MAX_NAME_LENGTH),
  };
  if (body.days !== undefined) {
    input.days = wholeNumber(body, "days", 1, MAX_LOAN_DAYS);
  }
  return input;
}

function queryText(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new ValidationError(field, "must be given once");
  }
  return value.trim() || undefined;
}

/** Filters from the query string of GET /books (`genre`, `author`, `q`). */
export function parseBookFilter(query: Record<string, unknown>): BookFilter {
  const filter: BookFilter = {};
  const genre = queryText(query.genre, "genre");
  if (genre !== undefined) filter.genre = parseGenre(genre);
  const author = queryText(query.author, "author");
  if (author !== undefined) filter.author = author;
  const q = queryText(query.q, "q");
  if (q !== undefined) filter.q = q;
  return filter;
}

/** Filters from the query string of GET /loans (`status`, `borrower`). */
export function parseLoanFilter(query: Record<string, unknown>): LoanFilter {
  const filter: LoanFilter = {};
  const status = queryText(query.status, "status");
  if (status !== undefined) {
    if (!STATUSES.includes(status as LoanStatus)) {
      throw new ValidationError("status", `must be one of ${STATUSES.join(", ")}`);
    }
    filter.status = status as LoanStatus;
  }
  const borrower = queryText(query.borrower, "borrower");
  if (borrower !== undefined) filter.borrower = borrower;
  return filter;
}
