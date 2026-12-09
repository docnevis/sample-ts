---
module: ./
files: 4
source: de2647ed3abfd4f8
generated_by: DocNevis (claude-haiku-5-5)
---

# ./

## Purpose

Root of the `shelf` package, a small Express 5 REST API for a lending library (books, copies, loans), written as TypeScript ESM. This module holds only the build, run, test, and dependency config. The source under `src/` and `tests/` was not provided.

## Key files

- `package.json`: Declares `type: module`, the npm scripts (build, start, dev, typecheck, test), the `main`/`exports` entry pointing at dist/index.js, and the express runtime dependency plus dev tooling (tsx, typescript 7.0.2, @types/*). Requires node >=22.
- `tsconfig.json`: Compiler settings: NodeNext module resolution, strict, noUncheckedIndexedAccess, declaration output. rootDir is src, outDir is dist, and include is only src.
- `package-lock.json`: Pins the full dependency tree (lockfileVersion 3). Express 5.3.0 is the only runtime dependency; everything else is dev-only.
- `.gitignore`: Ignores node_modules/, dist/, shelf.json, and .docnevis/cache/. shelf.json is likely a local data file, but the code that uses it was not provided.

## Public surface

- npm script `build` (tsc -p tsconfig.json, emits to dist/)
- npm script `start` (node dist/main.js)
- npm script `dev` (tsx src/main.ts)
- npm script `typecheck` (tsc --noEmit)
- npm script `test` (tsc --noEmit, then node --import tsx --test tests/*.test.ts)
- package entry `.` resolving to dist/index.js and dist/index.d.ts

## How it works

The project is ESM (`type: module`) and compiles `src/` to `dist/` with `tsc` under NodeNext resolution. `start` runs the compiled `dist/main.js` and needs a prior build. `dev` and the tests run the TypeScript directly through `tsx`. `test` typechecks first, then runs `tests/*.test.ts` with Node's built-in test runner.

## Watch out for

- package.json `main` and `exports` point to dist/index.js, but `start` runs dist/main.js. Check that both files exist and that the entry point is intended.
- tsconfig `include` and `rootDir` cover only `src`, so `tests/` is not covered by `typecheck`, `build`, or the `tsc` step of `test`. Test type errors will only surface when tsx runs the test files.
- Under NodeNext with `type: module`, relative imports in src need explicit `.js` extensions, even when the source file is `.ts`.
- `tsx` and `typescript` are devDependencies, so `dev` and `test` need a devDependencies install. `start` relies on a built `dist/`, so run `npm run build` first.
- `noUncheckedIndexedAccess` is on, so array and record index reads are typed as possibly undefined.
- The lockfile pins TypeScript 7.0.2, and engines require node >=22. Changing either can break the build or the toolchain.
- Don't commit `shelf.json` or `dist/`; both are gitignored.
