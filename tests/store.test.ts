import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { ConflictError, NotFoundError } from "../src/errors.js";
import { Library, loanStatus } from "../src/store.js";

function library(now = new Date("2026-01-10T12:00:00Z"), dataFile?: string): Library {
  return new Library({ loanDays: 14, maxLoans: 2, now: () => now, dataFile });
}

test("books are listed by title and filtered", async () => {
  const lib = library();
  await lib.addBook({ title: "Zebra Tales", author: "A. Writer", genre: "fiction" });
  await lib.addBook({ title: "Atlas", author: "B. Maker", genre: "reference", copies: 2 });
  assert.deepEqual(lib.listBooks().map((b) => b.title), ["Atlas", "Zebra Tales"]);
  assert.equal(lib.listBooks({ genre: "reference" }).length, 1);
  assert.equal(lib.listBooks({ q: "zebra" })[0]?.author, "A. Writer");
  assert.equal(lib.listBooks({ author: "b. maker" }).length, 1);
});

test("a loan needs a copy on the shelf and a borrower under the limit", async () => {
  const lib = library();
  const book = await lib.addBook({ title: "Atlas", author: "B", genre: "reference", copies: 1 });
  const loan = await lib.lend({ bookId: book.id, borrower: "ana" });
  assert.equal(loan.status, "active");
  assert.equal(loan.dueAt, "2026-01-24T12:00:00.000Z");
  await assert.rejects(lib.lend({ bookId: book.id, borrower: "ben" }), ConflictError);
  assert.deepEqual(lib.availability(book.id), { bookId: book.id, copies: 1, onLoan: 1, available: 0 });

  const other = await lib.addBook({ title: "Other", author: "C", genre: "poetry", copies: 5 });
  await lib.lend({ bookId: other.id, borrower: "ana" });
  await assert.rejects(lib.lend({ bookId: other.id, borrower: "ana" }), /at most 2/);
});

test("returning a loan frees the copy, once", async () => {
  const lib = library();
  const book = await lib.addBook({ title: "Atlas", author: "B", genre: "reference" });
  const loan = await lib.lend({ bookId: book.id, borrower: "ana" });
  assert.equal((await lib.returnLoan(loan.id)).status, "returned");
  await assert.rejects(lib.returnLoan(loan.id), ConflictError);
  await assert.rejects(lib.returnLoan("nope"), NotFoundError);
  assert.equal(lib.availability(book.id).available, 1);
});

test("a book with copies on loan cannot be removed or shrunk below them", async () => {
  const lib = library();
  const book = await lib.addBook({ title: "Atlas", author: "B", genre: "reference", copies: 2 });
  await lib.lend({ bookId: book.id, borrower: "ana" });
  await assert.rejects(lib.removeBook(book.id), ConflictError);
  await assert.rejects(lib.updateBook(book.id, { copies: 0 }), ConflictError);
  assert.equal((await lib.updateBook(book.id, { copies: 1 })).copies, 1);
});

test("a loan past its due date is overdue", () => {
  const loan = {
    id: "l1",
    bookId: "b1",
    borrower: "ana",
    loanedAt: "2026-01-01T00:00:00Z",
    dueAt: "2026-01-15T00:00:00Z",
  };
  assert.equal(loanStatus(loan, new Date("2026-01-14T00:00:00Z")), "active");
  assert.equal(loanStatus(loan, new Date("2026-01-16T00:00:00Z")), "overdue");
  assert.equal(loanStatus({ ...loan, returnedAt: "2026-01-20T00:00:00Z" }, new Date()), "returned");
});

test("the library is saved to its data file and loaded again", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "shelf-")), "shelf.json");
  const lib = library(undefined, file);
  const book = await lib.addBook({ title: "Atlas", author: "B", genre: "reference" });
  await lib.lend({ bookId: book.id, borrower: "ana" });
  const saved = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(saved.version, 1);
  const again = library(undefined, file);
  assert.equal(again.getBook(book.id).title, "Atlas");
  assert.equal(again.listLoans().length, 1);
});
