# HTTP API reference

Routes, request/response models and errors of the shelf REST API.

## Overview

The shelf API is a JSON REST API built with Express by `createApp`. Its routes fall into five groups:

- **Books**: `GET /books`, `POST /books`, `GET /books/:id`, `PATCH /books/:id` and `DELETE /books/:id`, to list, add, read, update and remove titles. `GET /books` takes the query filters `genre`, `author` and `q`. `q` matches text in the title or the author.
- **Availability**: `GET /books/:id/availability` returns an `Availability` for a book. It holds the number of copies the library owns, how many are on loan, and how many are available.
- **Loans**: `POST /loans`, `GET /loans`, `POST /loans/:id/return` and `POST /loans/:id/renew`, to lend a copy, list loans, mark a loan as returned and extend a loan's due date. `GET /loans` takes the query filters `status` (`active`, `returned` or `overdue`) and `borrower`. Each query filter can be given at most once.
- **Health**: `GET /health` returns `{ "status": "ok" }`.
- **Stats**: `GET /stats` returns library statistics.

Request bodies must be JSON objects and can be at most `MAX_BODY` (`100kb`). The validators trim text fields and collapse repeated whitespace. A new book's `copies` defaults to 1 and can be at most `MAX_COPIES` (1000). A loan's `days` can be from 1 to `MAX_LOAN_DAYS` (90). If you leave `days` out, the library uses its default. A `PATCH /books/:id` body must change at least one of `title`, `author`, `genre`, `year` or `copies`.

`POST /books` and `POST /loans` answer with `201` and the created resource, and set a `Location` header pointing to it. `DELETE /books/:id` answers with `204` and no body.

In the example below, BASE stands for the address your server listens on. It creates a book and then lends it:

```sh
curl -X POST "$BASE/books" \
 -H 'Content-Type: application/json' \
 -d '{"title": "Dune", "author": "Frank Herbert", "genre": "fiction", "year": 1965, "copies": 2}'
# 201, with the new book, including its generated "id"

curl -X POST "$BASE/loans" \
 -H 'Content-Type: application/json' \
 -d '{"bookId": "<id from above>", "borrower": "Ada", "days": 14}'
# 201, with the loan, including "loanedAt" and "dueAt"
```

## Routes

<!-- docnevis:begin id=api-api-route -->
| Method | Path | Summary | Success status |
| --- | --- | --- | --- |
| delete | /books/:id | Removes a book from the library. | 204 |
| get | /books | Lists books matching the query filter. | 200 |
| get | /books/:id | Returns one book by its id. | 200 |
| get | /books/:id/availability | Reports whether a book is available to lend. | 200 |
| get | /health | Reports that the service is up. | 200 |
| get | /loans | Lists loans matching the query filter. | 200 |
| get | /stats | Returns library statistics. | 200 |
| patch | /books/:id | Updates fields of an existing book. | 200 |
| post | /books | Adds a new book to the library. | 201 |
| post | /loans | Records a new loan of a book. | 201 |
| post | /loans/:id/renew | Extends the due date of a loan. | 200 |
| post | /loans/:id/return | Marks a loan as returned. | 200 |
<!-- docnevis:end -->

## Resource models

<!-- docnevis:begin id=api-resource-model -->
| Model | Fields | Description |
| --- | --- | --- |
| `Availability` | bookId: string; copies: number; onLoan: number; available: number | How many copies of a book are on the shelf. |
| `Book` | id: string; title: string; author: string; genre: Genre; year?: number (optional); copies: number; createdAt: string | A title the library owns, with the number of copies it has. |
| `BookFilter` | genre?: Genre (optional); author?: string (optional); q?: string (optional) | Filters for listing books. |
| `BookInput` | title: string; author: string; genre: Genre; year?: number (optional); copies?: number (optional) | What a client sends to add a book. |
| `BookPatch` | Partial<BookInput> (all BookInput fields optional: title?: string; author?: string; genre?: Genre; year?: number; copies?: number) | What a client sends to change a book: any of its fields. |
| `ErrorBody` | error: string; field?: string (optional) | The JSON body of every error response. |
| `LibraryStats` | books: number (titles the library owns); copies: number (copies of all titles together); onLoan: number (copies lent and not yet returned); overdue: number (loans out past their due date); borrowers: number (people with at least one copy out) | Counts across the whole library, for GET /stats. |
| `Loan` | id: string; bookId: string; borrower: string; loanedAt: string; dueAt: string; returnedAt?: string (optional) | One copy of a book lent to a borrower. |
| `LoanFilter` | status?: LoanStatus (optional); borrower?: string (optional) | Filters for listing loans. |
| `LoanInput` | bookId: string; borrower: string; days?: number (optional) | What a client sends to lend a book. |
| `LoanView` | extends Loan: id: string; bookId: string; borrower: string; loanedAt: string; dueAt: string; returnedAt?: string (optional); status: LoanStatus | A loan as the API returns it, with its status worked out. |
<!-- docnevis:end -->

## Error handling

Every error response has a JSON body shaped like `ErrorBody`. The `error` field holds a readable message. The `field` field is included only for validation errors.

Errors map to statuses as follows:

- **`ShelfError` and its subclasses** answer with the error's own `status` and message:
 - `NotFoundError` (404): the book or loan does not exist, for example `book <id> not found`.
 - `ValidationError` (422): part of the request is invalid. The message has the form `<field>: <problem>`, and `field` names the field at fault. If the body is not a JSON object, or a `PATCH` changes nothing, `field` is `body`.
 - `ConflictError` (409): the library's current state does not allow the action, for example when no copy is left or the borrower has too many loans.
- **Unknown route**: `404` with `{ "error": "no such route" }`.
- **Body that is not valid JSON**: `400` with `{ "error": "invalid JSON" }`.
- **Body larger than `MAX_BODY`**: `413` with `{ "error": "request body over 100kb" }`.
- **Any other error**: the server logs it with `console.error` and answers `500` with `{ "error": "internal error" }`. Internal details are not sent to the client.

Example validation error:

```json
{ "error": "genre: must be one of fiction, nonfiction, poetry, reference", "field": "genre" }
```

## Errors

<!-- docnevis:begin id=api-api-error -->
| Error | HTTP status | Meaning |
| --- | --- | --- |
| `ConflictError` | 409 | Signals that the library's current state does not allow the requested action, such as when no copies remain or a patron has too many loans. |
| `NotFoundError` | 404 | Signals that a requested book or loan does not exist. |
| `ShelfError` | n/a | Base error for failures the API returns with its own status code and message. |
| `ValidationError` | 422 | Signals that a request's content is invalid, naming the field at fault. |
<!-- docnevis:end -->
