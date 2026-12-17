# phingoo.app product site Implementation Plan

**Goal:** Build the phingoo.app site (`/`, `/support`, `/privacy`, 404) as static Astro output served by one Cloudflare
Worker that also answers the spec's redirects, with CI and a deploy workflow that rebuild from the latest GitHub release.

**Architecture:** Astro builds static pages at build time, reading the latest `ai-creed/phingoo` release from the GitHub
API through `src/lib/release.ts`. Pure TypeScript modules decide platform detection, hero links, mobile state, redirects
and the hero mock's steps; thin browser and Worker wrappers apply them. One Worker (`src/worker/index.ts`) runs before the
static assets, redirects by exact host and path, passes unlisted ai-creed.dev paths to the ai-creed origin and hands
everything else to the assets binding.

**Tech Stack:** Astro 6 (static), TypeScript, Vitest, Playwright (chrome-headless-shell), Cloudflare Workers with static
assets (Wrangler 4), pnpm 10.33.0, Node 24, ESLint (`eslint-plugin-astro`, `typescript-eslint`), Prettier
(`prettier-plugin-astro`), GitHub Actions, actionlint.

**Spec:** `docs/specs/2026-12-18-phingoo-app-site-design.md`. The builder reads both. The mockups in
`docs/design/mockups/` decide layout, copy and look.

## Global Constraints

- Build only inside `phingoo-site`. Don't edit the phingoo or ai-creed repos. Don't deploy, push, create PRs, add routes,
  DNS records or secrets. Write the deploy workflow and validate it, but don't run it (spec Scope; AGENTS.md Workflow).
- Never edit, lint or format `docs/design/mockups/`. It is reference only (AGENTS.md).
- Never hardcode a version or a download URL in `src/`. Download data comes from the latest release at build time
  (AGENTS.md). The test fixture is the only exception, and only tests read it.
- Static output. One Cloudflare Worker with an `[assets]` block. `html_handling = "drop-trailing-slash"`,
  `not_found_handling = "404-page"` (spec Hosting).
- Use only the mockups' TUI dark tokens. No light theme. Self-host only Meslo
  (`meslo-lg-m-dz-powerline-regular.ttf`). The UI font is the system monospace stack. No other typefaces.
- No analytics, cookies, tracking, download counting, third-party scripts or third-party fonts (AGENTS.md; spec
  Non-goals).
- Voice: sentence case, one short line per block, no emojis, no marketing adjectives. Mockup copy is used as written,
  except where the spec changes it.
- Product names: "Phingoo" and "Phingoo Mobile".
- Don't build the mockup-only markers (`.confirm` "TO CONFIRM" tags, the privacy "Mockup draft" box).
- Pin `packageManager: "pnpm@10.33.0"` and Node 24, the same as the phingoo repo (`package.json` there and
  `pr-gate.yml` `node-version: "24"`).
- Formatting: ESLint with `eslint-plugin-astro`, Prettier with `prettier-plugin-astro`, and the existing `.editorconfig`.
  Tabs, double quotes, semicolons, multiline trailing commas, Markdown print width 120. Format source only, never build
  output (`dist/`, `.astro/`, `.wrangler/`) or the mockups.
- TDD: write the failing test first. Pure logic (release data, platform detection, Worker redirects, and also the mobile
  state, hero view and hero mock steps) gets unit tests. Page behaviour gets Playwright tests (AGENTS.md Code).
- Tests leave no files behind. Each Vitest and Playwright run puts its temp folders under one root that is removed at the
  end. Keep nested paths short, because macOS caps Unix socket paths at 104 bytes (AGENTS.md; user CLAUDE.md).
- Run checks and screenshots in Playwright's own chrome-headless-shell. Never launch the installed Google Chrome.
- Comments explain a non-obvious why. They never narrate the code.
- Conventional commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`, `ci:`). No Co-Authored-By trailers.
- Before calling work done, run what CI runs: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build
&& pnpm test:e2e`, plus `actionlint`.

## Review Focus

1. Decoy assets on the real release: `phingoo-2.1.0-x64-Setup.exe.blockmap`, `phingoo-2.1.0-arm64.dmg`,
   `phingoo-2.1.0-universal-mac.zip` and `phingoo-2.1.0-x64-win.zip` sit beside the three wanted files. Each platform must
   match by exact name only. Test: Task 2 `picks exact asset names among decoys`.
2. `www.phingoo.app/support` names a path that exists as an asset. By default, Workers serve the matching asset without
   running the script, so the 301 would never fire. Expected: the Worker runs first on every request. Test: Task 5
   `wrangler.toml runs the worker before assets` (and the live check in the runbook).
3. Chromium on an Apple Silicon host reports real `userAgentData` client hints even when the user agent string is
   emulated, so a "Windows without client hints" test could quietly get `arm`. Expected: the e2e tests control the hints
   themselves. Test: Task 10 `windows without client hints sends the hero to #download`.
4. A fixture-built site must never deploy. The e2e build uses fixture data. If it wrote to `dist/`, a deploy run would
   publish the fixture. Expected: the e2e build writes to `<run root>/dist`, a folder under the e2e run's temp root, and
   `dist/` always comes from the API. Test: Task 7 `e2e server builds into the run root with the fixture` and Task 13
   `deploy deploys dist built by the checks`.
5. With JavaScript off, an empty hero mock would leave a 300px blank box. Expected: the payoff state is in the static
   HTML. Test: Task 9 `hero mock shows the payoff state without javascript`.

## Coverage

| Requirement                                                                                                                                                      | Task        | Test                                                                                                                                                                                                                    | Rejects                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Astro, static output; Node and pnpm match phingoo (Hosting)                                                                                                      | 1           | `toolchain pins match phingoo` (unit, reads `package.json`, `.nvmrc`, `astro.config.mjs`)                                                                                                                               | Leaves `output: "server"` or no pnpm pin                                                       |
| One Worker with `[assets]`; the script handles the redirects and falls through to assets (Hosting)                                                               | 5           | `wrangler.toml declares assets and the worker entry`; Worker handler tests                                                                                                                                              | —                                                                                              |
| No trailing slash; `drop-trailing-slash`; `404-page` (Hosting)                                                                                                   | 5, 7        | `wrangler.toml asset handling`; e2e `trailing slash redirects to the bare path`, `unknown path shows the 404 page with status 404`                                                                                      | Serves `/support/` with 200; serves 404 page with status 200                                   |
| Canonical URLs have no trailing slash (Hosting)                                                                                                                  | 7           | e2e `every page has its metadata` (exact canonicals)                                                                                                                                                                    | Canonical `https://phingoo.app/support/`                                                       |
| Pages `/`, `/support`, `/privacy`, 404 built from the mockups; AC1                                                                                               | 7, 8, 9, 11 | Manual side-by-side review at 390 and 1440 (Task 12, Step 3); e2e page tests                                                                                                                                            | —                                                                                              |
| 404: short message, links to home, download, support (Pages)                                                                                                     | 7           | e2e `404 page links home, download and support`                                                                                                                                                                         | Links only home                                                                                |
| Design tokens from the mockups; only Meslo self-hosted; system mono UI (Pages rules)                                                                             | 7           | `only meslo is self-hosted` (unit: no other font files under `src/`, `public/`; CSS `--font-ui` stack equals the mockup's)                                                                                              | Ships SF Mono or a web font                                                                    |
| Sentence case; mockup copy; new copy one short line (Pages rules)                                                                                                | 7–11        | Manual review (Task 12, Step 3) against mockups                                                                                                                                                                         | —                                                                                              |
| Nav: brand, How it works, Mobile, GitHub, outlined Download (Pages rules)                                                                                        | 7           | e2e `nav and footer links on every page` (exact link texts and hrefs, every page)                                                                                                                                       | Inner pages keep `index.html#how`                                                              |
| Footer: brand, "Made by ai-creed", license link; Product, Help, Company columns; no Terms (Pages rules)                                                          | 7           | same e2e (exact column contents, no "Terms" anywhere)                                                                                                                                                                   | Footer of one page differs; adds Terms                                                         |
| Each page: own title, description, canonical, OG and Twitter tags; one 1200×630 social image; favicon and apple-touch icon from phingoo marks (Pages rules; AC9) | 7           | e2e `every page has its metadata`; unit `og image is 1200×630`; e2e `favicon and touch icon load`                                                                                                                       | Two pages share a title; image tag on home only                                                |
| Mockup-only markers not built (Pages rules)                                                                                                                      | 7, 11       | e2e `no mockup-only markers` (no `.confirm`, no "Mockup draft", no "TO CONFIRM" on any page)                                                                                                                            | Keeps the privacy draft box                                                                    |
| No horizontal scroll from 320px up; breakpoints 900 and 1080 (Pages rules; AC7)                                                                                  | 12          | e2e `no horizontal scroll with every details open` (4 pages × 320, 390, 901, 1080, 1440)                                                                                                                                | Tests home only; leaves details closed                                                         |
| Hero mock: three worktrees with agents; right side shows only the selected terminal, branch and agent in bar (Hero)                                              | 6, 9        | unit `initial state is the payoff`; e2e `top bar shows the selected worktree`                                                                                                                                           | Renders all three terminals                                                                    |
| Hero mock: payoff on load, holds ~2.8s, plays answer and finish, loops, mockup timings (Hero; AC6)                                                               | 6, 10       | unit `steps keep the mockup timings`; e2e `hero mock plays and returns to the payoff`                                                                                                                                   | Shortens the hold; doesn't loop                                                                |
| Reduced motion: payoff and no animation; read once (Hero; AC6)                                                                                                   | 10          | e2e `reduced motion keeps the payoff for 10 seconds` (DOM equal to the payoff at every 100 ms tick from 0 to 10000, CSS animations `none`)                                                                              | Stops the loop but keeps the pulsing dot; keeps looping so the DOM matches only at 0 and 10000 |
| Terminal keeps its newest line visible (Hero)                                                                                                                    | 10          | e2e `terminal shows its newest line` (390 width, at 4000 and 5000 ms)                                                                                                                                                   | Scrolls only on first render                                                                   |
| Below 900px: agent next to branch, rows above terminal (Hero)                                                                                                    | 9           | e2e `narrow hero shows agents beside branches` (390: `.ag-in` visible, sidebar above terminal)                                                                                                                          | —                                                                                              |
| Decorative: `aria-label`, takes no focus (Hero)                                                                                                                  | 9           | e2e `hero mock is labelled and unfocusable`                                                                                                                                                                             | Leaves a focusable link inside                                                                 |
| `?frame=still`, `?os=`, `?arch=` in dev builds only (Hero)                                                                                                       | 10          | e2e `production ignores preview overrides`; manual check under `astro dev` (Task 10, Step 6)                                                                                                                            | Honours `?os=mac` in production                                                                |
| Build-time fetch of `releases/latest`, `GITHUB_TOKEN` when present (Release)                                                                                     | 2           | unit `sends the token when set`, `sends no auth header without a token`, `requests the latest release URL`                                                                                                              | —                                                                                              |
| Returns version without `v`, publishedAt, htmlUrl, one download per platform with labels (Release)                                                               | 2           | unit `parses the v2.1.0 release`                                                                                                                                                                                        | Keeps the `v`                                                                                  |
| Asset names per pattern (Release; AC3)                                                                                                                           | 2           | unit `picks exact asset names among decoys`                                                                                                                                                                             | Matches `.blockmap` or `arm64.dmg` by prefix                                                   |
| Request failure, or any of three assets missing, fails the build naming what is missing (Release; AC2)                                                           | 2           | unit `fails when the request rejects`, `fails on a non-200 answer`, `fails naming the missing mac asset`, `… windows-x64 …`, `… windows-arm64 …`, `names every missing asset`                                           | Fails only when all are missing; message without the name                                      |
| Download buttons link to each `browser_download_url`; "What's new" and "Releases" to releases page (Release; AC3)                                                | 9           | e2e `download rows link the fixture assets and show the version`; e2e nav/footer test for Releases                                                                                                                      | Links the release page instead of the file                                                     |
| Detection order: iPhone/iPad/Android → mobile, Windows, macOS, else other (Platform)                                                                             | 3           | unit `detects …` cases: macOS, Windows, iPhone, iPad, Android, Linux, unknown                                                                                                                                           | Linux check before Android                                                                     |
| Windows arch rules 1–5, first match wins (Platform; AC4)                                                                                                         | 3           | unit `windowsArch` cases listed in Task 3                                                                                                                                                                               | arm/32 → arm64 (the mockup's bug)                                                              |
| Result table: hero button, links, marked row per result (Platform)                                                                                               | 4           | unit `heroView` cases, one per table row                                                                                                                                                                                | Mobile result still shows "Windows" link                                                       |
| Static "other" state before script / no JS (Platform; AC5)                                                                                                       | 9           | e2e `home works without javascript`                                                                                                                                                                                     | Static label "Download for macOS"                                                              |
| Mobile config `{ios, android}`; null → "Coming soon to iOS and Android" + "Mobile coming soon" (Mobile)                                                          | 4           | unit `mobileView` both-null case                                                                                                                                                                                        | —                                                                                              |
| Store URL set → official badge linked, label names the platform still to come or disappears (Mobile)                                                             | 4, 9        | unit `mobileView` ios/android/both; unit `index renders mobile state from site config` (four configs)                                                                                                                   | Shows both badges when only iOS is set                                                         |
| Hero link becomes "Get Phingoo Mobile" → `#mobile` except `other` (Mobile)                                                                                       | 4           | unit `heroView` with store set, every result                                                                                                                                                                            | `other` shows the link                                                                         |
| Switching is a one-line config change (Mobile; AC13)                                                                                                             | 9, 10, 15   | unit `index renders mobile state from site config` (mocks only `site.config`); e2e hero expectations derived from `siteConfig`; Task 15 Step 2 one-edit run                                                             | Index hardcodes the pill text; a test pins `null` so a real store URL blocks deploy            |
| One FAQ source, one wording everywhere (FAQ)                                                                                                                     | 8           | unit `faq source`; e2e `faq questions match the source on both pages`                                                                                                                                                   | Home has "Which platforms?"                                                                    |
| Home shows the five "home" questions, collapsed, in the spec's order (FAQ)                                                                                       | 8, 9        | same e2e (exact list; none open)                                                                                                                                                                                        | Shows six; opens the first                                                                     |
| `/support` shows all, grouped as in support.html, "Does my code leave my computer?" in Your data replacing the old question (FAQ)                                | 8           | e2e `support groups match the mockup` (exact 4 groups and 15 questions in order)                                                                                                                                        | Keeps "What does Phingoo send off my computer?"                                                |
| Native `<details>`/`<summary>` work without JS (FAQ; AC5)                                                                                                        | 8, 9        | e2e `home works without javascript` (toggle) and `support faq toggles without javascript`                                                                                                                               | —                                                                                              |
| `#windows` anchor; home "Windows install help" → `/support#windows` (FAQ)                                                                                        | 8, 9        | e2e `windows help link lands on the open SmartScreen answer`                                                                                                                                                            | Anchor on the group, not the question                                                          |
| Privacy content from privacy.html stating only the listed facts plus the listed controls (Privacy; AC14)                                                         | 11          | unit `privacy page states the settled facts` (each fact), `privacy lists are exact`, `website paragraph is exact`                                                                                                       | Drops the relay line; keeps "If that changes, we'll update this page first"                    |
| Copy exceptions: no "sell or share", no email line, two-step token flow (Privacy; AC14)                                                                          | 11          | unit `privacy applies the copy exceptions`                                                                                                                                                                              | Keeps "sent only to your computer"                                                             |
| "Last updated" from explicit `updated` date shown as "18 December 2026" (Privacy; AC14)                                                                          | 11          | unit `formats the updated date`; unit `privacy shows the updated date from source`                                                                                                                                      | Uses build time                                                                                |
| Redirect table: statuses and targets (Redirects; AC10)                                                                                                           | 5           | unit `redirects …` one test per source, both slash forms                                                                                                                                                                | phingoo.dev → 301                                                                              |
| Query strings dropped from every redirect target (Redirects; AC10)                                                                                               | 5           | unit `drops the query from every redirect` (every table source with `?ref=old`)                                                                                                                                         | Keeps the query on www                                                                         |
| ai-creed.dev: redirect only on the six exact paths; others to origin with `fetch(request)`, never assets (Redirects; AC10)                                       | 5           | unit `passes unlisted ai-creed paths to the origin` (`/projects/phingoo-tools`, `/projects/phingoo/notes`, `/projects/ai-14allx`, `/projects/ai-xavier-2`, `/`)                                                         | Prefix match redirects `/projects/phingoo-tools`                                               |
| phingoo.app requests go to assets (Redirects; AC10)                                                                                                              | 5           | unit `phingoo.app goes to assets`, including `/projects/phingoo` on phingoo.app                                                                                                                                         | —                                                                                              |
| Routes list (owner applies)                                                                                                                                      | 14          | Runbook lists the exact six route patterns and custom domain; manual check                                                                                                                                              | —                                                                                              |
| `ci.yml` on PRs and pushes with the seven checks (Rebuilds)                                                                                                      | 13          | unit `ci runs the shared checks on pull requests and pushes`; `checks action runs the seven checks in order`                                                                                                            | Skips e2e                                                                                      |
| `deploy.yml` three triggers, same checks then `wrangler deploy`, two secrets (Rebuilds; AC11)                                                                    | 13          | unit `deploy triggers`, `deploy runs the checks before wrangler deploy`, `deploy uses the two cloudflare secrets`                                                                                                       | Deploys in a job that doesn't need the checks                                                  |
| One concurrency group, `cancel-in-progress: false` (Rebuilds; AC11)                                                                                              | 13          | unit `deploy queues and never cancels`                                                                                                                                                                                  | `cancel-in-progress: true`                                                                     |
| Every run checks out `master` tip in the group, checks, builds and deploys that revision, logs SHA (Rebuilds; AC11)                                              | 13          | unit `deploy checks out master, not the trigger sha`; `deploy deploys dist built by the checks`                                                                                                                         | `ref: ${{ github.sha }}`; rebuilds after e2e from fixture                                      |
| phingoo `release.yml` change, removals, token scope (AC12; Decision 5)                                                                                           | 14          | Out of this repo (spec Scope). Runbook gives the owner the exact steps and the step snippet                                                                                                                             | —                                                                                              |
| ai-creed.dev launch-day changes; launch order (spec)                                                                                                             | 14          | Owner work. Runbook restates them                                                                                                                                                                                       | —                                                                                              |
| AC8: at 1440×900, "Works with" row fully inside first screen                                                                                                     | 9           | e2e `works with row is above the fold at 1440×900`                                                                                                                                                                      | —                                                                                              |
| AC15: lint and format baseline, source only, in CI                                                                                                               | 1, 13       | unit `prettier and editorconfig follow the baseline`; unit `formatting ignores build output and mockups`; CI composite runs lint and format check                                                                       | Formats `dist/` or the mockups                                                                 |
| AC16: tests leave no files behind                                                                                                                                | 1, 7, 15    | unit `temp root is created and removed`; unit `run root is removed after success and failure`, `cleans only paths the run created`; Task 15 `git status --porcelain --ignored` identical before and after the test runs | Leaves `test-results/.last-run.json`; deletes a `.wrangler/` that existed before the run       |
| Caching: HTML not cached long (Left to builder)                                                                                                                  | 7           | e2e `html revalidates, hashed assets are immutable`                                                                                                                                                                     | —                                                                                              |
| Verification list, local set (spec Verification)                                                                                                                 | 15          | Task 15 runs the CI set plus actionlint on the committed tree                                                                                                                                                           | —                                                                                              |
| Preview: each page at the five widths with macOS, Windows and iPhone UAs (spec Verification)                                                                     | 12          | e2e `preview: <page> at <width> as <ua>` (4 pages × 5 widths × 3 UAs, against `wrangler dev`)                                                                                                                           | Checks home only; one UA                                                                       |
| Live-domain checks (spec Verification)                                                                                                                           | 14          | Runbook holds them for the owner                                                                                                                                                                                        | —                                                                                              |

## Plan decisions

1. **Routes live in the Cloudflare dashboard, not in `wrangler.toml`.** The spec's Scope gives routes to the owner, and
   Launch order adds them in two stages (step 2 phingoo zones, step 4 ai-creed.dev). A deploy from git can't stage
   them. The redirect logic, which Decision 7 is about, lives in git in the Worker. `wrangler.toml` sets
   `workers_dev = true` and declares no `routes`, so `wrangler deploy` leaves dashboard routes alone. The runbook lists
   the exact patterns.
2. **Astro output shape:** `output: "static"`, `build.format: "file"`, `trailingSlash: "never"`,
   `site: "https://phingoo.app"`. The output is `index.html`, `support.html`, `privacy.html` and `404.html`, which
   `drop-trailing-slash` serves at `/support` and `/privacy`.
3. **`run_worker_first = true`** in `[assets]`, so host redirects run even when the path names an asset (Review Focus 2).
4. **Test data:** `getRelease()` reads `PHINGOO_RELEASE_FIXTURE` (a JSON file path) when set, otherwise the API. Only
   Vitest and the Playwright web server set it. The fixture is the real v2.1.0 API answer, trimmed to the fields used,
   with every asset that endpoint returns (10 at review time).
   - The fixture is captured from `GET /repos/ai-creed/phingoo/releases/tags/v2.1.0`, so it doesn't change when a newer
     release ships.
   - `pnpm test:e2e` runs `scripts/run-e2e.mjs`. The script creates the run root before Playwright starts.
   - The Playwright web server builds into `<run root>/dist` and serves it with
     `wrangler dev --assets <run root>/dist --port 8788`, so the e2e tests exercise the real Worker and asset settings.
5. **Request retry:** three attempts, a 10-second timeout each (`AbortSignal.timeout(10_000)`), waiting 1s then 2s. The
   last failure throws. A 404 or 5xx counts as a failure. Only network errors and 5xx are retried.
6. **FAQ wording where the mockups differ:** one source.
   - "Which platforms are supported?" (the spec's wording) uses the support answer.
   - "Does my code leave my computer?" uses the answer of the support question it replaces ("Update checks to GitHub, …
     Read the privacy page."), per "keeping that answer".
   - The home order is the spec's list.
   - On `/support`, the first question ("Is Phingoo free?") renders `open`, as in support.html. Home renders all
     collapsed.
   - Links in answers point to `/privacy` and `/support#data` (privacy "See how").
7. **`/support#windows` opens its answer:** a few lines of inline script on `/support` set `open` on the `<details>`
   whose id matches `location.hash`, on load and on `hashchange`. Without JS the anchor still scrolls to the question.
8. **404 page:** eyebrow "404", h1 "Page not found.", lede "This page doesn't exist.", then links "Home" (`/`),
   "Download" (`/#download`) and "Support" (`/support`). AC9 says every page, so its canonical is
   `https://phingoo.app/404`.
9. **Titles and descriptions:**
   - `/`: "Phingoo · Run coding agents in parallel" / "Run coding agents in parallel, each in its own Git worktree, with
     built-in terminals and diff review."
   - `/support`: "Support · Phingoo" / "Answers to common questions and how to reach us."
   - `/privacy`: "Privacy · Phingoo" / "What Phingoo, Phingoo Mobile and phingoo.app keep and send."
   - 404: "Page not found · Phingoo" / "This page doesn't exist."
   - `twitter:card` is `summary_large_image`. `og:image` is `https://phingoo.app/og.png` (1200×630).
10. **Social image:** a static `public/og.png`, made once by `scripts/make-og.mjs`. The script opens the dev server's
    `/?frame=still&os=other` in chrome-headless-shell at 1200×630, hides the nav, CTA and "Works with" row, and
    screenshots the headline over the app mock.
11. **Icons:**
    - Favicon: two `<link rel="icon">` tags. `phingoo-mark-dark.png` for `(prefers-color-scheme: light)` and
      `phingoo-mark-light.png` for `(prefers-color-scheme: dark)`, each resized to 64×64 with `sips`.
    - `apple-touch-icon.png`: `phingoo-mark-light.png` resized to 180×180. Its transparent background shows black on
      iOS, the colour the light mark is made for.
12. **Hero mock markup:** Astro renders the payoff state into the HTML (Review Focus 5). The script then takes over. The
    container gets `role="img"` with the mockup's `aria-label`, so the label is announced.
13. **Caching:** `public/_headers` gives HTML `Cache-Control: public, max-age=0, must-revalidate`, and `/_astro/*`
    `public, max-age=31536000, immutable` (it uses `! Cache-Control` to drop the default). The Meslo font is imported
    from `src/assets/fonts/` through CSS, so Vite hashes it into `/_astro/`.
14. **Workflows:**
    - A composite action `.github/actions/checks/action.yml` runs the seven checks. `ci.yml` and `deploy.yml` both use
      it, so "same checks" holds by construction.
    - `ci.yml` also has an `actionlint` job. Deploy validates code, not workflows.
    - `deploy.yml` deploys the `dist/` its own checks step built from the API. No separate rebuild.
15. **Privacy token wording** (Phingoo Mobile → Notifications): "Your phone sends its notification token to your paired
    computer, inside the encrypted channel. Your computer passes it to Expo's push service only to wake your phone
    (see <a href="#sent">What leaves your computer</a>)." Two short sentences, one per step.
16. **Mobile copy:**
    - Pill text: "Coming soon to iOS and Android". With iOS set: "Coming soon to Android". With Android set: "Coming
      soon to iOS". With both set: no pill.
    - Badges: Apple's "Download on the App Store" black SVG and Google's "Get it on Google Play" PNG. Both are
      downloaded from the brand pages into `public/badges/`, with alt text "Download on the App Store" and "Get it on
      Google Play". App Store first.
17. **Hero meta links:** the version shows as plain text "v2.1.0". "What's new" links to the releases page. "Windows",
    "macOS" and the mobile link go to `#download`, `#download` and `#mobile`, as in the mockup.
18. **Owner runbook:** `docs/owner/launch-runbook.md` holds everything outside this repo. That is the route patterns,
    DNS, secrets, the phingoo `release.yml` step (AC12), the ai-creed changes, the launch order and the live checks, all
    copied from the spec. The plan builds no code for those.
19. **Toolchain:** `.nvmrc` holds `24`, `engines.node` is `>=24`, `packageManager` is `pnpm@10.33.0`, Astro `^6`,
    Wrangler `^4`, `compatibility_date = "2026-12-01"`.
20. **E2E run root:** `scripts/run-e2e.mjs` owns the run's files, because Playwright starts `webServer` before
    `globalSetup` runs.
    - Before starting, it records which of `.wrangler/`, `.astro/`, `test-results/` and `playwright-report/` already
      exist.
    - It calls `createTempRoot("pgs-e2e")`, which sets `TMPDIR`, and exports the root as `PGS_E2E_ROOT`.
    - It spawns `playwright test`, forwarding arguments, with `outputDir` under the root. That is also where
      `.last-run.json` goes. The reporter is `list`, so no HTML report is written.
    - In a `finally` (also on SIGINT and SIGTERM), it removes the root and only those four paths that did not exist
      before the run. Then it exits with Playwright's code.
21. **Privacy website paragraph:** "phingoo.app is hosted on Cloudflare. The site sets no cookies and runs no analytics."
    The spec's fact (Cloudflare hosting, no cookies, no analytics) is all it says. The mockup's IP-processing clause and
    its advance-notice promise ("If that changes, we'll update this page first") are not listed facts, so they are
    dropped under the spec's "states only these settled facts".

---

### Task 1: Project scaffold, tooling and test hygiene

**Files:**

- Create: `package.json`, `pnpm-lock.yaml`, `.nvmrc`, `astro.config.mjs`, `tsconfig.json`, `eslint.config.mjs`,
  `.prettierrc.json`, `.prettierignore`, `vitest.config.ts`, `tests/support/temp-root.ts`, `src/env.d.ts`
- Modify: `README.md` (commands)
- Test: `tests/unit/toolchain.test.ts`, `tests/unit/temp-root.test.ts`, `tests/unit/formatting.test.ts`

**Interfaces:**

- Produces: scripts `dev`, `build` (`astro build`), `preview`, `lint` (`eslint .`), `format` (`prettier -w .`),
  `format:check` (`prettier -c .`), `typecheck` (`astro check`), `test` (`vitest run`), `test:e2e`
  (`node scripts/run-e2e.mjs`, added in Task 7).
- Produces: `tests/support/temp-root.ts`: `export function createTempRoot(prefix: string): () => void`. It makes
  `/tmp/<prefix>-XXXXXX` (`os.tmpdir()` on Windows), points `TMPDIR` (plus `TEMP` and `TMP` on Windows) at it, and
  returns a teardown that restores the variables and removes the folder. Same shape as piirax's `vitest.temp-dir.ts`.
- Produces: `vitest.config.ts` uses `getViteConfig` from `astro/config`, includes `tests/unit/**/*.test.ts`, sets
  `globalSetup` to a file that calls `createTempRoot("pgs-unit")`, and sets
  `env.PHINGOO_RELEASE_FIXTURE = "tests/fixtures/release-v2.1.0.json"`.

- [ ] **Step 0: Bootstrap the test runner**
  - Create `package.json` with `packageManager`, `"type": "module"`, the `test` script and dev dependencies `vitest`,
    `prettier`, `prettier-plugin-astro` and `typescript`.
  - Create a bare `vitest.config.ts` that includes `tests/unit/**/*.test.ts`.
  - Run `pnpm install`.
  - Run `pnpm test`: it reports "No test files found". The runner works, so the next step's run reaches the tests.
- [ ] **Step 1: Write the failing tests**
  - `toolchain pins match phingoo`: `package.json.packageManager === "pnpm@10.33.0"`, `.nvmrc` trimmed is `"24"`, and
    `astro.config.mjs` exports `output: "static"`, `build.format: "file"`, `trailingSlash: "never"` and
    `site: "https://phingoo.app"` (import the config's default export).
  - `temp root is created and removed`: call `createTempRoot("pgs-t")`, assert that `process.env.TMPDIR` changed, that
    the folder exists and that its path is under 40 characters. Write a file in it, call the teardown, then assert the
    folder is gone and `TMPDIR` has its old value.
  - `prettier and editorconfig follow the baseline`: `.prettierrc.json` has `useTabs: true`, `singleQuote: false`,
    `semi: true`, `trailingComma: "all"`, plugins include `prettier-plugin-astro`, and an override for `*.md` has
    `printWidth: 120`.
  - `formatting ignores build output and mockups`: `prettier.getFileInfo(p, { ignorePath: ".prettierignore" })` gives
    `ignored: true` for `dist/index.html`, `.astro/x.ts`, `.wrangler/x.js`, `test-results/x` and
    `docs/design/mockups/index.html`, and `ignored: false` for `src/pages/index.astro` and
    `docs/specs/2026-12-18-phingoo-app-site-design.md`. Assert the same ignore list in the `ignores` of
    `eslint.config.mjs`.
- [ ] **Step 2: Run `pnpm test` and see them fail.** The tests are found and fail on missing files and config.
- [ ] **Step 3: Create the scaffold**
  - Add dev dependencies `astro`, `@astrojs/check`, `typescript`, `vitest`, `@playwright/test`, `eslint`,
    `eslint-plugin-astro`, `typescript-eslint`, `prettier`, `prettier-plugin-astro`, `wrangler`, `yaml`.
  - `eslint.config.mjs`: `typescript-eslint` recommended plus `astro.configs.recommended`.
  - `.prettierignore`: `dist`, `.astro`, `.wrangler`, `test-results`, `playwright-report`, `docs/design/mockups`,
    `pnpm-lock.yaml`, `public/**/*.png`.
  - Switch `vitest.config.ts` to `getViteConfig` with the global setup and env above.
  - Run `pnpm format` once and commit the formatting of the existing Markdown (the spec, AGENTS.md, README.md).
- [ ] **Step 4: Run `pnpm test`, `pnpm lint`, `pnpm format:check`, `pnpm typecheck` and see them pass**
- [ ] **Step 5: Commit** `chore: scaffold astro site with lint, format and test tooling`

### Task 2: Release data from GitHub

**Files:**

- Create: `src/lib/release.ts`, `tests/fixtures/release-v2.1.0.json`
- Test: `tests/unit/release.test.ts`

**Interfaces:**

- Produces:
  ```ts
  export type PlatformKey = "mac" | "windows-x64" | "windows-arm64";
  export interface Download {
  	key: PlatformKey;
  	name: string;
  	url: string;
  	os: string;
  	detail: string;
  }
  export interface Release {
  	version: string;
  	publishedAt: string;
  	htmlUrl: string;
  	downloads: Record<PlatformKey, Download>;
  }
  export const RELEASES_PAGE = "https://github.com/ai-creed/phingoo/releases";
  export class ReleaseError extends Error {}
  export function parseRelease(json: unknown): Release; // throws ReleaseError
  export function fetchRelease(opts?: {
  	fetch?: typeof fetch;
  	token?: string;
  	sleep?: (ms: number) => Promise<void>;
  }): Promise<Release>;
  export function getRelease(): Promise<Release>; // memoised; fixture when PHINGOO_RELEASE_FIXTURE is set, else fetchRelease({ token: process.env.GITHUB_TOKEN })
  ```
- The row fields `os` and `detail` take exact values:
  - `mac`: "macOS" / "Universal · Apple Silicon and Intel · signed".
  - `windows-x64`: "Windows x64" / "Installer · updates automatically".
  - `windows-arm64`: "Windows arm64" / "Zip · updates manually".

- [ ] **Step 1: Write the failing tests**
  - Fixture: capture `GET https://api.github.com/repos/ai-creed/phingoo/releases/tags/v2.1.0`. Keep `tag_name`,
    `published_at`, `html_url`, and `name` / `browser_download_url` for every asset it returns. Don't add or invent
    any.
  - `fixture holds the required files and the decoys`: the fixture's asset names include `phingoo-2.1.0-universal.dmg`,
    `phingoo-2.1.0-x64-Setup.exe`, `phingoo-2.1.0-arm64-win.zip`, `phingoo-2.1.0-x64-Setup.exe.blockmap`,
    `phingoo-2.1.0-arm64.dmg`, `phingoo-2.1.0-universal-mac.zip` and `phingoo-2.1.0-x64-win.zip`.
  - `parses the v2.1.0 release`: `version === "2.1.0"`, `publishedAt === "2026-12-14T16:52:11Z"`,
    `htmlUrl === "https://github.com/ai-creed/phingoo/releases/tag/v2.1.0"`, and the three `os` / `detail` pairs above.
  - `picks exact asset names among decoys`: the URLs are
    `…/download/v2.1.0/phingoo-2.1.0-universal.dmg`, `…/phingoo-2.1.0-x64-Setup.exe` and
    `…/phingoo-2.1.0-arm64-win.zip` (full URLs), and none ends in `.blockmap`, `-arm64.dmg`, `-universal-mac.zip` or
    `-x64-win.zip`.
  - `fails naming the missing mac asset`, `… windows-x64 …`, `… windows-arm64 …`: remove one asset each time. The
    error is a `ReleaseError` whose message contains that asset's exact file name and does not contain the other two.
  - `names every missing asset`: with all three removed, the message contains all three names.
  - `fails when the request rejects`: a fetch stub that always rejects. `fetchRelease` rejects with `ReleaseError`
    after exactly 3 calls (`sleep` stubbed to resolve at once).
  - `fails on a non-200 answer`: a 404 stub rejects after 1 call, with the message containing `404`. A 503 stub rejects
    after 3 calls.
  - `requests the latest release URL`: the stub sees
    `https://api.github.com/repos/ai-creed/phingoo/releases/latest`, with `Accept: application/vnd.github+json`.
  - `sends the token when set` (`Authorization: Bearer t0k`) and `sends no auth header without a token`.
  - `getRelease reads the fixture when PHINGOO_RELEASE_FIXTURE is set`: with a fetch spy installed, the result's
    version is `2.1.0` and the spy is never called.
- [ ] **Step 2: Run `pnpm test tests/unit/release.test.ts`. It fails: the module is missing**
- [ ] **Step 3: Implement `parseRelease`, `fetchRelease` and `getRelease` in `src/lib/release.ts`**
  - Strip a leading `v` from `tag_name`. Match the expected names
    `phingoo-${v}-universal.dmg`, `phingoo-${v}-x64-Setup.exe` and `phingoo-${v}-arm64-win.zip` by strict equality.
  - Retry per Plan decision 5.
  - The error message lists each missing file with its platform key, e.g. `Latest release v2.1.0 is missing:
phingoo-2.1.0-arm64-win.zip (windows-arm64)`.
- [ ] **Step 4: Run the tests and see them pass**
- [ ] **Step 5: Commit** `feat: read download data from the latest phingoo release`

### Task 3: Platform detection

**Files:**

- Create: `src/lib/platform.ts`
- Test: `tests/unit/platform.test.ts`

**Interfaces:**

- Produces:

  ```ts
  export type OsResult = "mac" | "windows" | "mobile" | "other";
  export type WindowsArch = "windows-x64" | "windows-arm64" | null;
  export interface ArchHints {
  	architecture?: string;
  	bitness?: string;
  }
  export function detectOs(userAgent: string): OsResult;
  export function windowsArch(hints: ArchHints | null): WindowsArch;
  export function readWindowsHints(nav: {
  	userAgentData?: { getHighEntropyValues(k: string[]): Promise<ArchHints> };
  }): Promise<ArchHints | null>;
  ```

- [ ] **Step 1: Write the failing tests** (one `it` per case)
  - `detectOs` for real UA strings:
    - macOS Chrome (`Macintosh; Intel Mac OS X 10_15_7`) → `mac`.
    - Windows (`Windows NT 10.0; Win64; x64`) → `windows`.
    - iPhone (`iPhone; CPU iPhone OS 18_0 like Mac OS X`) → `mobile`.
    - iPad (`iPad; CPU OS 18_0 like Mac OS X`) → `mobile`.
    - Android (`Linux; Android 15; Pixel 9`) → `mobile`.
    - Linux (`X11; Linux x86_64`) → `other`.
    - Empty string → `other`.
    - iPad desktop mode (a Macintosh UA) → `mac`.
  - `windowsArch`, the spec's rules with their AC4 cases:
    - `null` → `null` (rule 1).
    - `{arm,"32"}` → `null` and `{x86,"32"}` → `null` (rule 2).
    - `{arm,"64"}` → `"windows-arm64"`, `{arm}` (absent) → `"windows-arm64"`, `{arm,""}` → `"windows-arm64"` (rule 3).
    - `{x86,"64"}` → `"windows-x64"` (rule 4).
    - `{x86}` → `null`, `{x86,""}` → `null`, `{architecture:""}` → `null` (rule 5).
  - `readWindowsHints`:
    - No `userAgentData` → `null`.
    - `getHighEntropyValues` rejects → `null`.
    - It resolves `{architecture:"arm", bitness:"64"}` → the same object, and the call was given
      `["architecture","bitness"]`.
- [ ] **Step 2: Run them and see them fail**
- [ ] **Step 3: Implement the three functions in `src/lib/platform.ts`**
  - Test mobile with `/iPhone|iPad|Android/` before `/Windows/` and before `/Macintosh|Mac OS X/`.
  - `windowsArch` applies rules 1–5 in order.
- [ ] **Step 4: Run them and see them pass**
- [ ] **Step 5: Commit** `feat: detect the visitor's platform and windows architecture`

### Task 4: Mobile state, site config and hero view

**Files:**

- Create: `src/site.config.ts`, `src/lib/mobile.ts`, `src/lib/hero.ts`
- Test: `tests/unit/mobile.test.ts`, `tests/unit/hero.test.ts`

**Interfaces:**

- Consumes: `OsResult` and `WindowsArch` (Task 3), `PlatformKey` and `RELEASES_PAGE` (Task 2).
- Produces:

  ```ts
  // site.config.ts
  export interface MobileConfig {
  	ios: string | null;
  	android: string | null;
  }
  export const siteConfig: { url: "https://phingoo.app"; mobile: MobileConfig }; // both null
  // mobile.ts
  export interface MobileView {
  	badges: { store: "ios" | "android"; href: string }[];
  	pill: string | null;
  	heroLink: { text: "Mobile coming soon" | "Get Phingoo Mobile"; href: "#mobile" };
  }
  export function mobileView(m: MobileConfig): MobileView;
  // hero.ts
  export interface HeroData {
  	version: string;
  	urls: Record<PlatformKey, string>;
  	mobileLink: MobileView["heroLink"];
  }
  export interface HeroLink {
  	text: string;
  	href: string | null;
  }
  export interface HeroView {
  	label: string;
  	href: string;
  	links: HeroLink[];
  	markedRow: PlatformKey | null;
  }
  export function heroView(os: OsResult, arch: WindowsArch, data: HeroData): HeroView;
  ```

- [ ] **Step 1: Write the failing tests**
  - `mobileView`, four cases:
    - Both null → `badges: []`, `pill: "Coming soon to iOS and Android"`, heroLink text "Mobile coming soon".
    - iOS set → one badge `{store:"ios", href}`, `pill: "Coming soon to Android"`, "Get Phingoo Mobile".
    - Android set → one `android` badge, `pill: "Coming soon to iOS"`, "Get Phingoo Mobile".
    - Both set → badges `[ios, android]` in that order, `pill: null`, "Get Phingoo Mobile".
  - `heroView`, one test per spec table row. Links are listed as `[text, href]`. `V` is
    `["v2.1.0", null]`, `W` is `["What's new", RELEASES_PAGE]` and `M` is `["Mobile coming soon", "#mobile"]`.
    - mac → `"Download for macOS"`, mac URL, `[V, W, ["Windows","#download"], M]`, `markedRow: "mac"`.
    - windows + `"windows-x64"` → `"Download for Windows"`, x64 URL, `[V, W, ["macOS","#download"], M]`,
      `"windows-x64"`.
    - windows + `"windows-arm64"` → arm64 URL, `"windows-arm64"`.
    - windows + `null` → `"Download for Windows"`, `"#download"`, the same links, `null`.
    - mobile → `"Desktop downloads"`, `"#download"`, `[V, W, M]`, `null`.
    - other → `"See downloads"`, `"#download"`, `[V, W]`, `null`.
  - `heroView with a store set`: the same six cases with mobileLink "Get Phingoo Mobile". Every non-`other` result ends
    with `["Get Phingoo Mobile","#mobile"]`. `other` has no mobile link.
  - All `mobileView` and `heroView` cases use controlled inputs. No test pins `siteConfig.mobile` to `null`, so setting
    a store URL never breaks a test (AC13).
  - `site config has the mobile shape`: `siteConfig.mobile` has exactly the keys `ios` and `android`. Each is `null` or
    an `https:` URL.
- [ ] **Step 2: Run them and see them fail**
- [ ] **Step 3: Implement `siteConfig`, `mobileView` and `heroView`**
- [ ] **Step 4: Run them and see them pass**
- [ ] **Step 5: Commit** `feat: derive mobile and hero states from config and platform`

### Task 5: Redirect Worker and Wrangler config

**Files:**

- Create: `src/worker/route.ts`, `src/worker/index.ts`, `wrangler.toml`
- Test: `tests/unit/worker.test.ts`, `tests/unit/wrangler-config.test.ts`

**Interfaces:**

- Produces:
  ```ts
  export type RouteDecision = { kind: "redirect"; status: 301 | 302; location: string } | { kind: "origin" } | { kind: "assets" };
  export function route(url: URL): RouteDecision;
  export interface Env { ASSETS: { fetch(request: Request): Promise<Response> } }
  export function handle(request: Request, env: Env, origin?: (r: Request) => Promise<Response>): Promise<Response>; // origin defaults to fetch
  export default { fetch(request: Request, env: Env): Promise<Response> }
  ```
- `wrangler.toml`:
  - `name = "phingoo-site"`, `main = "src/worker/index.ts"`, `compatibility_date = "2026-12-01"`,
    `workers_dev = true`, no `routes`.
  - `[assets]`: `directory = "./dist"`, `binding = "ASSETS"`, `html_handling = "drop-trailing-slash"`,
    `not_found_handling = "404-page"`, `run_worker_first = true`.

- [ ] **Step 1: Write the failing tests** (in `worker.test.ts`, `handle` gets spies for `env.ASSETS.fetch` and `origin`)
  - `redirects www.phingoo.app keeping the path`: `https://www.phingoo.app/support` → 301,
    `Location: https://phingoo.app/support`. `https://www.phingoo.app/` → 301 `https://phingoo.app/`.
  - `redirects phingoo.dev to the home page with 302`: `https://phingoo.dev/`, `https://phingoo.dev/docs/x`,
    `https://www.phingoo.dev/a` → 302 `https://phingoo.app/`.
  - `redirects ai-creed project pages` (one test per row, both slash forms):
    - `/projects/phingoo` and `/projects/phingoo/` → 301 `https://phingoo.app/`.
    - `/projects/ai-14all` and `/projects/ai-14all/` → 301 `https://phingoo.app/`.
    - `/projects/ai-xavier` and `/projects/ai-xavier/` → 301 `https://phingoo.app/#mobile`.
  - `drops the query from every redirect`: every source above with `?ref=old` appended gives the same status and the
    exact same `Location`, with no `?`. For example, `https://ai-creed.dev/projects/phingoo?ref=old` →
    `https://phingoo.app/`, and `https://www.phingoo.app/support?x=1` → `https://phingoo.app/support`.
  - `redirects call neither assets nor origin`: for every redirect case, both spies have 0 calls.
  - `passes unlisted ai-creed paths to the origin`: `/projects/phingoo-tools`, `/projects/phingoo/notes`,
    `/projects/ai-14allx`, `/projects/ai-xavier-2` and `/` on `ai-creed.dev`. `origin` is called once with the same
    `Request` object, its response is returned unchanged, and `ASSETS.fetch` has 0 calls.
  - `phingoo.app goes to assets`: `https://phingoo.app/`, `/support`, `/projects/phingoo` and
    `phingoo-site.x.workers.dev/` call `ASSETS.fetch` once with the request and never call `origin`.
  - `wrangler.toml declares assets and the worker entry` and `wrangler.toml asset handling`: parse it with
    `smol-toml` (add the dev dependency) and assert every key above.
  - `wrangler.toml runs the worker before assets`: `assets.run_worker_first === true`, and there is no `routes` or
    `route` key.
- [ ] **Step 2: Run them and see them fail**
- [ ] **Step 3: Implement `route` in `src/worker/route.ts`, and `handle` and the default export in `src/worker/index.ts`**
  - Decide by `url.hostname` first.
  - On `ai-creed.dev`, look `url.pathname` up in a six-entry map. Anything else on `ai-creed.dev` gets `origin`.
  - Build `Location` from the target string only, never from `url.search`.
- [ ] **Step 4: Run them and see them pass. Run `pnpm typecheck`**
- [ ] **Step 5: Commit** `feat: add the redirect worker in front of the static assets`

### Task 6: Hero mock steps

**Files:**

- Create: `src/lib/hero-mock.ts`
- Test: `tests/unit/hero-mock.test.ts`

**Interfaces:**

- Produces:
  ```ts
  export type WtStatus = "working" | "waiting" | "ready";
  export interface Worktree {
  	branch: string;
  	task: string;
  	agent: "claude" | "codex" | "cursor";
  	status: WtStatus;
  	lines: string[];
  }
  export interface MockState {
  	worktrees: Worktree[];
  	selected: number;
  }
  export type Action =
  	| { type: "line"; wt: number; html: string }
  	| { type: "status"; wt: number; status: WtStatus }
  	| { type: "select"; wt: number }
  	| { type: "reset" };
  export function initialState(): MockState; // fresh copy each call
  export const STEPS: readonly (readonly [delayMs: number, action: Action])[];
  export function applyAction(state: MockState, action: Action): MockState; // pure
  ```
- Data is copied exactly from the mockup's `WT` array and `steps` list (index.html, inline script), including each
  line's HTML.

- [ ] **Step 1: Write the failing tests**
  - `initial state is the payoff`:
    - Branches `["feat/retry","docs/api","fix/badge"]`, agents `["claude","codex","cursor"]`.
    - Statuses `["working","waiting","ready"]`, `selected === 1`.
    - docs/api's last line is `<span class=q>  1) fetch   2) axios</span>`.
  - `steps keep the mockup timings`:
    - `STEPS.map(s => s[0])` deep-equals `[2800, 300, 800, 1000, 900, 200, 1400, 2600]`.
    - Applying them cumulatively, feat/retry first becomes `ready` at 6000 ms, `selected` becomes 0 at 7400 ms, and the
      state at 10000 ms deep-equals `initialState()`.
  - `applyAction does not mutate its input`.
- [ ] **Step 2: Run them and see them fail**
- [ ] **Step 3: Implement `initialState`, `STEPS` and `applyAction` from the mockup's data**
- [ ] **Step 4: Run them and see them pass**
- [ ] **Step 5: Commit** `feat: port the hero mock's worktrees and timed steps`

### Task 7: Base layout, tokens, metadata, icons, 404 and the e2e harness

**Files:**

- Create:
  - `scripts/run-e2e.mjs`.
  - `src/styles/tokens.css`: `:root` tokens from the index mockup, plus `@font-face` for Meslo.
  - `src/styles/base.css`: the mockup's `site.css` rules, minus `.confirm`.
  - `src/assets/fonts/meslo-lg-m-dz-powerline-regular.ttf`, copied from phingoo `src/assets/fonts/`.
  - `src/layouts/Base.astro`, `src/components/Nav.astro`, `src/components/Footer.astro`, `src/pages/404.astro`.
  - Stub pages `src/pages/index.astro`, `src/pages/support.astro`, `src/pages/privacy.astro`: each is `Base` with its
    final title, description and path from Plan decision 9 and an empty `<main>`. This task's tests can then run on all
    four pages. Tasks 8, 9 and 11 fill them in.
  - `public/phingoo-mark-light.png`, `public/favicon-light.png`, `public/favicon-dark.png`,
    `public/apple-touch-icon.png`, `public/og.png`, `public/_headers`.
  - `scripts/make-og.mjs`.
  - `playwright.config.ts`.
- Modify: `package.json` (`test:e2e` → `node scripts/run-e2e.mjs`)
- Test: `tests/e2e/layout.spec.ts`, `tests/unit/assets.test.ts`, `tests/unit/playwright-config.test.ts`,
  `tests/unit/run-e2e.test.ts`

**Interfaces:**

- Produces: `Base.astro` props `{ title: string; description: string; path: "/" | "/support" | "/privacy" | "/404";
current?: "support" | "privacy" }`. The canonical and `og:url` are `https://phingoo.app` + path. The home path gives
  `https://phingoo.app/`.
- Nav (home page uses fragment links `#how`, `#mobile`, `#download`; other pages use `/#how`, `/#mobile`,
  `/#download`):
  - Brand → `/`.
  - "How it works" → `/#how`.
  - "Mobile" → `/#mobile`.
  - "GitHub" → `https://github.com/ai-creed/phingoo`.
  - "Download" (`.btn.out`) → `/#download`.
- Footer:
  - Brand, then "Made by ai-creed" and "Source available · FSL-1.1-ALv2" →
    `https://github.com/ai-creed/phingoo/blob/master/LICENSE`.
  - Product: Download `/#download`, Mobile `/#mobile`, Releases `RELEASES_PAGE`.
  - Help: GitHub, Support `/support`, Privacy `/privacy`.
  - Company: ai-creed `https://ai-creed.dev`.
  - Bottom row: "© 2026 ai-creed", "phingoo.app".
- `scripts/run-e2e.mjs` (Plan decision 20) exports two helpers for unit tests:
  - `withRunRoot(fn: (root: string) => Promise<number>): Promise<number>`.
  - `cleanupCreated(paths: string[], existedBefore: Set<string>): void`.
- `playwright.config.ts` reads `const root = process.env.PGS_E2E_ROOT` and throws if it is unset (run through
  `pnpm test:e2e`):
  - `outputDir` is `${root}/out`. The reporter is `list`.
  - `webServer.command` is `astro build --outDir ${root}/dist && wrangler dev --assets ${root}/dist --port 8788 --persist-to ${root}/wr`.
  - `webServer.env` is `{ PHINGOO_RELEASE_FIXTURE: "tests/fixtures/release-v2.1.0.json", TMPDIR: root }`.
  - `webServer.url` is `http://localhost:8788/`, so Playwright waits for the build to finish and Wrangler to listen.
    `webServer.timeout` is `180_000`.
  - `baseURL` is `http://localhost:8788`. Only the `chromium` project runs (headless shell, no `channel`). There is no
    `globalSetup`.

- [ ] **Step 1: Write the failing tests**
  - `e2e server builds into the run root with the fixture` (unit). Set `PGS_E2E_ROOT=/tmp/pgs-x`, then import
    `playwright.config.ts` and split `webServer.command` into arguments.
    - The value after `--outDir` is exactly `/tmp/pgs-x/dist`.
    - The value after `--assets` is exactly `/tmp/pgs-x/dist`.
    - `webServer.env.PHINGOO_RELEASE_FIXTURE` is `tests/fixtures/release-v2.1.0.json`.
    - `outputDir` is `/tmp/pgs-x/out`.
    - `webServer.url` is `http://localhost:8788/`, the same origin as `use.baseURL`.
    - With `PGS_E2E_ROOT` unset, importing the config throws.
  - `run root is removed after success and failure` (unit): `withRunRoot` with an `fn` that writes a file and resolves
    `0` returns `0`, and the root is gone afterwards. With an `fn` that throws, it rethrows and the root is also gone.
    `TMPDIR` is restored in both cases.
  - `cleans only paths the run created` (unit, in a temp folder): `a` existed before and `b` was created by the run.
    `cleanupCreated(["a","b"], new Set(["a"]))` removes `b` and keeps `a`.
  - `og image is 1200×630`: read the PNG IHDR width and height from `public/og.png`.
  - `only meslo is self-hosted`: the only font files (`.ttf`, `.otf`, `.woff`, `.woff2`) under `src/` and `public/`
    are `src/assets/fonts/meslo-lg-m-dz-powerline-regular.ttf`. `tokens.css` sets `--font-ui` to `"SF Mono",
"SFMono-Regular", ui-monospace, Menlo, Monaco, monospace`.
  - `every page has its metadata` (e2e; for `/`, `/support`, `/privacy` and `/no-such-page`):
    - Titles and descriptions as in Plan decision 9, and the four titles are distinct.
    - `link[rel=canonical]` is exactly `https://phingoo.app/`, `…/support`, `…/privacy`, `…/404`.
    - `og:title`, `og:description` and `og:url` (equal to the canonical) are present, `og:type` is `website`.
    - `og:image` is `https://phingoo.app/og.png`, with `og:image:width` 1200 and `og:image:height` 630.
    - `twitter:card` is `summary_large_image`, and `twitter:image` equals `og:image`.
  - `favicon and touch icon load`: each `link[rel=icon]` and `link[rel=apple-touch-icon]` href answers 200 with
    `image/png`.
  - `nav and footer links on every page`: on all four pages, the nav and footer link texts and hrefs equal the lists
    above exactly, and no element's text contains "Terms".
  - `no mockup-only markers`: on all four pages there is no `.confirm` and no text "Mockup draft" or "TO CONFIRM".
  - `unknown path shows the 404 page with status 404`: `/no-such-page` answers 404 and shows h1 "Page not found.".
  - `404 page links home, download and support`: link hrefs `/`, `/#download`, `/support`.
  - `trailing slash redirects to the bare path`: `/support/` answers 307 or 308 with `Location: /support` (request
    with `maxRedirects: 0`). Wrangler's asset handling decides the status code; the spec only fixes the target.
  - `html revalidates, hashed assets are immutable`:
    - `/` has `cache-control` containing `max-age=0`.
    - The first `/_astro/*.css` linked from `/` has `immutable` and no `max-age=0`.
- [ ] **Step 2: Run `pnpm test` and `pnpm test:e2e` and see them fail**
- [ ] **Step 3: Build the layout, components, 404 page and assets**
  - Make icons with `sips -z 64 64` and `sips -z 180 180` from the phingoo marks.
  - Make `og.png` with `node scripts/make-og.mjs`. This depends on the home hero from Task 9: until then, commit a
    placeholder made by the same script from the 404 page, and regenerate after Task 9. The test checks only the size.
  - Write `_headers` per Plan decision 13.
- [ ] **Step 4: Run both suites and see them pass**
- [ ] **Step 5: Commit** `feat: add the shared layout, metadata, icons, 404 page and e2e harness`

### Task 8: FAQ source and the support page

**Files:**

- Create: `src/content/faq.ts`, `src/components/Faq.astro`
- Modify: `src/pages/support.astro` (stub from Task 7)
- Test: `tests/unit/faq.test.ts`, `tests/e2e/support.spec.ts`

**Interfaces:**

- Produces:
  ```ts
  export type FaqGroup = "start" | "install" | "mobile" | "data";
  export interface FaqItem {
  	id: string;
  	question: string;
  	answerHtml: string;
  	group: FaqGroup;
  	home?: number; /* 1-based home order */
  }
  export const FAQ: readonly FaqItem[]; // in support order
  export const FAQ_GROUPS: readonly { id: FaqGroup; title: string }[];
  export function homeFaq(): FaqItem[];
  ```
- `Faq.astro` props `{ items: FaqItem[]; openFirst?: boolean }`. It renders `.qa` with one `<details id={item.id}>`
  per item.
- The SmartScreen item has `id: "windows"`.

- [ ] **Step 1: Write the failing tests**
  - `faq source`:
    - `FAQ_GROUPS` titles are `["Getting started","Install and updates","Phingoo Mobile","Your data"]`, with ids
      `start`, `install`, `mobile`, `data`.
    - The questions in order are the 15 from support.html, with "What does Phingoo send off my computer?" replaced in
      place by "Does my code leave my computer?". That item's `answerHtml` is support.html's answer to the replaced
      question, with its link pointing to `/privacy`.
    - `homeFaq().map(q => q.question)` equals `["Is Phingoo free?","What do I need?","Does my code leave my
computer?","Which platforms are supported?","Does it replace my editor?"]`.
    - Question texts are unique.
  - `support groups match the mockup` (e2e): the page has 4 `section.grp` with those ids and h2 titles, containing
    5, 4, 3 and 3 `<details>` whose summaries equal `FAQ` in order. Only the first is `open`.
  - `support contact cards`: "Report a bug" → `https://github.com/ai-creed/phingoo/issues`, and "Email us" →
    `mailto:vu.phan@ai-creed.dev`.
  - `support faq toggles without javascript` (`javaScriptEnabled: false`): clicking the second summary opens it, and
    clicking again closes it.
  - `windows help link lands on the open SmartScreen answer`: go to `/support#windows`, then `details#windows` has
    `open`.
- [ ] **Step 2: Run them and see them fail**
- [ ] **Step 3: Write `faq.ts` with the copy from the mockups per Plan decision 6, then `Faq.astro` and `support.astro`
      ported from support.html**
  - Keep the page `<style>` and the hash-open inline script (Plan decision 7).
  - Rewrite links: `index.html#…` → `/#…`, `privacy.html` → `/privacy`.
- [ ] **Step 4: Run them and see them pass**
- [ ] **Step 5: Commit** `feat: add the support page from one faq source`

### Task 9: Home page, static state

**Files:**

- Create: `src/styles/home.css` (the index mockup's inline styles that `base.css` lacks), `src/components/Hero.astro`,
  `src/components/HeroMock.astro`, `src/components/DownloadSection.astro`, `src/components/MobileSection.astro`,
  `public/badges/app-store.svg`, `public/badges/google-play.png`
- Modify: `src/pages/index.astro` (stub from Task 7)
- Test: `tests/e2e/home.spec.ts`, `tests/unit/index-mobile.test.ts`

**Interfaces:**

- Consumes: `getRelease` (Task 2), `siteConfig` (Task 4), `mobileView` (Task 4), `heroView` (Task 4),
  `initialState` (Task 6), `homeFaq` and `Faq.astro` (Task 8), `Base.astro` (Task 7).
- Produces:
  - `Hero.astro` renders `heroView("other", null, data)` statically.
  - It embeds `HeroData` as `<script type="application/json" id="hero-data">`. Task 10 reads it.
  - Hero elements carry ids `dl` and `dl-label` (button) and `meta` (links).
  - Download rows carry `data-os={key}` and `.here` "Your platform".
  - `HeroMock.astro` renders `initialState()` into `#tree`, `#bar-br`, `#bar-ag`, `#bar-ch` and `#term`, inside
    `.win[role=img][aria-label="Phingoo with three worktrees, one agent each; the selected worktree's terminal is open"]`.

- [ ] **Step 1: Write the failing tests**
  - `index renders mobile state from site config` (unit, Astro container API: import `experimental_AstroContainer`
    from `astro/container`, or `AstroContainer` if the installed Astro exports it stable):
    - `vi.mock("../../src/site.config")` with each of the four `mobile` combos, then render `src/pages/index.astro`.
    - Both null → pill text "Coming soon to iOS and Android", no `img[alt^="Download on"]`, and `#hero-data` holds
      heroLink "Mobile coming soon".
    - iOS only → one `a[href=<ios url>] img[alt="Download on the App Store"]`, pill "Coming soon to Android", heroLink
      "Get Phingoo Mobile".
    - Android only → the Google Play badge, pill "Coming soon to iOS".
    - Both → both badges, no `.pill`.
  - `home works without javascript` (`javaScriptEnabled: false`):
    - `#dl-label` reads "See downloads" and `#dl` href is `#download`.
    - `#meta` text is "v2.1.0 · What's new", with What's new → `RELEASES_PAGE`.
    - No `.row.hl`.
    - Every `a[href^="#"]` targets an element that exists.
    - Every same-origin page link (`/support`, `/privacy`, `/`) answers 200.
    - Every external link is `https:`.
    - Each of the 5 FAQ `<details>` opens on summary click and closes again.
  - `download rows link the fixture assets and show the version`: the three `.row[data-os] a.sb` hrefs equal the
    fixture's three `browser_download_url`s for `mac`, `windows-x64` and `windows-arm64`. Labels and details match
    Task 2. The download lede shows "v2.1.0 · What's new". The note's "Windows install help" → `/support#windows`.
  - `faq questions match the source on both pages`: the home `.qa summary` texts equal `homeFaq()` questions. None is
    `open`. "More on the support page →" → `/support`.
  - `hero mock shows the payoff state without javascript`: `.wt` `data-s` values are
    `["working","waiting","ready"]`, the second has `.sel`, and `#term` ends with "1) fetch 2) axios".
  - `hero mock is labelled and unfocusable`: `.win` has `role=img` and the exact `aria-label`. Pressing Tab from the
    top of the page focuses no element inside `.win` (`.win a, .win button, .win [tabindex]` count is 0).
  - `narrow hero shows agents beside branches` (390×844): `.wt .ag-in` visible for all three, and the `.side` bottom
    ≤ `.main` top.
  - `works with row is above the fold at 1440×900`: `.works` bounding box top ≥ 0 and bottom ≤ 900.
  - `principles line`: `.facts-line` texts are exactly `["Insights stored locally","Source available · FSL-1.1-ALv2"]`.
- [ ] **Step 2: Run them and see them fail**
- [ ] **Step 3: Port index.html's sections into the components and `index.astro`**
  - Sections: hero, how it works, review, insights, Phingoo Mobile, FAQ, principles line, download, footer.
  - Copy as written. "Which platforms?" becomes the source wording.
  - Download the badge files from Apple's and Google's brand pages.
  - The download lede shows `v${release.version}`. The version is never hardcoded.
  - Regenerate `public/og.png` with `scripts/make-og.mjs` now that the hero exists.
- [ ] **Step 4: Run them and see them pass**
- [ ] **Step 5: Commit** `feat: build the home page with static download and mobile states`

### Task 10: Home page client scripts (platform and hero mock)

**Files:**

- Create: `src/scripts/platform-client.ts`, `src/scripts/hero-mock-client.ts`
- Modify: `src/components/Hero.astro`, `src/components/HeroMock.astro` (add `<script>` imports)
- Test: `tests/e2e/platform.spec.ts`, `tests/e2e/hero-mock.spec.ts`

**Interfaces:**

- Consumes: `detectOs`, `windowsArch`, `readWindowsHints` (Task 3); `heroView`, `HeroData` (Task 4); `initialState`,
  `STEPS`, `applyAction` (Task 6).
- Produces:
  - `applyHeroView(doc: Document, view: HeroView): void` sets `#dl-label`, `#dl` href, the `#meta` links (separator
    `<span class="sep">·</span>`) and `.row.hl` on the marked row only.
  - The client runs `heroView(os, null, data)` at once. For `windows` it then awaits
    `windowsArch(await readWindowsHints(navigator))` and applies it again.
  - `?os=` and `?arch=` are read only when `import.meta.env.DEV`.
  - `mountHeroMock(root: HTMLElement, opts: { animate: boolean }): void` loops through `STEPS` with `setTimeout` and
    re-renders, setting `term.scrollTop = term.scrollHeight` after each render.
  - `animate` is `!matchMedia("(prefers-reduced-motion: reduce)").matches`, read once, and in DEV also
    `!?frame=still`.
  - The CSS `@media (prefers-reduced-motion: reduce)` sets `animation: none` on `.dot` and `.cur`.

- [ ] **Step 1: Write the failing tests** (every test stubs `navigator.userAgentData` with `page.addInitScript`: to
      `undefined`, or to a fake whose `getHighEntropyValues` resolves the given hints)
  - In this file, `MOBILE` is `mobileView(siteConfig.mobile).heroLink.text`, imported from `src/`. Expectations below
    that say "Mobile coming soon" use `MOBILE`, so a store URL in the config needs no test edit (AC13).
  - `macos sees the mac download`: UA macOS → `#dl-label` "Download for macOS", href = the fixture mac URL, `#meta`
    `["v2.1.0","What's new","Windows",MOBILE]`, and only `.row[data-os=mac]` has `.hl` with "Your
    platform" visible.
  - `windows without client hints sends the hero to #download`: UA Windows, `userAgentData` undefined → "Download for
    Windows", `#download`, links `[…,"macOS",MOBILE]`, no `.row.hl`.
  - `windows arm with 64-bit hints marks the arm64 row`: hints `{architecture:"arm",bitness:"64"}` → href = the arm64
    URL, only `windows-arm64` is `.hl`.
  - `windows x86 with 32-bit hints stays on #download`: hints `{x86,"32"}` → `#download`, no `.hl`.
  - `iphone sees desktop downloads`: iPhone UA → "Desktop downloads", `#download`,
    `["v2.1.0","What's new",MOBILE]`, no `.hl`.
  - `linux sees all downloads`: Linux UA → "See downloads", `#download`, `["v2.1.0","What's new"]`, no `.hl`.
  - `production ignores preview overrides`: Linux UA, `/?os=mac&arch=x64&frame=still` → "See downloads". With
    `page.clock`, the mock still changes by 6000 ms.
  - `top bar shows the selected worktree`: at load `#bar-br` is "docs/api" and `#bar-ag` contains "codex". After the
    clock passes 7400 ms they read "feat/retry" and "claude", and only one terminal (`#term`) exists.
  - `hero mock plays and returns to the payoff`: `page.clock.install()` before `goto`. Advance in 100 ms ticks to
    15000 ms, sampling the `.wt` `data-s` list and the selected index each tick.
    - The payoff is seen at 0.
    - feat/retry is `ready` at some tick ≤ 10000.
    - After that, the payoff (`["working","waiting","ready"]`, selected 1) is seen again at some tick ≤ 15000.
  - `reduced motion keeps the payoff for 10 seconds`: `emulateMedia({ reducedMotion: "reduce" })` and the clock.
    - Record `#tree` and `#term` innerHTML at 0.
    - Advance in 100 ms ticks to 10000 ms. At every tick, both equal the recorded payoff.
    - The computed `animation-name` of `.wt[data-s=working] .dot` and `.cur` is `none`.
  - `terminal shows its newest line` (390×844, normal motion, clock). The mockup's steps add "Using fetch. Writing
    docs/api.md" at 3900 ms and "Editing docs/api.md" at 4900 ms.
    - At 4000 ms, the last line of `#term` is "Using fetch. Writing docs/api.md". Its box is inside `#term`'s visible
      box, and `scrollTop + clientHeight >= scrollHeight - 1`.
    - At 5000 ms, the same checks pass for "Editing docs/api.md".
- [ ] **Step 2: Run them and see them fail**
- [ ] **Step 3: Implement both client modules and wire them in through Astro `<script>` tags (bundled, no inline
      JSON parsing beyond `#hero-data`)**
- [ ] **Step 4: Run them and see them pass**
- [ ] **Step 5: Commit** `feat: pick the visitor's download and animate the hero mock`
- [ ] **Step 6: Manual dev check:** under `pnpm dev`, `/?os=mac`, `/?os=windows&arch=arm64` and `/?frame=still` behave
      as in the mockup. Note the result in the task's report.

### Task 11: Privacy page

**Files:**

- Create: `src/content/privacy.ts`, `src/lib/dates.ts`
- Modify: `src/pages/privacy.astro` (stub from Task 7)
- Test: `tests/unit/privacy.test.ts`

**Interfaces:**

- Produces: `export const PRIVACY_UPDATED = "2026-12-18";` (ISO date) and
  `export function formatUpdated(iso: string): string;` (en-GB, UTC, `{ day: "numeric", month: "long",
year: "numeric" }`).

- [ ] **Step 1: Write the failing tests** (render `privacy.astro` with the Astro container, as in Task 9)
  - `formats the updated date`: `formatUpdated("2026-12-18") === "18 December 2026"` and
    `formatUpdated("2027-01-05") === "5 January 2027"`.
  - `privacy shows the updated date from source`:
    - `PRIVACY_UPDATED` matches `/^\d{4}-\d{2}-\d{2}$/`.
    - Unmocked, the lede reads exactly "For Phingoo, Phingoo Mobile and this website. Last updated " +
      `formatUpdated(PRIVACY_UPDATED)`. A slipped launch date then needs only the source edit.
    - With `vi.mock` setting `PRIVACY_UPDATED` to `"2027-03-02"`, it reads "… Last updated 2 March 2027".
  - `privacy lists are exact`:
    - The summary `li` texts are exactly `["No accounts, no analytics, no crash reports.","What Phingoo records stays
on your computer.","Your phone and computer talk over an end-to-end encrypted channel."]`.
    - The "Your choices" `li` texts are exactly the first two mockup items. The second keeps its "See how" link, now
      `/support#data`.
    - The Phingoo Mobile `li` count is 5. The Notifications item equals Plan decision 15's text, and its link targets
      `#sent`.
  - `privacy applies the copy exceptions`: the page text contains none of "sell or share", "If you email us", "sent
    only to your computer", "microphone", "Mockup draft", "If that changes".
  - `website paragraph is exact`: the `#site` section's paragraph text is exactly Plan decision 21's text.
  - `privacy states the settled facts` (one assertion per spec bullet):
    - "No accounts, no analytics, no crash reports".
    - The local table rows "Settings and workspaces", "Usage", "Insights" (with "365 days" and "turn insights off"),
      "Phone pairing" (with "encrypted"), "Logs".
    - "GitHub Releases".
    - "Phingoo — something needs you".
    - "relay.phingoo.app", "keeps nothing on disk", "only in memory".
    - "doesn't route or read that traffic".
    - "Camera" and "Notifications" in Permissions.
    - "hosted on Cloudflare", "no cookies", "no analytics" (in `#site`).
    - "AI-CREED COMPANY LIMITED", "Công ty TNHH AI-CREED", "39/5/66 Xuan Dieu Street, Thuan Hoa Ward, Hue City,
      Vietnam", "3301765054".
    - `mailto:vu.phan@ai-creed.dev`.
  - `privacy toc`: 8 links in the mockup's order, each targeting an existing section id.
- [ ] **Step 2: Run them and see them fail**
- [ ] **Step 3: Port privacy.html into `privacy.astro`**
  - Apply the three exceptions and Plan decisions 15 and 21.
  - Drop `.draft` and the DATE tag.
  - Rewrite links: `support.html#data` → `/support#data`.
- [ ] **Step 4: Run them and see them pass**
- [ ] **Step 5: Commit** `feat: add the privacy page with its explicit updated date`

### Task 12: Responsive and preview check, visual review

**Files:**

- Test: `tests/e2e/responsive.spec.ts`

- [ ] **Step 1: Write the tests**
  - `preview: <page> at <width> as <ua>`. This is the spec's Verification preview, run against `wrangler dev`.
    - Pages: `/`, `/support`, `/privacy`, `/no-such-page`.
    - Widths: 320, 390, 901, 1080, 1440 (height 900).
    - User agents: macOS, Windows and iPhone, the same strings as Task 10. `userAgentData` is stubbed to `undefined`.
    - Each case expects a response status of 200 (404 for `/no-such-page`).
    - Each case collects `console` errors, `pageerror` events and `requestfailed` events, plus responses with status
      ≥ 400. It fails on any of them, with one exception, on `/no-such-page` only, made of two entries for the same
      event: the main-frame navigation response (`response.request().isNavigationRequest()`, frame is
      `page.mainFrame()`, URL is the page URL, status 404) and Chromium's matching console error ("Failed to load
      resource … 404" whose `location().url` is the page URL). Both are excluded. The status is still asserted on the
      `page.goto` response. Every other entry still fails the test: script errors, failed or 4xx/5xx subresources (for
      example a missing image on the 404 page), and any other console error.
    - Each case sets `open` on every `<details>` (`no horizontal scroll with every details open`, AC7), then asserts
      `document.documentElement.scrollWidth <= window.innerWidth`.
    - That is 60 cases, generated in a loop, each with its own title. `reducedMotion: "reduce"`.
- [ ] **Step 2: Run them. Fix any overflow or error in the site (not in the test) until all 60 pass**
- [ ] **Step 3: Visual review (AC1)**
  - A throwaway script in the session scratchpad (not the repo) uses Playwright chromium to screenshot `/`,
    `/support` and `/privacy` at 390 and 1440 full-page, from a `pnpm test:e2e`-style server (run root build, `wrangler dev`) with `reducedMotion: "reduce"`.
  - Repeat the 390 shots with the iPhone UA and the 1440 shots with the macOS and Windows UAs.
  - Compare each side by side with `docs/design/mockups/home*.png`, `support*.png` and `privacy*.png`.
  - Fix differences other than the spec's listed changes (no markers, FAQ wording, privacy exceptions, real version).
  - Also review the 404 page against the site's look.
- [ ] **Step 4: Run `pnpm test:e2e` and see it pass**
- [ ] **Step 5: Commit** `test: preview every page at five widths and three user agents`

### Task 13: CI and deploy workflows

**Files:**

- Create: `.github/actions/checks/action.yml`, `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`
- Test: `tests/unit/workflows.test.ts`

**Interfaces:**

- The composite action takes input `github-token`. Its steps, in order:
  1. `pnpm/action-setup@v4` (version from `packageManager`).
  2. `actions/setup-node@v4` with `node-version-file: .nvmrc`, `cache: pnpm`.
  3. `pnpm install --frozen-lockfile`.
  4. `pnpm lint`.
  5. `pnpm format:check`.
  6. `pnpm typecheck`.
  7. `pnpm test`.
  8. `pnpm build`, with env `GITHUB_TOKEN: ${{ inputs.github-token }}`.
  9. `pnpm exec playwright install --with-deps chromium`.
  10. `pnpm test:e2e`.
- `ci.yml` has jobs `checks` and `actionlint`:
  - Triggers: `on: pull_request` and `push`.
  - `checks`: `actions/checkout@v4`, then `./.github/actions/checks` with `github-token: ${{ secrets.GITHUB_TOKEN }}`.
  - `actionlint`: runs actionlint's documented download script, then `./actionlint -color`.
- `deploy.yml`:
  - Triggers: `push.branches: [master]`, `repository_dispatch.types: [phingoo-release]`, `workflow_dispatch`.
  - Workflow-level `concurrency: { group: deploy-production, cancel-in-progress: false }`.
  - `permissions: contents: read`.
  - One job `deploy`, with steps in this order:
    1. Checkout `ref: master`.
    2. A step that echoes `git rev-parse HEAD`, `$EVENT` and `$PAYLOAD_VERSION`, passed through `env:` (never inline
       `${{ }}` in `run`).
    3. The checks action.
    4. `pnpm exec wrangler deploy`, with env `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from secrets.

- [ ] **Step 1: Write the failing tests** (parse with `yaml`)
  - `checks action runs the seven checks in order`: the `run` commands, in order, include `pnpm lint`,
    `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm test:e2e`, after
    `pnpm install --frozen-lockfile`.
  - `ci runs the shared checks on pull requests and pushes`: `on` has `pull_request` and `push` (no branch filter),
    and a job step `uses: ./.github/actions/checks`.
  - `deploy triggers`: `on` keys are exactly `push`, `repository_dispatch` and `workflow_dispatch`, with
    `push.branches` `["master"]` and `repository_dispatch.types` `["phingoo-release"]`.
  - `deploy queues and never cancels`: `concurrency.group` is non-empty, and `concurrency["cancel-in-progress"]` is
    `false` (strict).
  - `deploy checks out master, not the trigger sha`: the first step uses `actions/checkout@v4` with `with.ref ===
"master"`, and no step in the file references `github.sha`.
  - `deploy runs the checks before wrangler deploy`:
    - The job has exactly one job.
    - The checks step index is lower than the index of the step whose `run` contains `wrangler deploy`.
    - No step has `continue-on-error` or an `if:` containing `always()`.
    - The wrangler step is last.
  - `deploy deploys dist built by the checks`: no step after the checks sets `PHINGOO_RELEASE_FIXTURE`. The wrangler
    command has no `--assets` flag, so it uses `wrangler.toml`'s `./dist`.
  - `deploy uses the two cloudflare secrets`: the wrangler step's env is exactly
    `{ CLOUDFLARE_API_TOKEN: "${{ secrets.CLOUDFLARE_API_TOKEN }}", CLOUDFLARE_ACCOUNT_ID: "${{ secrets.CLOUDFLARE_ACCOUNT_ID }}" }`.
- [ ] **Step 2: Run them and see them fail**
- [ ] **Step 3: Write the three YAML files**
- [ ] **Step 4: Run the tests and `actionlint` and see them pass**
- [ ] **Step 5: Commit** `ci: add shared checks, ci and the release-driven deploy workflow`

### Task 14: Owner runbook and README

**Files:**

- Create: `docs/owner/launch-runbook.md`
- Modify: `README.md`

- [ ] **Step 1: Write the runbook from the spec.** Everything is copied, nothing is invented:
  - Cloudflare setup:
    - Custom domain `phingoo.app`.
    - Proxied DNS records for `www.phingoo.app`, `phingoo.dev`, `www.phingoo.dev`.
    - Routes `www.phingoo.app/*`, `phingoo.dev/*`, `www.phingoo.dev/*`, `ai-creed.dev/projects/phingoo*`,
      `ai-creed.dev/projects/ai-14all*`, `ai-creed.dev/projects/ai-xavier*`, added in the launch-order stages.
    - Confirm the zones are in one account.
  - Secrets: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` on the site repo. `PHINGOO_SITE_DISPATCH_TOKEN`
    (fine-grained, only `ai-creed/phingoo-site`, Contents read and write plus Metadata read, checked against GitHub's
    "Create a repository dispatch event" docs) on the phingoo repo.
  - The phingoo `release.yml` change (AC12):
    - The new step under `if: github.event_name == 'push'` waits for all three assets: 30s poll, 40-minute limit.
    - It sends the `phingoo-release` dispatch with `{"version": "<version>"}` and fails unless the answer is 204.
    - Give it as a YAML snippet using `gh api` or `curl -w '%{http_code}'`.
    - Also remove the old wait and "Publish manifest and downloads to ai-creed" steps,
      `scripts/ci/update-ai-creed-downloads.mjs` and its tests, and (after launch) `AI_CREED_DEPLOY_KEY`.
  - The ai-creed launch-day changes, launch order 0–6 and the full live-domain verification list, all as written in
    the spec. That includes `ai-creed.dev/projects/phingoo?ref=old` → 301 with no query, `ai-creed.dev/` and
    `/projects/ai-cortex/` → 200 from ai-creed, `/projects/phingoo-tools` from ai-creed (page or 404) and never from
    phingoo.app, and `curl -sI https://www.phingoo.app/support` → 301.
  - A note that `wrangler deploy` leaves dashboard routes alone because `wrangler.toml` declares none. Launch step 3's
    manual `workflow_dispatch` run confirms the routes survive.
- [ ] **Step 2: Update `README.md`** with the commands (`pnpm dev`, `pnpm test`, `pnpm test:e2e`, `pnpm build`), the
      fixture variable, how to switch Phingoo Mobile store links (`src/site.config.ts`), how to change the privacy date
      (`src/content/privacy.ts`), and a link to the runbook.
- [ ] **Step 3: Run `pnpm format:check` and see it pass**
- [ ] **Step 4: Commit** `docs: add the owner launch runbook and update the readme`

### Task 15: Final verification on the committed tree

**Files:** none changed (a failure is fixed in the task that owns the code and committed there).

- [ ] **Step 1: Start from a committed tree.** `git status --porcelain` prints nothing. Save the output of
      `git status --porcelain --ignored | grep -v '^!! node_modules/'` as `before` (in the session scratchpad).
- [ ] **Step 2: One-edit mobile switch (AC13), built outside `dist/`.** Run it as one shell block. A `trap` restores
      the source and removes the variant root on every exit, including failure:
  ```sh
  root=$(mktemp -d /tmp/pgs-ios-XXXXXX)
  trap 'git checkout -- src/site.config.ts; rm -rf "$root"' EXIT
  # set only mobile.ios in src/site.config.ts to https://apps.apple.com/app/id0000000000
  pnpm test && pnpm exec astro build --outDir "$root/dist" && pnpm test:e2e
  ```
  - All pass. `pnpm test:e2e` builds into its own run root, so it never touches `dist/`.
  - `$root/dist/index.html` has the App Store badge linked to that URL, the pill "Coming soon to Android", and
    `#hero-data` heroLink "Get Phingoo Mobile".
  - After the block, `git status --porcelain` prints nothing and the variant root is gone.
- [ ] **Step 3: Run the CI set plus workflow validation on the restored source.** All of these exit 0, with the
      workflows from Task 13 present:
      `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e && actionlint`.
  - This `pnpm build` is the last write to `dist/`. `grep -r id0000000000 dist` finds nothing.
- [ ] **Step 4: Check for leftovers (AC16).** Run the same `git status --porcelain --ignored | grep -v '^!! node_modules/'`
      as `after`. `after` equals `before`, apart from `dist/`, which Step 3's `pnpm build` makes from the real source.
      Also check: no `test-results/` or `playwright-report/` that wasn't in `before`, and no `/tmp/pgs-*` folders left
      (`ls -d /tmp/pgs-*` finds nothing).
- [ ] **Step 5: Final state.** `git status --porcelain` prints nothing. Report the commands and their results.
