# Contributing and package internals

Project layout, development workflow, and the public exports of the package entry point.

## Development workflow

You need Node.js 22 or later, as set by `engines` in `package.json`. The package is an ES module (`"type": "module"`) written in TypeScript. Its one runtime dependency is Express 5.

Install dependencies with `npm install`, then use the scripts in `package.json`:

| Script | What it runs |
| --- | --- |
| `npm run dev` | `tsx src/main.ts`, which runs the server straight from source |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | `tsc -p tsconfig.json`, which compiles `src/` into `dist/` and writes `.d.ts` declarations |
| `npm start` | `node dist/main.js`, which runs the built server |
| `npm test` | type-checks, then runs `node --import tsx --test tests/*.test.ts` |

`tsconfig.json` targets ES2022 with `NodeNext` modules and turns on `strict` and `noUncheckedIndexedAccess`. Its `include` covers only `src`, so the type check does not cover the test files. Relative imports use the `.js` extension, as in `./app.js`, even though the source files are `.ts`.

Tests use Node's built-in `node:test` runner and `node:assert/strict`. Each file in `tests/` must match `*.test.ts`. `tests/app.test.ts` works like this:

- It builds an in-memory `Library` (`{ loanDays: 14, maxLoans: 5 }`, with no `dataFile`).
- It passes that library to `createApp` and listens on port 0, so the system picks a free port.
- It sends real HTTP requests with `fetch`.

The tests check status codes, `Location` headers and JSON bodies. To give a test its own clock, pass a `now` function in `LibraryOptions`.

The only CI workflow is `.github/workflows/docs.yml`, and it runs docnevis, not the test suite. On pull requests it reports docs the change makes outdated and fails until they are fixed. On pushes to `main` it opens or updates a pull request with doc fixes. Run `npm test` yourself before opening a pull request.

## Code layout

All source is in `src/`:

- **`types.ts`**: the data shapes shared across the package (`Book`, `Loan`, `LoanView`, `Availability`, `LibraryStats`, the input, patch and filter types (`BookInput`, `LoanInput`, `BookPatch`, `BookFilter`, `LoanFilter`), and `ErrorBody`), plus the `Genre` union and the `GENRES` list.
- **`errors.ts`**: the error classes. `ShelfError` is the base class and carries an HTTP `status`. `ValidationError`, `NotFoundError` and `ConflictError` extend it. `ValidationError` also records the `field` the error is about.
- **`validation.ts`**: the `parse*` functions. They turn untrusted request bodies and query strings into typed inputs and filters, trimming text and checking lengths, ranges and allowed values. If a value is wrong they throw `ValidationError`.
- **`store.ts`**: the `Library` class, which holds the business rules. It keeps books and loans in memory and stops you from:
 - lending when no copy is available
 - going over a borrower's `maxLoans`
 - deleting a book, or lowering its copies, below what is on loan
 - returning a loan twice

 If `dataFile` is set, `Library` loads that file when it starts. It saves after every change, writing a temporary file first and then renaming it into place. `loanStatus` works out whether a loan is `active`, `overdue` or `returned`.
- **`app.ts`**: `createApp(library)` builds the Express app. It sets up the JSON body parser (limited to `MAX_BODY`), the routes, a 404 fallback and the error handler.
- **`config.ts`**: `loadConfig` reads a `Config` from environment variables, including the `logRequests` flag (from `SHELF_LOG`). `main.ts` uses its `host`, `port`, `dataFile`, `loanDays` and `maxLoans` fields.
- **`main.ts`**: the server entry point. It loads the config, builds a `Library` and calls `createApp(...).listen`. It closes the server cleanly on `SIGINT` and `SIGTERM`.
- **`index.ts`**: the package entry point (`dist/index.js`). It re-exports the app, config, errors, `Library`, `loanStatus`, `LibraryOptions`, `AppOptions` and all of `types.ts`.

### How a request flows

1. `express.json` parses the body.
2. The route handler, wrapped by `route`, passes `req.body` or `req.query` to a `validation.ts` parser.
3. The handler calls the matching `Library` method with the parsed value.
4. The method applies its rules and saves the data file if there is one. The handler sends the result as JSON, using `201` and a `Location` header when something is created and `204` when a book is deleted.

All errors reach the error handler at the end of `createApp`:

- A `ShelfError` becomes its own `status` with an `ErrorBody`. Validation errors also include `field`. The tests show `422` for validation errors, `404` when something is not found and `409` for conflicts.
- A body that is not valid JSON gets `400`. A body over `MAX_BODY` gets `413`.
- Anything else is logged and returns `500`.
- Requests to routes that don't exist get `404` with `{ "error": "no such route" }`.

## Public exports

<!-- docnevis:begin id=contributing-public-export -->
| Name | Kind | Module | Signature |
| --- | --- | --- | --- |
| `AppOptions` | type | src/app.ts | export interface AppOptions |
| `Availability` | interface | src/types.ts | export interface Availability { |
| `Book` | interface | src/types.ts | export interface Book { |
| `BookFilter` | interface | src/types.ts | export interface BookFilter { |
| `BookInput` | interface | src/types.ts | export interface BookInput { |
| `BookPatch` | type | src/types.ts | export type BookPatch = Partial<BookInput>; |
| `Config` | type | src/config.ts | export interface Config |
| `ConflictError` | class | src/errors.ts | export class ConflictError extends ShelfError |
| `createApp` | function | src/app.ts | export function createApp(library: Library, options: AppOptions = {}): express.Express |
| `ErrorBody` | interface | src/types.ts | export interface ErrorBody { |
| `Genre` | type | src/types.ts | export type Genre = "fiction" \| "nonfiction" \| "poetry" \| "reference"; |
| `GENRES` | constant | src/types.ts | export const GENRES: readonly Genre[] = ["fiction", "nonfiction", "poetry", "reference"]; |
| `Library` | class | src/store.ts | export class Library |
| `LibraryOptions` | type | src/store.ts | export interface LibraryOptions |
| `LibraryStats` | interface | src/types.ts | export interface LibraryStats { |
| `loadConfig` | function | src/config.ts | export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config |
| `Loan` | interface | src/types.ts | export interface Loan { |
| `LoanFilter` | interface | src/types.ts | export interface LoanFilter { |
| `LoanInput` | interface | src/types.ts | export interface LoanInput { |
| `loanStatus` | function | src/store.ts | export function loanStatus(loan: Loan, now: Date): LoanStatus |
| `LoanView` | interface | src/types.ts | export interface LoanView extends Loan { |
| `MAX_BODY` | constant | src/app.ts | export const MAX_BODY = "100kb"; |
| `NotFoundError` | class | src/errors.ts | export class NotFoundError extends ShelfError |
| `ShelfError` | class | src/errors.ts | export class ShelfError extends Error |
| `ValidationError` | class | src/errors.ts | export class ValidationError extends ShelfError |
<!-- docnevis:end -->
