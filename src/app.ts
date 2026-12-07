import express, { type NextFunction, type Request, type Response } from "express";

import { ShelfError, ValidationError } from "./errors.js";
import type { Library } from "./store.js";
import type { ErrorBody } from "./types.js";
import {
  parseBookFilter,
  parseBookInput,
  parseBookPatch,
  parseLoanFilter,
  parseLoanInput,
} from "./validation.js";

/** Largest request body the API reads. */
export const MAX_BODY = "100kb";

type Handler = (req: Request, res: Response) => Promise<void> | void;

/** Express 5 passes rejected promises on; this also catches errors thrown before awaiting. */
function route(handler: Handler): Handler {
  return async (req, res) => {
    await handler(req, res);
  };
}

function param(req: Request, name: string): string {
  return String(req.params[name]);
}

/** How the app is set up. */
export interface AppOptions {
  /** Log one line per request (method, path, status, time taken). */
  logRequests?: boolean;
}

/** The Express app serving the library's REST API. */
export function createApp(library: Library, options: AppOptions = {}): express.Express {
  const app = express();
  app.disable("x-powered-by");
  if (options.logRequests) {
    app.use((req, res, next) => {
      const start = Date.now();
      res.on("finish", () => {
        console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
      });
      next();
    });
  }
  app.use(express.json({ limit: MAX_BODY }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get(
    "/books",
    route((req, res) => {
      res.json({ books: library.listBooks(parseBookFilter(req.query)) });
    }),
  );

  app.post(
    "/books",
    route(async (req, res) => {
      const book = await library.addBook(parseBookInput(req.body));
      res.status(201).location(`/books/${book.id}`).json(book);
    }),
  );

  app.get(
    "/books/:id",
    route((req, res) => {
      res.json(library.getBook(param(req, "id")));
    }),
  );

  app.patch(
    "/books/:id",
    route(async (req, res) => {
      res.json(await library.updateBook(param(req, "id"), parseBookPatch(req.body)));
    }),
  );

  app.delete(
    "/books/:id",
    route(async (req, res) => {
      await library.removeBook(param(req, "id"));
      res.status(204).end();
    }),
  );

  app.get(
    "/books/:id/availability",
    route((req, res) => {
      res.json(library.availability(param(req, "id")));
    }),
  );

  app.get("/stats", (_req, res) => {
    res.json(library.stats());
  });

  app.get(
    "/loans",
    route((req, res) => {
      res.json({ loans: library.listLoans(parseLoanFilter(req.query)) });
    }),
  );

  app.post(
    "/loans",
    route(async (req, res) => {
      const loan = await library.lend(parseLoanInput(req.body));
      res.status(201).location(`/loans/${loan.id}`).json(loan);
    }),
  );

  app.post(
    "/loans/:id/return",
    route(async (req, res) => {
      res.json(await library.returnLoan(param(req, "id")));
    }),
  );

  app.post(
    "/loans/:id/renew",
    route(async (req, res) => {
      res.json(await library.renewLoan(param(req, "id")));
    }),
  );

  app.use((_req: Request, res: Response) => {
    const body: ErrorBody = { error: "no such route" };
    res.status(404).json(body);
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ShelfError) {
      const body: ErrorBody = { error: error.message };
      if (error instanceof ValidationError) body.field = error.field;
      res.status(error.status).json(body);
      return;
    }
    const status = (error as { status?: number }).status;
    if (status === 400 || status === 413) {
      // A body that is not JSON, or bigger than MAX_BODY.
      const body: ErrorBody = { error: status === 413 ? `request body over ${MAX_BODY}` : "invalid JSON" };
      res.status(status).json(body);
      return;
    }
    console.error(error);
    res.status(500).json({ error: "internal error" } satisfies ErrorBody);
  });

  return app;
}
