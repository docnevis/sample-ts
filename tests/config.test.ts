import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULT_LOAN_DAYS, DEFAULT_PORT, loadConfig } from "../src/config.js";
import { ValidationError } from "../src/errors.js";

test("defaults", () => {
  const config = loadConfig({});
  assert.equal(config.port, DEFAULT_PORT);
  assert.equal(config.host, "127.0.0.1");
  assert.equal(config.dataFile, "");
  assert.equal(config.loanDays, DEFAULT_LOAN_DAYS);
  assert.equal(config.maxLoans, 5);
  assert.equal(config.logRequests, false);
});

test("SHELF_LOG turns request logging on", () => {
  assert.equal(loadConfig({ SHELF_LOG: "1" }).logRequests, true);
  assert.equal(loadConfig({ SHELF_LOG: "false" }).logRequests, false);
  assert.throws(() => loadConfig({ SHELF_LOG: "yes" }), /SHELF_LOG/);
});

test("settings from the environment", () => {
  const config = loadConfig({ SHELF_PORT: "8080", SHELF_DATA: "lib.json", SHELF_LOAN_DAYS: "21" });
  assert.equal(config.port, 8080);
  assert.equal(config.dataFile, "lib.json");
  assert.equal(config.loanDays, 21);
});

test("bad numbers are refused with the variable's name", () => {
  assert.throws(() => loadConfig({ SHELF_PORT: "x" }), ValidationError);
  assert.throws(() => loadConfig({ SHELF_PORT: "70000" }), /at most 65535/);
  assert.throws(() => loadConfig({ SHELF_MAX_LOANS: "0" }), /SHELF_MAX_LOANS/);
});
