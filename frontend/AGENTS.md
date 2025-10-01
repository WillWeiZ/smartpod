# Repository Guidelines

## Project Structure & Module Organization
Source lives under `src/`; the App Router pages are in `src/app` with segment layouts for analytics, freight, map, and reports. Shared UI is grouped under `src/components`, with primitives in `src/components/ui` and feature blocks in `dashboard`, `map`, and `reports`. Hooks that coordinate data fetching or stateful logic sit in `src/hooks`, while `src/services` wraps database and freight calculations on top of `better-sqlite3`. Keep integration helpers in `src/lib` (database bootstrap, AMap client) and pure helpers in `src/utils`. Static assets belong in `public/`; local SQLite data is read from `../database/smartpod.db`.

## Build, Test, and Development Commands
- `npm run dev` — launch the Next.js dev server with Turbopack at http://localhost:3000.
- `npm run build` — produce an optimized bundle for deploy previews.
- `npm run start` — serve the production build locally for smoke tests.
- `npm run lint` — run ESLint with the Next.js core-web-vitals preset; treat warnings as issues to resolve.

## Coding Style & Naming Conventions
Write in TypeScript with ES2022 modules and React Server/Client Components. Prefer 2-space indentation. Name components and files with PascalCase (`FreightSummary.tsx`), utilities and hooks with camelCase (`useStatistics.ts`). Tailwind utility classes belong in the `className` string; extract shared styling into the UI primitives before introducing custom CSS.

## Testing Guidelines
A formal test runner is not wired yet; add unit or integration tests alongside features under `src/__tests__` or colocated `*.test.ts(x)` files once tooling is introduced. For now, rely on focused manual QA, component-level story checks, and linting. Document any new testing setup in this guide and add an npm script (`npm run test`) when the runner is added.

## Commit & Pull Request Guidelines
Existing history shows short, descriptive summaries (e.g., "前端页面设计完成"). Use imperative, feature-focused titles. Group related changes per commit, and include schema or config updates explicitly. Pull requests should describe motivation, list major changes, call out database or environment impacts, and attach screenshots or clips for UI updates. Reference tracking issues and note any follow-up tasks before requesting review.

## Security & Configuration Tips
Store sensitive values such as `NEXT_PUBLIC_AMAP_API_KEY` in `.env.local`; never commit credentials. Confirm the SQLite database path in `src/lib/database.ts` before running builds, and avoid shipping the raw `.db` file to production artifacts. Review third-party script usage (e.g., the AMap loader) for CSP compatibility when deploying.
