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

CI runs `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e`.

## Release data

`pnpm build` and `pnpm dev` read the latest release of `ai-creed/phingoo` from the GitHub API. Set `GITHUB_TOKEN` to
avoid the API's anonymous rate limit.

Tests read `tests/fixtures/release-v2.1.0.json` instead, through `PHINGOO_RELEASE_FIXTURE` (a JSON file path). Vitest
and the Playwright web server set it. Never set it for a deploy build.

## Phingoo Mobile store links

Set `mobile.ios` or `mobile.android` in `src/site.config.ts` to the store URL, then deploy. The Mobile section shows
that store's badge and the hero link becomes "Get Phingoo Mobile". Leave a value `null` while that store is coming soon.

## Privacy date

The privacy page's "Last updated" date is `PRIVACY_UPDATED` in `src/content/privacy.ts` (`YYYY-MM-DD`). Set it to the day
the site goes live on phingoo.app (edit it in the launch PR if the date slips). After launch, change it only when what
the apps collect or send changes, and update the page with it.

## Deploy and launch

`deploy.yml` deploys on a push to `master`, on a `phingoo-release` dispatch from the phingoo release workflow, and by
hand (`workflow_dispatch`). Setup outside this repo (Cloudflare, DNS, secrets, the phingoo and ai-creed changes, live
checks) is in the [launch runbook](docs/owner/launch-runbook.md).
