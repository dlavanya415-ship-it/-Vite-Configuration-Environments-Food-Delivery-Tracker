# RoutePulse — Food Delivery Tracker (Multi-Environment Vite)

A production-ready TypeScript, React, and Vite Food Delivery Tracker managing **35,000 deterministically seeded delivery records** across externalized `development`, `staging`, and `production` environments.

## Quick Start

Run typecheck, Vitest edge-case tests, build, and local preview in one command:

```bash
./run.sh production
```

Other modes and CI-friendly non-serving execution:

```bash
./run.sh development --no-serve
./run.sh staging --no-serve
./run.sh production --no-serve
```

## Externalized Configuration

- **Environment files**: `.env.development`, `.env.staging`, `.env.production` expose public `VITE_*` variables only (`VITE_APP_ENV`, `VITE_APP_TITLE`, `VITE_API_BASE_URL`, `VITE_DATASET_SIZE`, `VITE_DEFAULT_PAGE_SIZE`, `VITE_MAX_PAGE_SIZE`, `VITE_MAX_QUERY_LENGTH`, `VITE_ENABLE_PERF_OVERLAY`, `VITE_LOG_LEVEL`). Local secret overrides (`.env`, `.env.local`, `.env.*.local`) remain excluded via `.gitignore`.
- **Build & runtime settings**: `config/tracker.config.json` centralizes `datasetSize` (`35000`), `defaultPageSize` (`25`), `maxPageSize` (`100`), `maxQueryLength` (`80`), `assetInlineLimitBytes` (`4096`), `chunkSizeWarningLimitKb` (`600`), `cssCodeSplit` (`true`), per-environment compile targets (`esnext` / `es2022` / `es2020`), source maps, minification, and performance budgets.

## Path Aliases

Synchronized identically across `tsconfig.json`, `vite.config.ts`, and `vitest.config.ts`:

| Alias | Target |
| :--- | :--- |
| `@/*` | `src/*` |
| `@components/*` | `src/components/*` |
| `@config/*` | `src/config/*` |
| `@data/*` | `src/data/*` |
| `@utils/*` | `src/utils/*` |
| `@assets/*` | `src/assets/*` |

## Measured Timings (35,000 Records)

Measured using `performance.now()` on Node.js with `tsx` against the seeded 35,000-record dataset (`seedValue = 20261221`):

| Scenario | Matched | Filter | Sort | Paginate | Total | Budget | Result |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| Seed 35,000 records | 35,000 | — | — | — | **238.34 ms** | 450 ms | Pass |
| Full dataset scan (no filters) | 35,000 | 8.87 ms | 29.61 ms | 0.02 ms | **38.51 ms** | 200 ms | Pass |
| Text search (`"Saffron"`) | 2,224 | 9.44 ms | 1.73 ms | 0.00 ms | **11.18 ms** | 200 ms | Pass |
| Zone filter (`"Downtown Core"`) | 4,301 | 4.92 ms | 2.47 ms | 0.00 ms | **7.40 ms** | 200 ms | Pass |
| Delayed sorted by ETA desc | 6,100 | 5.13 ms | 4.08 ms | 0.00 ms | **9.21 ms** | 200 ms | Pass |
| Oversized query + out-of-bounds page | 0 | 2.86 ms | 0.00 ms | 0.04 ms | **2.90 ms** | 200 ms | Pass |

### Measured Multi-Environment Builds

| Mode | Target | Source Maps | Minify | Build Time | Main JS (gzip) | `vendor-react` (gzip) | `index.css` (gzip) |
| :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: |
| `development` | `esnext` | Yes | No | 626 ms | 84.86 kB (14.09 kB) | 937.26 kB (183.78 kB) | 26.99 kB (5.44 kB) |
| `staging` | `es2022` | Yes | `esbuild` | 807 ms | 45.50 kB (10.62 kB) | 406.91 kB (124.28 kB) | 22.76 kB (5.42 kB) |
| `production` | `es2020` | No | `esbuild` | 835 ms | 45.45 kB (10.57 kB) | 406.97 kB (124.26 kB) | 24.91 kB (5.90 kB) |

All builds emit content-hashed filenames (`assets/[name]-[hash].js` / `[extname]`), split CSS (`cssCodeSplit: true`), inline assets under `4096` bytes (`src/assets/brand-mark.svg`), and keep every chunk under the `600 kB` warning limit in staging and production. Lazy `React.lazy()` views split `PerformanceView` (9.12 kB) and `ConfigView` (5.10 kB) out of the initial entry bundle.

## Design Notes

- **Deterministic Seeding**: `src/data/seedDeliveries.ts` uses a `mulberry32` PRNG so every run and CI test reproduces identical orders, zones, ETAs, and timestamps.
- **Single-Pass Engine**: `src/utils/deliveryEngine.ts` computes status counts, filtered rows, gross value, and mean active ETA in a single loop over the 35,000 records, using a precomputed lowercase `searchIndex` string per record to avoid repeated allocations during typing.
- **Upfront Input Validation**: `src/utils/validation.ts` sanitizes `null`/`undefined`/non-string queries, strips control characters, caps oversized queries at `maxQueryLength`, allow-lists status/zone/sort enums, and clamps out-of-bounds `page` and `pageSize` values with user-facing notices.
- **ErrorBoundary Isolation**: `src/components/ErrorBoundary.tsx` wraps each lazy-loaded section with safe text-only error rendering and a one-click reset action. A "Simulate Render Error" control is available inside the Configuration tab to test recovery live.
- **CI Verification**: `.github/workflows/ci.yml` runs on every `push` (`on: push`), executing `npm ci`, `npm run typecheck`, `npm test` (14 Vitest edge-case and performance budget tests), and all three environment builds.

## Security Check

- **XSS & Safe Rendering**: Zero uses of `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or dynamic `Function` constructors. All user queries, record fields, and ErrorBoundary messages render strictly through React text nodes. Malicious inputs like `<script>alert("xss")</script>` are treated as literal search strings and tested in Vitest.
- **URL Validation**: `resolveRuntimeConfig()` validates `VITE_API_BASE_URL` via `new URL(...)` and rejects non-`http:`/`https:` schemes (e.g., `javascript:`).
- **Environment-Secret Hygiene**: Only public configuration variables use the `VITE_` prefix. No API keys, tokens, or credentials exist in `.env.development`, `.env.staging`, `.env.production`, or client source code. `.gitignore` blocks `.env`, `.env.local`, and `.env.*.local`.
- **Input Bounds**: Control characters are stripped, query length is capped at 80 characters, page sizes are capped at 100 rows, and invalid sort/filter keys fall back to safe allow-listed defaults.

## Trade-Offs Report

1. **Precomputed `searchIndex` vs. on-the-fly field matching**: Storing one normalized lowercase string per record adds modest heap memory (~4–5 MB for 35,000 records) but keeps text search under ~10 ms on the main thread without introducing an external indexing library.
2. **Synchronous main-thread filtering vs. Web Worker**: With total query latency around 7–39 ms across 35,000 records, synchronous filtering avoids message-passing serialization overhead and keeps pagination instant. If the dataset grows past ~150,000 records, moving `queryDeliveries` into a Web Worker would protect input responsiveness.
3. **Client-side seeding vs. backend cursor pagination**: Seeding 35,000 rows locally guarantees reproducible offline demos and deterministic CI benchmarks (~238 ms initial cost). Production deployments serving live orders should replace the seed loader with server-side indexed filtering and cursor pagination.
4. **Pagination vs. DOM virtualization**: Fixed pages (10–100 rows, default 25) keep the DOM tiny, support accessible table semantics and keyboard navigation, and avoid scroll-container clipping compared with virtualized tables.
5. **Runtime `vite: ^8.3.0` (Rolldown)**: The workspace ships Vite 8, which executes the Rollup-compatible `manualChunks(id)` function, `cssCodeSplit`, `assetsInlineLimit`, `chunkSizeWarningLimit`, and hashed filename templates identically to Vite 6 configurations while building in under 1 second.
