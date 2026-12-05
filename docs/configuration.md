# Configuration

Environment settings read at startup and how to run the server.

## Running the server

The server reads its settings from the environment once, at startup. `src/main.ts` calls `loadConfig()`, which reads `process.env` and returns a `Config` with six settings: `port`, `host`, `dataFile`, `loanDays`, `maxLoans` and `logRequests`. Each one comes from an environment variable (`SHELF_PORT`, `SHELF_HOST`, `SHELF_DATA`, `SHELF_LOAN_DAYS`, `SHELF_MAX_LOANS` and `SHELF_LOG`), and each one has a default.

**Validation.** `SHELF_PORT`, `SHELF_LOAN_DAYS` and `SHELF_MAX_LOANS` must be positive whole numbers. A missing or blank value uses the default (`DEFAULT_PORT`, `DEFAULT_LOAN_DAYS` or `DEFAULT_MAX_LOANS`). Any other value that isn't a positive integer, such as `0`, a negative number or a fraction, throws a `ValidationError` that names the variable. `SHELF_PORT` must also be at most 65535. Because the config loads before the server starts, a bad value stops startup.

`SHELF_HOST` and `SHELF_DATA` have surrounding whitespace trimmed. An empty `SHELF_HOST` falls back to `DEFAULT_HOST` (`127.0.0.1`). An empty or unset `SHELF_DATA` means the library is kept in memory only and is not saved to a file.

**Starting with custom settings.** Set the environment variables before starting the server's entry point, `src/main.ts`. For example, set `SHELF_PORT` to listen on a different port, set `SHELF_DATA` to a JSON file path to keep the library between runs, or set `SHELF_LOG` to `1` or `true` to turn on `logRequests` and log one line per request. At startup the server builds a `Library` from `dataFile`, `loanDays` and `maxLoans`. It then listens on `host` and `port` and logs the address and where the data is kept, either the data file or "data in memory only".

On `SIGINT` or `SIGTERM` the server stops accepting connections and the process exits with code 0.

## Options

<!-- docnevis:begin id=configuration-config-option -->
| Option | Environment variable | Type | Default | Description |
| --- | --- | --- | --- | --- |
| `dataFile` | SHELF_DATA | string | - | JSON file where the library is stored, read from SHELF_DATA; empty keeps it in memory only. |
| `host` | SHELF_HOST | string | 127.0.0.1 | Host name or address the server listens on, read from SHELF_HOST. |
| `loanDays` | SHELF_LOAN_DAYS | number | 14 | Number of days a loan runs when the request does not say, read from SHELF_LOAN_DAYS. |
| `logRequests` | SHELF_LOG | boolean | false | Whether to log one line per request. |
| `maxLoans` | SHELF_MAX_LOANS | number | 5 | Maximum number of loans one borrower may have out at a time, read from SHELF_MAX_LOANS. |
| `port` | SHELF_PORT | number | 3000 | TCP port the server listens on, read from SHELF_PORT. |
<!-- docnevis:end -->
