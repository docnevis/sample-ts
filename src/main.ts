import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { Library } from "./store.js";

const config = loadConfig();
const library = new Library({
  dataFile: config.dataFile || undefined,
  loanDays: config.loanDays,
  maxLoans: config.maxLoans,
});
const server = createApp(library, { logRequests: config.logRequests }).listen(config.port, config.host, () => {
  const where = config.dataFile ? `data in ${config.dataFile}` : "data in memory only";
  console.log(`shelf listening on http://${config.host}:${config.port} (${where})`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
