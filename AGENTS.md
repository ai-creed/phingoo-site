# Agents guide — phingoo-site

The product site for Phingoo, a desktop app for running coding agents in parallel across Git worktrees. Served at
phingoo.app. Pages: `/`, `/support`, `/privacy` and a 404 page.

## Sources of truth

- Spec: `docs/specs/2026-12-18-phingoo-app-site-design.md`. It records every decision; read it before changing scope.
- Mockups: `docs/design/mockups/`. They decide layout, copy and look. The mockup-only markers (yellow TO CONFIRM tags,
  the "Mockup draft" box) are not built. The mockup folder is reference only: never edit, lint or format it.
- Download data comes from the latest GitHub release of `ai-creed/phingoo` at build time. Never hardcode a version or
  a download URL.

## Stack

- Astro, static output. pnpm (`packageManager` pinned, same version as the phingoo repo).
- One Cloudflare Worker (`wrangler.toml` with an `[assets]` block). The Worker script handles the redirects in the spec
  and falls through to the static assets for everything else.
- Design tokens are the Phingoo app's TUI dark tokens. No light theme. No new typefaces beyond the self-hosted Meslo.

## Voice

- Sentence case everywhere.
- Very short copy: people don't read. One short line per block. Lead with what the visitor gets.
- No emojis. No marketing adjectives.
- The product is "Phingoo"; the phone app is "Phingoo Mobile" (coming soon until a store URL is set in
  `src/site.config.ts`).

## Privacy rules for the site

- No analytics, no cookies, no tracking, no download counting. Don't add third-party scripts or fonts.
- The privacy page states only facts the spec lists. Any change to what the apps collect or send updates the page and
  its `updated` date.

## Code

- ESLint (`eslint-plugin-astro`), Prettier (`prettier-plugin-astro`) and `.editorconfig`: tabs, double quotes,
  semicolons, multiline trailing commas, Markdown print width 120. Format source only, never build output.
- Test-driven: write the failing test first. Pure logic (release data, platform detection, Worker redirects) gets unit
  tests; page behaviour gets Playwright tests.
- Tests leave no files behind: temp folders go under one root per run that is removed at the end.
- Comments explain a non-obvious why. Never narrate the code.
- Use Playwright's own browsers (chrome-headless-shell) for checks and screenshots, never the installed Google Chrome.

## Workflow

- Run the same checks CI runs before calling work done (lint, format check, typecheck, tests, build, e2e).
- Conventional commits (`feat:`, `fix:`, `chore:`, `docs:`). No Co-Authored-By trailers.
- Don't push, deploy, create PRs, or edit other repos (phingoo, ai-creed) from here unless the owner asks.
