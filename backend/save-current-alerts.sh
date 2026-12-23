#!/usr/bin/env bash
# The collection checkout is read-only from here. Never rebase precomputed
# JSON onto a changed branch. A normal fast-forward push is our atomic lock.
set -euo pipefail
root=$(git rev-parse --show-toplevel)
batch=$(mktemp -d "${RUNNER_TEMP:?}/current-alerts.XXXXXXXX")
for attempt in 1 2 3 4; do
  git fetch --no-tags origin refs/heads/main
  target="$batch/$attempt"
  git worktree add --quiet --detach "$target" FETCH_HEAD
  node "$root/backend/apply-current-alerts.mjs" "$root" "$target" "$batch/result"
  if git -C "$target" diff --cached --quiet; then
    cat "$batch/result" >> "$GITHUB_OUTPUT"
    echo 'No newer snapshots'
    exit 0
  fi
  git -C "$target" -c user.name='github-actions[bot]' \
    -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit -qm 'Publish global and U.S. alert snapshots [skip ci]'
  if git -C "$target" push origin HEAD:main; then
    cat "$batch/result" >> "$GITHUB_OUTPUT"
    echo 'saved=true' >> "$GITHUB_OUTPUT"
    exit 0
  fi
  # Leave even a dirty attempt to the ephemeral runner's temp cleanup.
  # A failed feed may have unstaged files, so reuse and removal are unsafe.
  sleep "$attempt"
done
echo '::error::Unable to persist validated alert snapshots'
exit 1
