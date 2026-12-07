import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";

import { createApp } from "../src/app.js";
import { Library } from "../src/store.js";

let base = "";
let close: () => void = () => {};

before(async () => {
  const library = new Library({ loanDays: 14, maxLoans: 5 });
  const server = createApp(library).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => server.close();
});

after(() => close());

async function call(method: string, path: string, body?: unknown): Promise<Response> {
  return fetch(base + path, {
    method,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("health", async () => {
  assert.deepEqual(await (await call("GET", "/health")).json(), { status: "ok" });
});

test("books: create, read, change, delete", async () => {
  const created = await call("POST", "/books", { title: "Atlas", author: "B", genre: "reference" });
  assert.equal(created.status, 201);
  const book = await created.json();
  assert.equal(created.headers.get("location"), `/books/${book.id}`);
  assert.equal(book.copies, 1);
  assert.equal((await call("GET", `/books/${book.id}`)).status, 200);
  const changed = await call("PATCH", `/books/${book.id}`, { copies: 3 });
  assert.equal((await changed.json()).copies, 3);
  assert.equal((await call("DELETE", `/books/${book.id}`)).status, 204);
  assert.equal((await call("GET", `/books/${book.id}`)).status, 404);
});

test("validation errors name the field", async () => {
  const res = await call("POST", "/books", { title: "", author: "B", genre: "fiction" });
  assert.equal(res.status, 422);
  assert.deepEqual(await res.json(), { error: "title: must not be empty", field: "title" });
  const genre = await call("POST", "/books", { title: "T", author: "B", genre: "comics" });
  assert.equal((await genre.json()).field, "genre");
  assert.equal((await call("GET", "/books?genre=comics")).status, 422);
});

test("bad JSON is 400, unknown routes 404", async () => {
  assert.equal((await call("POST", "/books", "{not json")).status, 400);
  assert.equal((await call("GET", "/nothing")).status, 404);
});

test("loans: lend, list, return", async () => {
  const book = await (await call("POST", "/books", { title: "Odes", author: "C", genre: "poetry" })).json();
  const lent = await call("POST", "/loans", { bookId: book.id, borrower: "ana", days: 7 });
  assert.equal(lent.status, 201);
  const loan = await lent.json();
  assert.equal(loan.status, "active");
  const again = await call("POST", "/loans", { bookId: book.id, borrower: "ben" });
  assert.equal(again.status, 409);
  const availability = await (await call("GET", `/books/${book.id}/availability`)).json();
  assert.equal(availability.available, 0);
  const listed = await (await call("GET", "/loans?borrower=ana")).json();
  assert.equal(listed.loans.length, 1);
  const renewed = await call("POST", `/loans/${loan.id}/renew`);
  assert.equal(renewed.status, 200);
  assert.ok((await renewed.json()).dueAt > loan.dueAt);
  const returned = await call("POST", `/loans/${loan.id}/return`);
  assert.equal((await returned.json()).status, "returned");
  assert.equal((await call("POST", `/loans/${loan.id}/renew`)).status, 409);
  assert.equal((await call("POST", "/loans/nope/renew")).status, 404);
  assert.equal((await call("GET", "/loans?status=lost")).status, 422);
});

test("stats count books, copies and loans", async () => {
  const before = await (await call("GET", "/stats")).json();
  const book = await (await call("POST", "/books", { title: "Counted", author: "C", genre: "poetry", copies: 2 })).json();
  await call("POST", "/loans", { bookId: book.id, borrower: "stat-reader" });
  const after = await (await call("GET", "/stats")).json();
  assert.equal(after.books, before.books + 1);
  assert.equal(after.copies, before.copies + 2);
  assert.equal(after.onLoan, before.onLoan + 1);
  assert.equal(after.borrowers, before.borrowers + 1);
  assert.equal(after.overdue, before.overdue);
});
