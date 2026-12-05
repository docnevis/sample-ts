import { ValidationError } from "./errors.js";

/** The settings of a running server. */
export interface Config {
  /** TCP port to listen on. */
  port: number;
  /** Host name or address to listen on. */
  host: string;
  /** JSON file the library is kept in; empty keeps it in memory only. */
  dataFile: string;
  /** Days a loan runs when the request does not say. */
  loanDays: number;
  /** Most loans one borrower may have out at a time. */
  maxLoans: number;
  /** Log one line per request. */
  logRequests: boolean;
}

export const DEFAULT_PORT = 3000;
export const DEFAULT_HOST = "127.0.0.1";
export const DEFAULT_LOAN_DAYS = 14;
export const DEFAULT_MAX_LOANS = 5;

function positiveInteger(name: string, raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new ValidationError(name, `must be a positive whole number, got ${JSON.stringify(raw)}`);
  }
  return value;
}

function flag(name: string, raw: string | undefined): boolean {
  const value = raw?.trim().toLowerCase() ?? "";
  if (value === "" || value === "0" || value === "false") return false;
  if (value === "1" || value === "true") return true;
  throw new ValidationError(name, `must be 1, true, 0 or false, got ${JSON.stringify(raw)}`);
}

/** The settings from the environment: SHELF_PORT, SHELF_HOST, SHELF_DATA, SHELF_LOAN_DAYS,
 * SHELF_MAX_LOANS and SHELF_LOG. Every one has a default. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = positiveInteger("SHELF_PORT", env.SHELF_PORT, DEFAULT_PORT);
  if (port > 65535) {
    throw new ValidationError("SHELF_PORT", `must be at most 65535, got ${port}`);
  }
  return {
    port,
    host: env.SHELF_HOST?.trim() || DEFAULT_HOST,
    dataFile: env.SHELF_DATA?.trim() ?? "",
    loanDays: positiveInteger("SHELF_LOAN_DAYS", env.SHELF_LOAN_DAYS, DEFAULT_LOAN_DAYS),
    maxLoans: positiveInteger("SHELF_MAX_LOANS", env.SHELF_MAX_LOANS, DEFAULT_MAX_LOANS),
    logRequests: flag("SHELF_LOG", env.SHELF_LOG),
  };
}
