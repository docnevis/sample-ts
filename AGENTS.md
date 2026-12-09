# AGENTS.md

Guidance for AI coding agents working in this repository. Sections between `docnevis`
markers are generated from the code by DocNevis and updated when the code changes; edit
the text outside them freely.

## Overview

<!-- docnevis:begin id=agents-overview source=c22db2c46f75d7a0 -->
shelf is a small REST API for a lending library. It is written in TypeScript with Express and manages books, their copies, and loans to borrowers. The HTTP routes cover books (`GET /books`, `GET /books/:id`, `POST /books`, `PATCH /books/:id`, `DELETE /books/:id`, `GET /books/:id/availability`), loans (`GET /loans`, `POST /loans`, `POST /loans/:id/return`, `POST /loans/:id/renew`), `GET /stats` and `GET /health`. The public entry point is `src/index.ts`, which exports `createApp`, `Library`, `loadConfig`, domain types such as `Book` and `Loan`, and error classes such as `NotFoundError`, `ConflictError` and `ValidationError`. At startup the app reads its settings (`port`, `host`, `dataFile`, `loanDays`, `maxLoans`, `logRequests`). Tests live in `tests/*.test.ts` and run with Node's built-in test runner through `tsx`. Node 22 or later is required.
<!-- docnevis:end -->

## Commands

<!-- docnevis:begin id=agents-commands source=c22db2c46f75d7a0 -->
- `npm install`: Install dependencies
- `npm run build`: Compile TypeScript to dist
- `npm start`: Run the built server
- `npm run dev`: Run from source with tsx
- `npm test`: Typecheck and run tests
- `npm run typecheck`: Type-check only
<!-- docnevis:end -->

## Layout

<!-- docnevis:begin id=agents-layout -->
- `./` (4 files, top level): Root of the `shelf` package, a small Express 5 REST API for a lending library (books, copies, loans), written as TypeScript ESM. ([card](ai-docs/cards/root.md))
- `.github/` (2 files): Defines the GitHub Actions workflow that runs DocNevis, the documentation-freshness checker, on pull requests and on pushes to main. ([card](ai-docs/cards/github.md))
- `src/` (8 files): An Express 5 REST API for a small lending library: books with copies, and loans of those copies to borrowers. ([card](ai-docs/cards/src.md))
- `tests/` (4 files): Node test suite (node:test + node:assert/strict) for the shelf library app. ([card](ai-docs/cards/tests.md))
<!-- docnevis:end -->

## What the code defines

<!-- docnevis:begin id=agents-facts -->
- **api_route** (12): Each HTTP route registered on the Express app or router (e.g. app.get/post/put/patch/delete, router.route). Record the method and path. Leave out test-only or internal/debug routes. Documented in `README.md`, `docs/api.md`.
  `DELETE /books/:id`, `GET /books`, `GET /books/:id`, `GET /books/:id/availability`, `GET /health`, `GET /loans`, `GET /stats`, `PATCH /books/:id`, `POST /books`, `POST /loans`, `POST /loans/:id/renew`, `POST /loans/:id/return`
- **config_option** (6): Each setting the app reads at startup, usually from process.env (e.g. PORT), with its default value. Leave out variables used only by tests. Documented in `README.md`, `docs/configuration.md`, `docs/contributing.md`.
  `dataFile`, `host`, `loanDays`, `logRequests`, `maxLoans`, `port`
- **resource_model** (11): Each exported domain type or interface for API payloads (such as book, copy, loan, borrower) with its fields; leave out internal helper types. Documented in `README.md`, `docs/api.md`, `docs/contributing.md`.
  `Availability`, `Book`, `BookFilter`, `BookInput`, `BookPatch`, `ErrorBody`, `LibraryStats`, `Loan`, `LoanFilter`, `LoanInput`, `LoanView`
- **api_error** (4): Each error class or error code the API returns to clients, with its HTTP status and meaning. Documented in `README.md`, `docs/api.md`, `docs/contributing.md`.
  `ConflictError`, `NotFoundError`, `ShelfError`, `ValidationError`
- **npm_script** (5): Each script under "scripts" in package.json that developers run (build, start, dev, test, typecheck). Documented in `README.md`, `docs/contributing.md`.
  `build`, `dev`, `start`, `test`, `typecheck`
- **public_export** (25): Each name the package exports from src/index.ts, its public entry point (classes, functions, constants and types, also those re-exported with `export *`). Leave out names only used inside the package. Documented in `docs/api.md`, `docs/configuration.md`, `docs/contributing.md`.
  `AppOptions`, `Availability`, `Book`, `BookFilter`, `BookInput`, `BookPatch`, `Config`, `ConflictError`, `createApp`, `ErrorBody`, `Genre`, `GENRES`, `Library`, `LibraryOptions`, `LibraryStats`, `loadConfig`, `Loan`, `LoanFilter`, `LoanInput`, `loanStatus`, `LoanView`, `MAX_BODY`, `NotFoundError`, `ShelfError`, `ValidationError`
<!-- docnevis:end -->

## Documentation

<!-- docnevis:begin id=agents-docs -->
- [shelf](README.md)
- [HTTP API reference](docs/api.md)
- [Configuration](docs/configuration.md)
- [Contributing and package internals](docs/contributing.md)
<!-- docnevis:end -->

## Working with the docs

<!-- docnevis:begin id=agents-rules -->
- Sections between `docnevis:begin` and `docnevis:end` markers, in these docs and in
  this file, are generated. Change the code or `.docnevis.yml`, not the generated text.
- After changing code, run `docnevis check` to see which docs it made outdated, and
  `docnevis run --mode write` to update them.
- `.docnevis/decisions.json` records parts of the docs reviewed as "no change needed".
<!-- docnevis:end -->
