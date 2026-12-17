# phingoo.app product site — design

Status: approved 2026-12-18

Sources:

- Approved mockups: `docs/design/mockups/` in this repo (`index.html`, `support.html`, `privacy.html`, `site.css`,
  screenshots `home.png`, `home-mobile.png`, `support*.png`, `privacy*.png`, the Meslo font and the logo marks).

Scope of the build in this repo: everything that lives in `phingoo-site`. The phingoo `release.yml` change (acceptance
criterion 12), the ai-creed.dev changes, DNS, Cloudflare routes, secrets, deploys and the launch order are done separately
by the owner; don't edit other repos and don't deploy. The deploy workflow is written and validated, not run.

The mockups are the reference for layout, copy and look. This spec says what to build around them and how it ships.

## Goal and why

Phingoo gets its own site at phingoo.app, separate from the company site ai-creed.dev. Today Phingoo is a project page on
ai-creed.dev, and ai-creed is about to show a second, unrelated product (piirax). Phingoo Mobile goes to App Store and
Play Store review right after this site launches, and both stores need a live privacy URL and support URL at submission.

The site:

- tells a developer what Phingoo is within the first screen and lets them download the build for their computer;
- answers the questions people have before installing;
- gives the stores `/privacy` and `/support`;
- stays current on its own: every Phingoo release rebuilds it with the new version and download links.

It also untangles the release process. Today the app's release job clones the ai-creed repo with a deploy key and pushes
a commit to it. After this work, the release job only signals the site repo to rebuild.

## Non-goals

- Reworking or reskinning ai-creed.dev. The only ai-creed changes are the launch-day ones listed below.
- A `/mobile` page, a changelog page or a docs site. `#mobile` on the home page covers mobile, and "What's new" and
  "Releases" link to GitHub Releases. phingoo.dev is kept for developer docs later.
- A Terms page (see decision 9).
- Analytics, cookies, download counting or any tracking on the site.
- Re-recording the old demo videos. The site uses a live HTML mock of the app instead.
- App changes: moving the relay to `relay.phingoo.app` (it must be live before launch; see Launch order), filling in a default relay address in the desktop app, removing
  the phone app's microphone permission, the iOS bundle id (stays `com.xavier.phone`). These are tracked separately.
- Fixing the phingoo README and `KNOWN-ISSUES.md` (they still say Apple Silicon only). Separate change in the phingoo repo.
- A light theme. The site uses the app's TUI dark tokens only.

## Design

### Repositories and hosting

- New public repo `ai-creed/phingoo-site`, cloned at `~/Dev/phingoo-site`. _(my call on the name)_
- Astro, static output. Node and pnpm versions match the phingoo repo.
- Served by one Cloudflare Worker with static assets (`wrangler.toml` with an `[assets]` block pointing at Astro's
  output). The same Worker script handles the redirects below and falls through to the assets for everything else.
  piirax uses a different shape (Cloudflare Pages for the site plus a separate edge Worker for redirects); see decision 3.
- URLs have no trailing slash (`/support`, `/privacy`); canonical URLs use that form. Assets config:
  `html_handling = "drop-trailing-slash"` (so `/support/` redirects to `/support`) and `not_found_handling = "404-page"`.
  _(my call)_
- `phingoo.app` is the Worker's custom domain. phingoo.app, phingoo.dev and ai-creed.dev are all on Cloudflare DNS in the
  same account (checked 2026-12-18), so routes on all three zones can point at this Worker.

### Pages

| Path       | Built from            | Notes                                                                                        |
| ---------- | --------------------- | -------------------------------------------------------------------------------------------- |
| `/`        | `index.html` mockup   | Hero, how it works, review, insights, Phingoo Mobile, FAQ, principles line, download, footer |
| `/support` | `support.html` mockup | Contact cards, grouped questions                                                             |
| `/privacy` | `privacy.html` mockup | Summary, sections with table of contents                                                     |
| 404        | new                   | Short message, links to home, download and support, in the same look                         |

Rules that apply to every page:

- Design tokens come from the phingoo app's `src/styles/tokens.css` `[data-theme="tui"]` values, as copied into the
  mockups. Fonts: the UI uses the system monospace stack (SF Mono where installed; it is not shipped). Only the Meslo
  terminal font is self-hosted, copied from the phingoo repo's `src/assets/fonts/`.
- Sentence case. Copy as in the mockups; any new copy stays one short line per block.
- Nav: brand, How it works, Mobile, GitHub, and an outlined Download button. Footer: brand, "Made by ai-creed",
  "Source available · FSL-1.1-ALv2" linked to the repo's `LICENSE`; Product (Download, Mobile, Releases), Help (GitHub,
  Support, Privacy), Company (ai-creed). No Terms link.
- Each page has its own `<title>`, meta description, canonical URL and Open Graph and Twitter card tags. One shared
  social image (1200×630) shows the headline and the app mock. Favicon and apple-touch icon come from the phingoo repo's
  `assets/phingoo-mark-*.png`.
- The mockup-only markers (yellow TO CONFIRM tags, the "Mockup draft" box on privacy) are not built.
- Layout holds at every width from 320px up with no horizontal page scroll, with breakpoints at 900px and 1080px as in
  the mockup.

### Hero app mock

A self-contained script plus CSS, ported from the mockup's inline script:

- The sidebar shows three worktrees (feat/retry with claude, docs/api with codex, fix/badge with cursor). The right side
  shows only the selected worktree's terminal, with its branch and agent in the top bar.
- It renders the "payoff" state on load (working, waiting, ready all visible, docs/api selected), holds it about 2.8s,
  then plays the answer and the finish, and loops (timings as in the mockup).
- With `prefers-reduced-motion: reduce`, it shows the payoff state and does not animate.
- The terminal keeps its newest line visible (scrolls to the bottom on each update).
- Below 900px the worktree rows show the agent name next to each branch and sit above the terminal.
- It is decorative: `aria-label` on the container describes it, and it doesn't take focus.
- The mockup's `?frame=still` and `?os=` / `?arch=` URL overrides are kept only in development builds.

### Download data from GitHub Releases

At build time, `src/lib/release.ts` fetches `GET https://api.github.com/repos/ai-creed/phingoo/releases/latest`
(authenticated with the CI's `GITHUB_TOKEN` when present). The release workflow only runs on stable `v*.*.*` tags and
creates non-prerelease releases, so "latest" is always the newest stable build.

It returns:

- `version` (tag without the `v`), `publishedAt`, `htmlUrl`;
- one download per platform, matched by asset name:

| Platform key    | Asset name pattern (v2.1.0 example) | Row label                                            |
| --------------- | ----------------------------------- | ---------------------------------------------------- |
| `mac`           | `phingoo-<v>-universal.dmg`         | macOS · Universal · Apple Silicon and Intel · signed |
| `windows-x64`   | `phingoo-<v>-x64-Setup.exe`         | Windows x64 · Installer · updates automatically      |
| `windows-arm64` | `phingoo-<v>-arm64-win.zip`         | Windows arm64 · Zip · updates manually               |

If the request fails or any of the three assets is missing, the build fails with a message naming what is missing. A
failed build never deploys, so the previous version stays live.

Download buttons link straight to each asset's `browser_download_url`. "What's new" and "Releases" link to
`https://github.com/ai-creed/phingoo/releases`.

### Platform detection (client side)

`src/lib/platform.ts`, pure functions with a thin browser wrapper:

- Checked in this order: iPhone, iPad or Android → `mobile` (Android before anything that matches "Linux"); Windows →
  `windows`; macOS → `mac`; anything else → `other`. An iPad in desktop mode reports macOS and gets `mac`; that is
  accepted. _(my call)_
- On Windows, the architecture comes from `navigator.userAgentData.getHighEntropyValues(["architecture", "bitness"])`.
  The rules apply in this order and the first match wins:
  1. Client hints unavailable or rejected → unknown.
  2. Bitness `32` → unknown, whatever the architecture (a 32-bit browser gets no direct download).
  3. `arm` with bitness `64`, or with bitness empty or absent → `windows-arm64`.
  4. `x86` with bitness `64` → `windows-x64`.
  5. Anything else (including `x86` with bitness empty or absent) → unknown.

  So `{architecture: "arm", bitness: "32"}` gives unknown, not arm64 as the mockup's inline script does; the port
  follows this list, not the mockup.

What each result shows:

| Result                     | Hero button                          | Hero links below the button                         | Download table                 |
| -------------------------- | ------------------------------------ | --------------------------------------------------- | ------------------------------ |
| mac                        | "Download for macOS" → mac asset     | version · What's new · Windows · Mobile coming soon | mac row marked "Your platform" |
| windows, arch known        | "Download for Windows" → that asset  | version · What's new · macOS · Mobile coming soon   | that row marked                |
| windows, arch unknown      | "Download for Windows" → `#download` | same as above                                       | no row marked                  |
| mobile                     | "Desktop downloads" → `#download`    | version · What's new · Mobile coming soon           | no row marked                  |
| other (Linux and the rest) | "See downloads" → `#download`        | version · What's new                                | no row marked                  |

Before the script runs (or with scripts off), the page shows the "other" state: every link works.

### Phingoo Mobile state

`src/site.config.ts` holds `mobile: { ios: string | null, android: string | null }`. While both are `null`, the site
shows "Coming soon to iOS and Android" and the "Mobile coming soon" hero link, as in the mockup. When a store URL is set:

- the Mobile section shows the official badge for that store (Apple's "Download on the App Store", Google's "Get it on
  Google Play", from their brand pages), linked to the URL, and the label names only the platform still to come, or
  disappears when both are set;
- the hero link becomes "Get Phingoo Mobile" → `#mobile` for every result except `other`, which shows no mobile link.
  _(my call on badges and hero behaviour)_
  Switching is a one-line config change and a deploy.

### FAQ

One source file holds the questions and answers (`src/content/faq.ts` or similar). Each question has one wording used
everywhere. The home page shows the five marked "home", collapsed: "Is Phingoo free?", "What do I need?", "Does my code
leave my computer?", "Which platforms are supported?", "Does it replace my editor?". `/support` shows all of them,
grouped as in `support.html`, with "Does my code leave my computer?" added to "Your data" (it replaces "What does
Phingoo send off my computer?", keeping that answer). _(my call)_ Both use native `<details>`/`<summary>` so they work without JavaScript. The
Windows SmartScreen answer has the anchor `#windows`; the home download section's "Windows install help" links to
`/support#windows`.

### Privacy page

Content as in `privacy.html`, with the exceptions below. The page states only these settled facts (traced to code at
phingoo v2.1.0 and ai-xavier, 2026-12-18) and the user controls the mockup already describes (turning off insights,
phone notifications and typing from the phone, unpairing, running your own relay, deleting Phingoo's folders):

- No accounts, analytics or crash reporting in the desktop or phone app.
- Local data: settings, workspaces, review comments, the usage ledger (model and token counts read from Claude Code and
  Codex logs), insights (kept 365 days, can be turned off), pairing keys (encrypted) and the phone audit log, logs.
- Leaves the computer: update downloads from GitHub Releases; Expo push requests holding only the phone's token and the
  fixed text "Phingoo — something needs you"; the relay at `relay.phingoo.app`, run by ai-creed on a rented server, which
  forwards end-to-end encrypted messages, keeps nothing on disk and uses IPs only in memory for rate limiting. Agents talk
  to their own providers; Phingoo doesn't route or read that traffic.
- Phone permissions: camera and notifications only (the microphone permission is being removed before submission).
- Website: Cloudflare hosting, no cookies, no analytics.
- Company: AI-CREED COMPANY LIMITED (Công ty TNHH AI-CREED), 39/5/66 Xuan Dieu Street, Thuan Hoa Ward, Hue City,
  Vietnam, tax code 3301765054. Contact `vu.phan@ai-creed.dev`.

Copy exceptions to `privacy.html` (they make promises the facts above don't cover, or contradict them):

- Summary: drop "We don't sell or share your data." The other three summary lines stay.
- Your choices: drop the line about keeping and deleting emails. The contact address stays.
- Phingoo Mobile, Notifications: replace "Your notification token is sent only to your computer, inside the encrypted
  channel." with two steps: the phone sends its notification token to the paired computer inside the encrypted
  channel; the computer passes it to Expo's push service only to wake the phone (linking to "What leaves your
  computer"). Wording stays one short line per step.

"Last updated" comes from an `updated` date set in the privacy page's source, shown as e.g. "18 December 2026". It is set
to the day the site goes live on phingoo.app (edited in the launch PR if the date slips) and changed only when what the
apps collect or send changes. _(my call: an explicit date, so typo
fixes don't move it)_

### Redirects

The site's Worker answers these before serving assets:

| From                                                      | To                            | Status                                                                                       |
| --------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------- |
| `www.phingoo.app/<path>`                                  | `https://phingoo.app/<path>`  | 301                                                                                          |
| `phingoo.dev/<path>` and `www.phingoo.dev/<path>`         | `https://phingoo.app/`        | 302 _(my call: phingoo.dev is kept for docs later, and a 301 would stay cached in browsers)_ |
| `ai-creed.dev/projects/phingoo` and `/projects/phingoo/`  | `https://phingoo.app/`        | 301                                                                                          |
| `ai-creed.dev/projects/ai-14all` and with trailing slash  | `https://phingoo.app/`        | 301                                                                                          |
| `ai-creed.dev/projects/ai-xavier` and with trailing slash | `https://phingoo.app/#mobile` | 301                                                                                          |

Query strings are dropped from every redirect target: `ai-creed.dev/projects/phingoo?ref=old` → `https://phingoo.app/`.

Routing. Cloudflare route patterns can't contain a query string and an exact pattern doesn't match a request that
carries one, so a pattern must end in `*` to catch `?ref=old`. That same `*` also catches unrelated paths that share the
prefix, such as `/projects/phingoo-tools`. The setup handles both:

- Routes: `www.phingoo.app/*`, `phingoo.dev/*`, `www.phingoo.dev/*`, and on ai-creed.dev exactly three prefix routes,
  `ai-creed.dev/projects/phingoo*`, `ai-creed.dev/projects/ai-14all*` and `ai-creed.dev/projects/ai-xavier*`. No other
  ai-creed.dev path reaches this Worker.
- The Worker decides by exact path, not by route. On an `ai-creed.dev` request it redirects only when the path, query
  removed, is exactly one of the six listed (three paths, each with and without a trailing slash). Any other
  ai-creed.dev request (for example `/projects/phingoo-tools` or `/projects/phingoo/notes`) is passed unchanged to the
  ai-creed origin with `fetch(request)`, never served from this site's assets.
- Requests on `phingoo.app` (the custom domain) go to the static assets as before.

### Rebuilds on release

Site repo workflows:

- `ci.yml` on pull requests and pushes: install, lint, format check, typecheck, unit tests, build, Playwright tests.
- `deploy.yml` on push to `master`, on `repository_dispatch` with type `phingoo-release`, and on `workflow_dispatch`:
  same checks, then `wrangler deploy`. Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. One concurrency group
  (`cancel-in-progress: false`) means only one deploy runs at a time and a running one is never cancelled.

  Queue order alone doesn't stop stale publication: a delayed run for an older push can start after a newer one. So no
  run deploys the commit that triggered it. Every run, whatever its trigger, checks out the current tip of `master`
  (`ref: master`, not `github.sha`) after it has entered the concurrency group, then runs the checks, builds and deploys
  that same checked-out revision, and logs its SHA. The release data is read from the API during that build. An older
  run that starts late therefore deploys the newest `master` and the newest release, the same as the run before it.

phingoo repo, `.github/workflows/release.yml`: the step that waits for the Windows `.exe` and the step "Publish manifest
and downloads to ai-creed" are replaced. Under the same `if: github.event_name == 'push'`, the new steps first wait (same
30s poll, same 40-minute limit) until all three assets in the table above are on the release. Today's step waits only for
the `.exe`, but the arm64 zip comes from a separate matrix leg in `release-windows.yml` and can land later. Then it
sends:

```
POST https://api.github.com/repos/ai-creed/phingoo-site/dispatches
{"event_type": "phingoo-release", "client_payload": {"version": "<version>"}}
```

It uses a new secret `PHINGOO_SITE_DISPATCH_TOKEN`: a fine-grained token whose repository access is only
`ai-creed/phingoo-site`, with the permission GitHub requires for `POST /repos/{owner}/{repo}/dispatches`: Contents read
and write (plus the Metadata read GitHub adds). No other repository and no other permission. That token can in principle
write to phingoo-site; the release job only uses it to send the dispatch and never clones or pushes. The step fails the job if the API doesn't answer 204. The site's build reads the release from the API, not from the payload;
the payload is only for the run's log.

Also removed from the phingoo repo: `scripts/ci/update-ai-creed-downloads.mjs` and its tests, and the
`AI_CREED_DEPLOY_KEY` secret (by the owner, after launch). Nothing in the app reads `ai-creed.dev/phingoo/latest-mac.yml`
(the updater uses the GitHub provider since v0.7.1), so no manifest copy is needed anywhere.

### ai-creed.dev changes on launch day

Minimal, in the ai-creed repo:

- The Phingoo hero and project card link to `https://phingoo.app` instead of the project page and the download module.
- `src/data/ai14all-downloads.ts` and its uses are removed, since nothing updates it any more.
- `phingoo.mdx` and `ai-xavier.mdx` can stay (the Worker redirects their URLs); deleting them waits for the ai-creed
  rework.

### Launch order

0. Precondition: the relay answers at `wss://relay.phingoo.app` (separate relay work). The site doesn't launch before this.
1. Create `ai-creed/phingoo-site`, build the site, deploy to the Worker's `workers.dev` address, review.
2. Attach `phingoo.app` as the Worker's custom domain. Create proxied DNS records for `www.phingoo.app`, `phingoo.dev`
   and `www.phingoo.dev` (they only need to exist so the routes fire), then add their routes. Confirm all three zones are
   in the same Cloudflare account as the Worker. `www.ai-creed.dev` is out of scope.
3. Merge the phingoo `release.yml` change and set `PHINGOO_SITE_DISPATCH_TOKEN`. Trigger one rebuild by hand
   (`workflow_dispatch`) to confirm the site deploys; the next real release confirms the dispatch. When creating the
   token, confirm on GitHub's "Create a repository dispatch event" docs that Contents write is still the required
   permission.
4. Same day: merge the ai-creed change and add the three ai-creed.dev prefix routes (see Redirects).
5. Check the verification list below on the live domains.
6. Submit Phingoo Mobile with `https://phingoo.app/privacy` and `https://phingoo.app/support`.

## Decision log

| #   | Decision                           | Options considered                                                                                 | Choice                                                                | Reason                                                                                                                                                                                                                                                 |
| --- | ---------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Where Phingoo's site lives         | Keep as ai-creed project page; own site on phingoo.app                                             | phingoo.app                                                           | ai-creed becomes a multi-product company site; Phingoo is the main product                                                                                                                                                                             |
| 2   | Repo                               | Inside phingoo repo; separate repo                                                                 | Separate repo                                                         | Clearer CI/CD                                                                                                                                                                                                                                          |
| 3   | Hosting                            | GitHub Pages; Cloudflare Pages plus an edge Worker (piirax's setup); one Worker with static assets | One Worker with static assets                                         | Domains are on Cloudflare; one deploy for pages and redirects; GitHub Pages can't redirect. Owner confirmed after learning piirax uses Pages plus an edge Worker                                                                                       |
| 4   | Framework                          | Astro; hand-built TypeScript pages like piirax                                                     | Astro                                                                 | Static output, proven on ai-creed, simple build-time data fetch                                                                                                                                                                                        |
| 5   | How the site learns about releases | Release job pushes into site repo; site reads GitHub API at build, release job only dispatches     | Build-time API + dispatch                                             | No cross-repo commits or clones: the release job only sends a dispatch. Its token still has Contents write, the permission GitHub requires for dispatch, but on phingoo-site only (today's deploy key writes to ai-creed). The site owns its own build |
| 6   | Hero visual                        | Re-recorded video; live HTML mock                                                                  | Live HTML mock                                                        | Stays sharp, loads fast, no re-recording when the UI changes                                                                                                                                                                                           |
| 7   | Redirect mechanism                 | Worker routes in the site repo; Cloudflare dashboard Redirect Rules                                | Worker routes                                                         | Redirects live in git and deploy with the site, like piirax (my recommendation, accepted)                                                                                                                                                              |
| 8   | Download links                     | Direct GitHub asset links; counting Worker with D1                                                 | Direct links                                                          | Nothing extra to run; GitHub already counts downloads; keeps "no analytics" simple (my recommendation, accepted)                                                                                                                                       |
| 9   | Terms page                         | Link ai-creed terms; short Phingoo terms; no Terms at launch                                       | No Terms at launch                                                    | License covers the app, store agreements cover the phone app; one less legal text to review (my call; owner delegated it)                                                                                                                              |
| 10  | Writing style                      | ai-creed lowercase; sentence case                                                                  | Sentence case                                                         | Matches the app and store listings                                                                                                                                                                                                                     |
| 11  | Headline                           | "Mission control for coding agents."; "Run coding agents in parallel."                             | "Run coding agents in parallel."                                      | Says what it does (owner, after Codex review)                                                                                                                                                                                                          |
| 12  | Principles section                 | Full section; one line; cut                                                                        | One line, "Insights stored locally · Source available · FSL-1.1-ALv2" | Owner kept one line; wording narrowed to checkable claims                                                                                                                                                                                              |
| 13  | "Who it's for" section             | Keep on home; move to support                                                                      | Move to /support                                                      | Owner                                                                                                                                                                                                                                                  |
| 14  | FAQ                                | None; /support only; short home FAQ plus full /support FAQ                                         | Both, one source                                                      | Pre-install questions had no answer on the home page                                                                                                                                                                                                   |
| 15  | Contact                            | GitHub issues; email; both                                                                         | Issues for bugs, `vu.phan@ai-creed.dev` for the rest                  | Owner                                                                                                                                                                                                                                                  |
| 16  | Relay on the privacy page          | Not offered; ai-creed relay                                                                        | ai-creed relay at `relay.phingoo.app` on an owned VPS                 | Owner                                                                                                                                                                                                                                                  |
| 20  | Relay address at launch            | Require `relay.phingoo.app` live before launch; launch with the current address and update later   | Require it live                                                       | The privacy page must be true when the stores read it (owner)                                                                                                                                                                                          |
| 17  | phingoo.dev redirect status        | 301; 302                                                                                           | 302                                                                   | Domain is kept for docs later (my call)                                                                                                                                                                                                                |
| 18  | Privacy "last updated"             | Build time from launch commit; last commit touching the page; explicit date in source              | Explicit date                                                         | Only changes when practices change (my call)                                                                                                                                                                                                           |
| 19  | Repo name                          | `phingoo-site`; `phingoo.app`; `site`                                                              | `ai-creed/phingoo-site`                                               | Plain and searchable (my call)                                                                                                                                                                                                                         |

## Acceptance criteria

1. `pnpm build` produces `/`, `/support`, `/privacy` and a 404 page whose layout, copy and colours match the mockups, apart
   from the mockup-only markers and the changes this spec lists. Checked by a side-by-side manual review against the
   mockup screenshots at 390 and 1440; no pixel-diff threshold.
2. The build fails with a clear message when the GitHub API request fails or any of the three required assets is missing
   (unit test with mocked responses).
3. The download rows show the version and link to the exact `browser_download_url` of the matching asset for the latest
   release.
4. Platform detection gives the results in the table above for macOS, Windows with `arm`/`64`, Windows with `arm` and
   absent bitness (arm64), Windows with `arm`/`32` (unknown), Windows with `x86`/`64`, Windows with `x86`/`32`
   (unknown), Windows without client hints, iPhone, Android and Linux user agents (unit tests on the pure functions; Playwright with
   emulated user agents for at least macOS, Windows without client hints, iPhone and Linux).
5. With JavaScript off, every download and navigation link on the home page works and the FAQ opens and closes.
6. The hero mock loads in the payoff state (rows: feat/retry working, docs/api waiting and selected, fix/badge ready). With
   reduced motion it doesn't change over 10 seconds. With motion, within 10 seconds the feat/retry row shows ready, and
   within 15 seconds the payoff state returns. Step timings are the mockup's; the reduced-motion preference is read once
   on load.
7. At widths 320, 390, 901, 1080 and 1440, no page scrolls horizontally, with every `<details>` open.
8. At 1440×900, the "Works with" row on the home page is fully inside the first screen.
9. Every page has a unique title, a meta description, a canonical URL, Open Graph tags and the social image; the favicon
   loads.
10. The Worker returns the status and `Location` in the redirect table for each listed source, with and without a
    query string (the query never appears in `Location`); passes unlisted ai-creed.dev paths that share a route prefix
    (`/projects/phingoo-tools`, `/projects/phingoo/notes`) to the ai-creed origin, not to the assets; and passes every
    other request to the static assets (unit tests on the Worker's handler). Route matching itself is checked live
    (see Verification).
11. A push to `master`, a `workflow_dispatch` and a `repository_dispatch` of type `phingoo-release` each run the deploy
    workflow, which deploys only after all checks pass. Each run checks out the current `master` tip inside the
    concurrency group and checks, builds and deploys that one revision.
12. The phingoo release workflow no longer clones ai-creed, sends the dispatch only on tag pushes after all three download
    assets are on the release, and fails if the dispatch isn't accepted. `update-ai-creed-downloads.mjs` is gone.
13. Changing `mobile.ios` in `src/site.config.ts` to a URL switches the Mobile section and hero link as described, with no
    other edits.
14. The privacy page states the facts listed under "Privacy page", applies its copy exceptions (no "sell or share" line,
    no email-retention line, notification token described as phone → computer, then computer → Expo), makes no other
    promise, and shows the `updated` date from its source.
15. ESLint (with `eslint-plugin-astro`), Prettier (with `prettier-plugin-astro`) and `.editorconfig` follow the owner's baseline (tabs, double quotes, semicolons, multiline trailing
    commas, Markdown print width 120), formatting source only, and pass in CI.
16. Tests leave no files behind.

## Verification

- Locally in the site repo: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e`
  (exact script names are the builder's; CI must run the same set).
- Preview: `wrangler dev` or the `workers.dev` deploy; open each page at the widths above and with macOS, Windows and
  iPhone user agents.
- phingoo repo: run its CI checks for the `release.yml` change, including workflow validation (actionlint or whatever the
  repo's CI runs).
- After launch, on the live domains:
  - `curl -sI https://www.phingoo.app/support`, `https://phingoo.dev/`, `https://ai-creed.dev/projects/phingoo/`,
    `https://ai-creed.dev/projects/ai-14all`, `https://ai-creed.dev/projects/ai-xavier/` show the statuses and targets in
    the redirect table; `https://ai-creed.dev/projects/phingoo?ref=old` returns 301 to `https://phingoo.app/` with no
    query; `https://ai-creed.dev/` and `https://ai-creed.dev/projects/ai-cortex/` still return 200 from ai-creed;
    `https://ai-creed.dev/projects/phingoo-tools` comes from ai-creed (its page or its 404), never from phingoo.app.
  - `https://phingoo.app/privacy` and `https://phingoo.app/support` return 200.
  - `relay.phingoo.app` accepts a WebSocket connection (the address the privacy page names).
  - Each download button's target returns 302 to GitHub's file host (`curl -sI`).
  - Trigger the deploy workflow by `workflow_dispatch` and confirm the live version matches the latest release.

## Left to the builder

- Astro project layout, component split, and whether the hero mock is a plain script or a small island.
- Exact script names in `package.json`, Playwright setup, and the Node and pnpm pinning method.
- How to produce the social image (static file made once, or generated at build).
- 404 page copy, within the site's short-copy rule.
- Caching headers for assets; HTML should not be cached long, so a redeploy shows the new version.
- Retry and timeout for the build-time GitHub request, as long as a final failure fails the build.
- Wording of the phingoo release step's log output and error message.
