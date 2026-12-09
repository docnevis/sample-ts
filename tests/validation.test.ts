import assert from "node:assert/strict";
import { test } from "node:test";

import { ValidationError } from "../src/errors.js";
import {
  MAX_TITLE_LENGTH,
  parseBookFilter,
  parseBookInput,
  parseBookPatch,
  parseLoanInput,
} from "../src/validation.js";

test("book input: trimmed text, default copies, optional year", () => {
  const input = parseBookInput({ title: "  The   Atlas ", author: "B", genre: "reference" });
  assert.deepEqual(input, { title: "The Atlas", author: "B", genre: "reference", copies: 1 });
  assert.equal(parseBookInput({ title: "T", author: "A", genre: "poetry", year: 1999 }).year, 1999);
});

test("book input errors", () => {
  assert.throws(() => parseBookInput([]), /body: must be a JSON object/);
  assert.throws(() => parseBookInput({ title: "x".repeat(MAX_TITLE_LENGTH + 1), author: "A", genre: "poetry" }), ValidationError);
  assert.throws(() => parseBookInput({ title: "T", author: "A", genre: "poetry", copies: 0 }), /copies/);
});

test("a patch changes at least one field", () => {
  assert.deepEqual(parseBookPatch({ copies: 2 }), { copies: 2 });
  assert.throws(() => parseBookPatch({}), /at least one/);
});

test("loan input and filters", () => {
  assert.deepEqual(parseLoanInput({ bookId: "b1", borrower: "ana" }), { bookId: "b1", borrower: "ana" });
  assert.throws(() => parseLoanInput({ bookId: "b1", borrower: "ana", days: 91 }), /days/);
  assert.deepEqual(parseBookFilter({ genre: "fiction", q: " tale " }), { genre: "fiction", q: "tale" });
  assert.throws(() => parseBookFilter({ genre: ["a", "b"] }), /given once/);
});
