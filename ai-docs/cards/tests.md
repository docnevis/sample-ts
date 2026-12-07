---
module: tests/
files: 4
source: f3f9e2a8d53ac9d9
generated_by: DocNevis (claude-haiku-5-5)
---

# tests/

## Purpose

Node test suite (node:test + node:assert/strict) for the shelf library app. It covers the HTTP app, the Library store, config loading, and input validation, and pins their status codes, error messages, and default values.

## Key files

- `tests/app.test.ts`: End-to-end HTTP tests. Starts createApp(new Library({loanDays: 14, maxLoans: 5})) on an ephemeral port and calls it with fetch: books CRUD, 422 field errors, 400 bad JSON, 404, loan lend/return/conflict, a 422 for an unknown loan status filter, and GET /stats counts checked as before/after differences.
- `tests/store.test.ts`: Library unit tests with an injected fixed clock (2026-01-10T12:00Z) and maxLoans 2. Covers listing and filtering, copy and loan-limit rules, return-once, removal and shrink guards, loanStatus, and JSON persistence to a temp dataFile.
- `tests/config.test.ts`: loadConfig tests that pass plain env objects: defaults, SHELF_PORT/SHELF_DATA/SHELF_LOAN_DAYS parsing, ValidationError for bad numbers (such as SHELF_MAX_LOANS '0'), with the variable name in the message, and SHELF_LOG turning request logging on or off (other values throw).
- `tests/validation.test.ts`: Unit tests for parseBookInput, parseBookPatch, parseLoanInput, parseBookFilter, and the MAX_TITLE_LENGTH constant. parseLoanInput rejects days over 91, and parseBookFilter rejects a repeated genre query.

## Public surface

- Tests export nothing. They import from ../src: createApp, Library, loanStatus, loadConfig, DEFAULT_PORT, DEFAULT_LOAN_DAYS, ValidationError, ConflictError, NotFoundError, MAX_TITLE_LENGTH, parseBookInput, parseBookPatch, parseLoanInput, parseBookFilter.
- Behaviors the tests pin: POST /books returns 201 with a Location header; DELETE returns 204; validation failures return 422 with {error, field}; malformed JSON returns 400; a lend with no copies returns 409 (ConflictError), and a lend past the borrower limit is rejected with a message containing 'at most N'; a second return returns ConflictError; an unknown id returns NotFoundError.

## How it works

Each test file imports the real src modules and runs them directly, with no mocks. app.test.ts starts one HTTP server in a before hook and shares a single Library across all its tests, so the tests depend on order. store.test.ts builds a fresh Library per test through a helper, injecting now and an optional dataFile. The persistence test writes to a mkdtemp directory and reloads a new Library from that file. config.test.ts and validation.test.ts call the functions with plain objects and check return values or thrown errors, matching by regex on messages.

## Watch out for

- Many assertions match exact message text or field names, such as "title: must not be empty", /at most 65535/, /SHELF_MAX_LOANS/, /SHELF_LOG/, /given once/, /at least one/, /body: must be a JSON object/. Rewording these messages breaks the tests.
- app.test.ts shares one Library and one server across tests. Book and loan state carries over, so new tests must use unique titles or borrowers, and the loans test expects exactly one loan for borrower "ana", and the stats test compares counts before and after its own actions.
- The app test library uses maxLoans 5, while store tests use maxLoans 2. Limit-related assertions depend on which one a test builds.
- Due dates are loanedAt plus loanDays. With the fixed clock and loanDays 14, the expected dueAt is 2026-01-24T12:00:00.000Z. Changing the default or the clock breaks the date assertions.
- The persistence test asserts the saved JSON has version === 1. Changing the file format or its version field breaks it.
- Validation trims text and collapses internal whitespace ("  The   Atlas " becomes "The Atlas"). copies defaults to 1, and copies: 0 is rejected.
- Config assertions depend on defaults: host 127.0.0.1, maxLoans 5, dataFile "", and port upper bound 65535. Changing these defaults means updating these tests.
