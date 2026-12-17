# Launch runbook

Everything here happens outside this repo and needs the owner: Cloudflare, DNS, secrets, the phingoo and ai-creed repos,
and the checks on the live domains. It restates the spec (`docs/specs/2026-12-18-phingoo-app-site-design.md`, sections
"Redirects", "Rebuilds on release", "ai-creed.dev changes on launch day", "Launch order" and "Verification"). If the two
disagree, the spec wins.

## Cloudflare

- Custom domain: attach `phingoo.app` to the `phingoo-site` Worker.
- Proxied DNS records for `www.phingoo.app`, `phingoo.dev` and `www.phingoo.dev`. They only need to exist so the routes
  fire.
- Routes to the Worker, added in two stages (see Launch order):
  - Step 2: `www.phingoo.app/*`, `phingoo.dev/*`, `www.phingoo.dev/*`.
  - Step 4: `ai-creed.dev/projects/phingoo*`, `ai-creed.dev/projects/ai-14all*`, `ai-creed.dev/projects/ai-xavier*`.
  - No other ai-creed.dev path reaches this Worker. `www.ai-creed.dev` is out of scope.
  - The patterns end in `*` so a request with a query string (`?ref=old`) still matches. The Worker redirects only the
    six exact paths and passes every other ai-creed.dev request to the ai-creed origin.
- Confirm phingoo.app, phingoo.dev and ai-creed.dev are in the same Cloudflare account as the Worker.

Routes live in the dashboard, not in git. `wrangler.toml` declares no `routes`, so `wrangler deploy` leaves the dashboard
routes alone. The manual `workflow_dispatch` run in launch step 3 confirms the routes survive a deploy.

## Secrets

On `ai-creed/phingoo-site` (used by `deploy.yml`):

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

On `ai-creed/phingoo`:

- `PHINGOO_SITE_DISPATCH_TOKEN`: a fine-grained token.
  - Repository access: only `ai-creed/phingoo-site`.
  - Permissions: Contents read and write, plus the Metadata read GitHub adds. No other permission.
  - When you create it, check GitHub's "Create a repository dispatch event" docs that Contents write is still the
    required permission.
  - The release job only sends the dispatch with it. It never clones or pushes.

After launch, delete `AI_CREED_DEPLOY_KEY` from `ai-creed/phingoo`.

## phingoo `release.yml` change

In `ai-creed/phingoo`, `.github/workflows/release.yml`:

- Remove the step "Wait for the Windows installer on the Release". It waits only for the `.exe`, but the arm64 zip comes
  from a separate matrix leg in `release-windows.yml` and can land later.
- Remove the step "Publish manifest and downloads to ai-creed".
- Add the steps below in their place, after "Create or refresh GitHub Release". They wait (30s poll, 40-minute limit)
  until all three assets the site links are fully uploaded (exact names, state `uploaded`), then send the
  `phingoo-release` dispatch and fail unless GitHub answers 204.

```yaml
- name: Wait for every download on the Release
  # The site build fails if any of these is missing, and the arm64 zip comes
  # from a separate matrix leg in release-windows.yml, so wait for all three.
  if: github.event_name == 'push'
  shell: bash
  env:
    GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
  run: |
    version="${{ steps.resolve.outputs.version }}"
    tag="v$version"
    wanted="phingoo-$version-universal.dmg phingoo-$version-x64-Setup.exe phingoo-$version-arm64-win.zip"
    for _ in $(seq 1 80); do
      # A failed upload keeps its name with state "starter", so count only
      # finished uploads, and compare whole names literally (dots are not wildcards).
      names=$(gh release view "$tag" --json assets -q '.assets[] | select(.state == "uploaded") | .name') || names=""
      missing=""
      for asset in $wanted; do
        printf '%s\n' "$names" | grep -Fqx -- "$asset" || missing="$missing $asset"
      done
      if [ -z "$missing" ]; then
        echo "all downloads on $tag"
        exit 0
      fi
      sleep 30
    done
    echo "::error::still missing on $tag after 40 minutes:$missing. The site was not rebuilt. Rerun this job once they are uploaded."
    exit 1

- name: Ask phingoo-site to rebuild
  if: github.event_name == 'push'
  shell: bash
  env:
    DISPATCH_TOKEN: ${{ secrets.PHINGOO_SITE_DISPATCH_TOKEN }}
  run: |
    version="${{ steps.resolve.outputs.version }}"
    status=$(curl -sS -o /dev/null -w '%{http_code}' -X POST \
      -H "Accept: application/vnd.github+json" \
      -H "Authorization: Bearer $DISPATCH_TOKEN" \
      -H "X-GitHub-Api-Version: 2022-11-28" \
      https://api.github.com/repos/ai-creed/phingoo-site/dispatches \
      -d "{\"event_type\": \"phingoo-release\", \"client_payload\": {\"version\": \"$version\"}}")
    if [ "$status" != "204" ]; then
      echo "::error::phingoo-site dispatch answered $status, not 204. The site was not rebuilt."
      exit 1
    fi
    echo "dispatched phingoo-release $version"
```

Also remove from `ai-creed/phingoo`:

- `scripts/ci/update-ai-creed-downloads.mjs`.
- Its tests, `tests/unit/scripts/ci/update-ai-creed-downloads.test.ts`, and its entry in
  `tests/unit/models/legacy-name-scan.test.ts`.

Nothing in the app reads `ai-creed.dev/phingoo/latest-mac.yml` (the updater uses the GitHub provider since v0.7.1), so
no manifest copy is needed anywhere.

Run the phingoo repo's CI checks for this change, including its workflow validation.

## ai-creed.dev changes on launch day

Minimal, in `ai-creed/ai-creed`:

- The Phingoo hero and project card link to `https://phingoo.app` instead of the project page and the download module.
- Remove `src/data/ai14all-downloads.ts` and its uses, since nothing updates it any more.
- `phingoo.mdx` and `ai-xavier.mdx` can stay (the Worker redirects their URLs). Deleting them waits for the ai-creed
  rework.

## Launch order

0. Precondition: the relay answers at `wss://relay.phingoo.app` (separate relay work). The site doesn't launch before
   this.
1. Create `ai-creed/phingoo-site`, build the site, deploy to the Worker's `workers.dev` address, review. Set
   `PRIVACY_UPDATED` in `src/content/privacy.ts` to the day the site goes live on phingoo.app. If the date slips, edit
   it in the launch PR.
2. Attach `phingoo.app` as the Worker's custom domain. Create the proxied DNS records for `www.phingoo.app`,
   `phingoo.dev` and `www.phingoo.dev`, then add their routes. Confirm all three zones are in the same Cloudflare
   account as the Worker.
3. Merge the phingoo `release.yml` change and set `PHINGOO_SITE_DISPATCH_TOKEN`. Run the deploy workflow once by hand
   (`workflow_dispatch`) to confirm the site deploys and the routes survive. The next real release confirms the
   dispatch. When creating the token, confirm on GitHub's "Create a repository dispatch event" docs that Contents write
   is still the required permission (see Secrets).
4. Same day: merge the ai-creed change and add the three ai-creed.dev routes.
5. Run the live checks below.
6. Confirm `https://phingoo.app/privacy` shows the go-live date as "Last updated". Then submit Phingoo Mobile with `https://phingoo.app/privacy` and `https://phingoo.app/support`.

## Live checks

Redirects (`curl -sI <url>`, then read the status and `Location`):

| URL                                             | Status | Location                         |
| ----------------------------------------------- | ------ | -------------------------------- |
| `https://www.phingoo.app/support`               | 301    | `https://phingoo.app/support`    |
| `https://phingoo.dev/`                          | 302    | `https://phingoo.app/`           |
| `https://ai-creed.dev/projects/phingoo/`        | 301    | `https://phingoo.app/`           |
| `https://ai-creed.dev/projects/phingoo?ref=old` | 301    | `https://phingoo.app/`, no query |
| `https://ai-creed.dev/projects/ai-14all`        | 301    | `https://phingoo.app/`           |
| `https://ai-creed.dev/projects/ai-xavier/`      | 301    | `https://phingoo.app/#mobile`    |

Not redirected:

- `https://ai-creed.dev/` and `https://ai-creed.dev/projects/ai-cortex/` still return 200 from ai-creed.
- `https://ai-creed.dev/projects/phingoo-tools` comes from ai-creed (its page or its 404), never from phingoo.app.

Site:

- `https://phingoo.app/privacy` and `https://phingoo.app/support` return 200.
- `relay.phingoo.app` accepts a WebSocket connection (the address the privacy page names).
- Each download button's target returns 302 to GitHub's file host (`curl -sI`).
- Run the deploy workflow by `workflow_dispatch` and confirm the live version matches the latest release.
