---
module: src/
files: 8
source: 64d83eda5a774509
generated_by: DocNevis (claude-haiku-5-5)
---

# src/

## Purpose

An Express 5 REST API for a small lending library: books with copies, and loans of those copies to borrowers. Library state lives in memory and is optionally saved as one JSON file.

## Key files

- `src/app.ts`: createApp: builds the Express app, registers every route, and holds the error-to-HTTP mapping (404 fallback, ShelfError, body-parser 400/413, else 500).
- `src/store.ts`: Library class: all business rules (copy counts, loan limits, returns, renewals, overdue status) plus JSON load and atomic save.
- `src/validation.ts`: Parses and validates request bodies and query strings into the types in types.ts; throws ValidationError with a field name.
- `src/types.ts`: Domain and wire types (Book, Loan, LoanView, Availability, ErrorBody, filters) and the GENRES list.
- `src/errors.ts`: ShelfError base with status, and NotFoundError (404), ValidationError (422, has field), ConflictError (409).
- `src/config.ts`: loadConfig reads SHELF_PORT, SHELF_HOST, SHELF_DATA, SHELF_LOAN_DAYS, SHELF_MAX_LOANS and SHELF_LOG (logRequests) from the environment, with defaults.
- `src/main.ts`: Entry point: wires config to Library and app, starts listening, and closes on SIGINT/SIGTERM. Not exported.
- `src/index.ts`: Package public barrel: re-exports createApp, loadConfig, errors, Library, loanStatus, and all types.

## Public surface

- HTTP: GET /health; GET /books (genre, author, q); POST /books (201); GET /books/:id; PATCH /books/:id; DELETE /books/:id (204); GET /books/:id/availability; GET /stats; GET /loans (status, borrower); POST /loans (201); POST /loans/:id/return; POST /loans/:id/renew
- createApp(library, AppOptions), AppOptions, MAX_BODY ("100kb")
- loadConfig(env?), Config, LibraryOptions, LibraryStats
- Library: listBooks, getBook, addBook, updateBook, removeBook, availability, lend, returnLoan, listLoans, save
- loanStatus(loan, now)
- ShelfError, NotFoundError, ValidationError, ConflictError
- Types: Genre, GENRES, Book, BookInput, BookPatch, Loan, LoanInput, LoanView, LoanStatus, Availability, LibraryStats, ErrorBody, BookFilter, LoanFilter

## How it works

createApp wraps each handler so validation errors and store errors reach one error middleware. Handlers call parse* functions in validation.ts, then Library methods. Library holds Maps of books and loans, and every mutation runs in memory first and then awaits save(). save() writes the whole file to a temp path and renames it, and does nothing when there is no dataFile. Loan status is computed on read by loanStatus: returned if returnedAt is set, overdue if dueAt is past, otherwise active. A book's copies on loan are the loans with no returnedAt, and that count drives availability, the lend check, the copies update check, and the delete check.

## Watch out for

- Mutations change memory before save(). If the write fails, the in-memory state is not rolled back and the client gets a 500.
- Overlapping saves in one process use the same temp name (`${path}.${pid}.tmp`), so concurrent writes can race.
- Book IDs and loan IDs are randomUUID sliced to 8 hex chars, and nothing checks for collisions.
- loanStatus is never stored; overdue is derived at read time. Tests must inject `now` through LibraryOptions.
- MAX_LOAN_DAYS (90) caps a request's days field only. The config default SHELF_LOAN_DAYS is not capped.
- maxLoans counts overdue loans too, because only returned loans are excluded.
- Validation rules live in validation.ts and the store trusts them. Adding a Book or Loan field means updating types.ts, validation.ts, and possibly app.ts. Persisted data has version 1 and load() does no field-level checks.
- loadConfig throws ValidationError for bad env values, so a bad SHELF_PORT fails at startup. A port above 65535 is rejected.
- Year validation uses the current year plus one, read at call time.
- Filter semantics differ: author is an exact case-insensitive match, while q is a substring match on title or author.
