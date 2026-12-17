# phingoo-site

The product site for [Phingoo](https://github.com/ai-creed/phingoo), served at phingoo.app.

Astro static output, served by one Cloudflare Worker with static assets. The design spec is
`docs/specs/2026-12-18-phingoo-app-site-design.md`; the approved mockups are in `docs/design/mockups/`.

## Commands

Node 24 (`.nvmrc`) and pnpm 10.33.0 (`packageManager`).

| Command             | What it does                               |
| ------------------- | ------------------------------------------ |
| `pnpm install`      | Install dependencies                       |
| `pnpm dev`          | Start the dev server                       |
| `pnpm build`        | Build the static site into `dist/`         |
| `pnpm preview`      | Serve the built site                       |
| `pnpm lint`         | ESLint                                     |
| `pnpm format`       | Format source with Prettier                |
| `pnpm format:check` | Check formatting                           |
| `pnpm typecheck`    | `astro check`                              |
| `pnpm test`         | Unit tests (Vitest)                        |
| `pnpm test:e2e`     | Page tests (Playwright) against the Worker |
