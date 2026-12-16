# ChikaStore (`KMohZaid/NullStore`) — Agent Guide

> Note: There is no `CONTEXT.md` in this repository; see [CONFIG.md](CONFIG.md) for catalog/configuration details and this file for the full architecture and workflow context.

## Goal
**ChikaStore** (`https://chikastore.kmohzaid.dev/`, repo `KMohZaid/NullStore`) is a customized fork of NullStore serving patched Android APKs and Magisk/KSU modules built by **`KMohZaid/rvb`** (local clone at `/home/waifu/rvb`) and signed with the maintainer's `CN=Chika` keystores (backed up locally in `/home/waifu/keys/`, never commit).

## Repositories & Architecture

### 1. Website (`/home/waifu/NullStore` → `KMohZaid/NullStore`, `main`)
- **Frontend files:**
  - `index.html` (uses CRLF line endings — preserve them), `script.js`, `style.css`
  - `share.html` (per-app/variant share page; uses `./` for home links)
  - `missing.html` + `missing.js` (lists patchable apps from `awesome-morphe` not yet in `data.json`, with bundle patch lists, Play Store install badges, search, category filter, and GitHub issue request links)
  - `social-preview.svg` (ChikaStore OG preview image)
- **Data source:** All pages fetch `./data.json` directly from the hosted site (`CONFIG.owner = "KMohZaid"`, `CONFIG.repo = "rvb"`).
- **Deployment (`.github/workflows/deploy-pages.yml`):**
  - Uses an **explicit allowlist** (`cp ... dist/`). Any new HTML/JS/CSS asset **must** be added to `deploy-pages.yml` (and `vercel.json` / `wrangler.jsonc`), or GitHub Pages will return 404.
  - Stamps `${GITHUB_SHA::8}` onto `?v=...` asset query strings and writes `dist/version.json`; `script.js` and `missing.js` run `checkForNewSiteVersion()` to force a one-time reload on stale cached pages.
- **Catalog rebuild (`.github/workflows/rebuild-catalog.yml`):**
  - Clones `KMohZaid/rvb` (`website` branch manifests + `main` `.github/scripts/naming.py`) and runs `.github/scripts/rebuild_catalog.py` to regenerate `data.json`, then dispatches `deploy-pages.yml`.

### 2. Builder (`/home/waifu/rvb` → `KMohZaid/rvb`, `upstream` = `nullcpy/rvb`)
- **`main` branch:** Builder engine (`scripts/`, `.github/scripts/`, `.github/workflows/`). Keep aligned with `upstream/main` where possible (includes our fix in `.github/scripts/patchers.sh` recognizing `MorpheApp/morphe-cli` alongside `morphe-desktop`).
- **`data` branch:** Stores `configs/` (`.toml` app configs + generated `*_build.json`) and `state/` (`patch_sources.json`, `built_shape.json`, `build_content_hashes.json`, `patch_file_hashes.json`, `pending_builds.json`).
- **Configured secrets/vars on `KMohZaid/rvb`:** `KEYSTORE_*` (RSA + EC P-256 Reseam), `CODEBERG_TOKEN`, and `vars.WEBSITE_REPO = KMohZaid/NullStore`.

## What & Where to Edit

### Adding or Updating Custom Patched Apps
1. Edit **`/home/waifu/rvb/configs/patches/chika.toml`** only — keep custom apps separate from upstream's `.toml` files so `upstream/data` merges stay conflict-free.
2. Validate syntax & allowed keys before pushing:
   ```bash
   cd /home/waifu/rvb && python3 .github/scripts/compile_patch_configs.py
   ```
   *(Unknown keys are rejected at compile time.)*
3. Push TOML changes to `origin/data` using the repo's helper (never commit `configs/` to `main`):
   ```bash
   bash .github/scripts/push_data_configs.sh "feat(configs): <summary>"
   ```
4. Trigger a build and verify:
   ```bash
   gh workflow run ci.yml --repo KMohZaid/rvb --ref main
   ```
5. **Important operational notes:**
   - Do **not** clear all `state/patch_sources.json` entries at once — building all ~268 stable apps in a single GitHub Actions runner exceeds disk space. Batch into ~65–70 app chunks if a full rebuild is ever needed.
   - If a patch source uses `MorpheApp/morphe-cli` (`v2.7.0+`), set `cli-source = "MorpheApp/morphe-cli"` and `cli-version = "beta"` in `chika.toml`.
   - `Mimo-awt` is currently `enabled = false` in `chika.toml` due to an upstream Dalvik `VerifyError` in `AWTMODS/AWT-Morphe`.

### Editing the Website
- Run `node --check script.js` and `node --check missing.js` after JS edits.
- Test locally on `127.0.0.1` (never bind unauthenticated servers to `0.0.0.0`).
- Leave `share.html.backup` untracked and untouched.

## Conventions
- Never commit keystores, passwords, or tokens.
- Include `Co-authored-by: Google Antigravity <242056456+google-antigravity@users.noreply.github.com>` at the end of every commit message.
