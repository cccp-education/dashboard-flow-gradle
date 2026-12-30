#!/usr/bin/env bash
# Publish the Brooklin Flow site onto the `dashboard` branch (GitHub Pages).
# Automated by .github/workflows/publish-pages.yml (path-filtered push + manual dispatch).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

branch="${PAGES_BRANCH:-dashboard}"
repo_url="${PAGES_REPO_URL:-$(git remote get-url origin)}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# 1. Build the Vite/React Flow UI (dist/).
(cd dashboard-flow-plugin/ui && npm ci && npm run build)

# 2. Package the built assets via the Gradle plugin (ui/dist -> build/dashboard-flow).
./gradlew generateDashboardFlow --no-daemon --console=plain
site="build/dashboard-flow"
test -f "$site/index.html" || { printf 'missing generated index.html\n' >&2; exit 1; }

# 3. Preserve data from the previous published branch (graph.json is 11 MB, not versioned).
mkdir -p "$site/data"
git fetch --quiet --depth 1 origin "$branch"
git show "FETCH_HEAD:data/graph.json" > "$site/data/graph.json"
git show "FETCH_HEAD:data/dashboard-data.json" > "$site/data/dashboard-data.json"

# Refresh the ALGER overlay from its published branch when reachable (read-only).
overlay_url="${ALGER_OVERLAY_URL:-https://raw.githubusercontent.com/cccp-education/dashboard-gradle/dashboard/dashboard-data.json}"
if curl -fsSL "$overlay_url" -o "$work/dashboard-data.json"; then
  if jq -e '.schemaVersion == "1.0" and (.boroughs | length) > 0' "$work/dashboard-data.json" >/dev/null; then
    cp "$work/dashboard-data.json" "$site/data/dashboard-data.json"
  fi
fi

test -s "$site/data/graph.json" || { printf 'missing data/graph.json\n' >&2; exit 1; }
test -s "$site/data/dashboard-data.json" || { printf 'missing data/dashboard-data.json\n' >&2; exit 1; }

# 4. Snapshot site-only orphan branch (force push = deployment snapshot).
snapshot="$work/snapshot"
mkdir -p "$snapshot"
cp -R "$site"/. "$snapshot"/
touch "$snapshot/.nojekyll"

cd "$snapshot"
git init --quiet -b "$branch"
git config user.name "cccp-education-bot"
git config user.email "cccp-education@users.noreply.github.com"
git add .
git commit --quiet -m "chore(pages): publish Brooklin Flow ${GITHUB_SHA:-local}"
if [ "${PAGES_PUSH:-1}" = "1" ]; then
  git push --force "$repo_url" "$branch"
fi
printf 'PUBLISHED %s branch: %s files\n' "$branch" "$(find . -type f -not -path './.git/*' | wc -l)"
