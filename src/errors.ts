/** An error the API answers with its own status code and message. */
export class ShelfError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ShelfError";
    this.status = status;
  }
}

/** A book or loan that does not exist (404). */
export class NotFoundError extends ShelfError {
  constructor(what: string, id: string) {
    super(`${what} ${id} not found`, 404);
    this.name = "NotFoundError";
  }
}

/** A request whose content is not valid (422), naming the field at fault. */
export class ValidationError extends ShelfError {
  readonly field: string;

  constructor(field: string, message: string) {
    super(`${field}: ${message}`, 422);
    this.name = "ValidationError";
    this.field = field;
  }
}

/** A request the library's state does not allow (409): no copy left, too many loans. */
export class ConflictError extends ShelfError {
  constructor(message: string) {
    super(message, 409);
    this.name = "ConflictError";
  }
}
