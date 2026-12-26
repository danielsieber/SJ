#!/usr/bin/env bash
# Update SIE on sieberlab (Marius user service sie.service; see the sieberlab
# repo, services/sie/README.md):
#
#   bash /srv/sieberlab/services/sie/app/SJweb/deploy/update.sh            # update to origin/main
#   bash /srv/sieberlab/services/sie/app/SJweb/deploy/update.sh --check    # only show what would change
#   bash /srv/sieberlab/services/sie/app/SJweb/deploy/update.sh --units    # same commit: install units, restart
#
# 1. Refuses while an «Update DB» job or the nightly update runs (the restart
#    would cut it off) and
#    when the checkout has local changes.
# 2. Fetches origin/main and runs the tests on it in a separate worktree,
#    before anything changes: a failing test leaves the running version alone.
# 3. Copies the database consistently to /mnt/storage/sie/backups
#    (sie-before-<commit>-<time>.db; kept, not pruned).
# 4. Fast-forwards the checkout, installs requirements.lock (exact versions,
#    only when it changed), installs the units (sie.service, daily backup timer,
#    nightly update timer, hourly timer Friday to Sunday evening),
#    restarts sie.service (about 5 s offline) and checks /login.
# 5. If the page does not come back: the old commit, units and versions again,
#    restart, exit 1. The database copy of step 3 stays for a manual restore.
# Every run is appended to services/sie/data/deploy.log.
set -euo pipefail

SIE=/srv/sieberlab/services/sie
APP=$SIE/app
PY=/srv/sieberlab/.venvs/sie/bin/python
DB=$SIE/data/sie.db
BACKUPS=/mnt/storage/sie/backups
LOG=$SIE/data/deploy.log
URL=http://192.168.1.22:8791/login
UNITS=(sie.service sie-backup.service sie-backup.timer sie-update.service sie-update.timer sie-hourly.service sie-hourly.timer)
TIMERS=(sie-backup.timer sie-update.timer sie-hourly.timer)
UNIT_DIR=$HOME/.config/systemd/user

mode=update
case "${1:-}" in
  "") ;;
  --check) mode=check ;;
  --units) mode=units ;;
  *) echo "usage: $0 [--check | --units]" >&2; exit 2 ;;
esac

log() { printf '%s  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" | tee -a "$LOG"; }
fail() { log "STOP: $*"; exit 1; }

# ---------- 1. preconditions ----------
main_pid=$(systemctl --user show -p MainPID --value sie.service)
if [[ "$main_pid" != "0" ]] && pgrep -P "$main_pid" >/dev/null; then
  fail "an «Update DB» job is running (child processes of sie.service): try again when it is done"
fi
if [[ "$(systemctl --user is-active sie-update.service 2>/dev/null)" == activating ]]; then
  fail "the nightly update (sie-update.service) is running: try again when it is done"
fi
if [[ "$(systemctl --user is-active sie-hourly.service 2>/dev/null)" == activating ]]; then
  fail "the hourly update (sie-hourly.service) is running: try again when it is done"
fi
if [[ -n "$(git -C "$APP" status --porcelain --untracked-files=no)" ]]; then
  fail "local changes in $APP: commit or discard them first"
fi
old=$(git -C "$APP" rev-parse HEAD)
git -C "$APP" fetch -q origin main
new=$(git -C "$APP" rev-parse FETCH_HEAD)
if ! git -C "$APP" merge-base --is-ancestor "$old" "$new"; then
  fail "origin/main ($new) does not follow $old: no fast-forward"
fi
echo "installed: $(git -C "$APP" log -1 --format='%h %ci %s' "$old")"
echo "origin:    $(git -C "$APP" log -1 --format='%h %ci %s' "$new")"
if [[ "$mode" == check ]]; then
  git -C "$APP" log --oneline "$old..$new"
  exit 0
fi
if [[ "$mode" == update && "$old" == "$new" ]]; then
  echo "Already up to date (--units installs the units again)."
  exit 0
fi

# ---------- 2. tests on the new commit, in a separate worktree ----------
work=$(mktemp -d)
cleanup() { git -C "$APP" worktree remove --force "$work/src" >/dev/null 2>&1 || true; rm -rf "$work"; }
trap cleanup EXIT
git -C "$APP" worktree add -q --detach "$work/src" "$new"
# the lock of the new commit against the versions installed now
pins() { grep -v -E '^\s*(#|$)' | tr '[:upper:]_' '[:lower:]-' | sort; }
lock_changed=0
if ! cmp -s <(pins < "$work/src/SJweb/requirements.lock") <("$PY" -m pip freeze | pins); then
  lock_changed=1
fi
test_py=$PY
if (( lock_changed )); then   # other versions: test them in a venv of their own first
  log "requirements.lock changed: test venv"
  "$PY" -m venv "$work/venv"
  "$work/venv/bin/python" -m pip install -q -r "$work/src/SJweb/requirements.lock"
  test_py=$work/venv/bin/python
fi
log "tests of ${new:0:7}"
if ! (cd "$work/src/SJweb" && env -u SIE_DB -u SIE_PDF_ARCHIVE -u SJPDF_DATA_DIR \
        "$test_py" -m unittest discover -s tests -q); then
  fail "tests of ${new:0:7} failed: nothing changed, ${old:0:7} keeps running"
fi

# ---------- 3. database copy ----------
# with the backup module of the new commit (the old checkout may not have one yet)
copy=$(cd "$work/src/SJweb" && "$PY" -m sie.backup --db "$DB" --dest "$BACKUPS" --label "before-${new:0:7}") \
  || fail "database copy failed: nothing changed"
log "database copy: $copy"

# ---------- 4. switch, units, restart ----------
saved=$work/units-before
mkdir -p "$saved" "$UNIT_DIR"
for unit in "${UNITS[@]}"; do [[ -f "$UNIT_DIR/$unit" ]] && cp "$UNIT_DIR/$unit" "$saved/"; done
git -C "$APP" merge -q --ff-only "$new"
if (( lock_changed )); then "$PY" -m pip install -q -r "$APP/SJweb/requirements.lock"; fi
for unit in "${UNITS[@]}"; do cp "$APP/SJweb/deploy/$unit" "$UNIT_DIR/$unit"; done
systemctl --user daemon-reload
systemctl --user enable sie.service >/dev/null
for timer in "${TIMERS[@]}"; do systemctl --user enable --now "$timer" >/dev/null; done
systemctl --user restart sie.service

up() { for _ in $(seq 1 20); do
         [[ "$(curl -s -o /dev/null -w '%{http_code}' "$URL")" == 200 ]] && return 0; sleep 1
       done; return 1; }
if up; then
  log "OK ${old:0:7} -> ${new:0:7} ($(git -C "$APP" log -1 --format=%s "$new"))"
  systemctl --user --no-pager --lines=0 status sie.service | head -3
  exit 0
fi

# ---------- 5. back to the old version ----------
log "the page did not come back: back to ${old:0:7}"
git -C "$APP" reset -q --hard "$old"
if (( lock_changed )); then
  if [[ -f "$APP/SJweb/requirements.lock" ]]; then "$PY" -m pip install -q -r "$APP/SJweb/requirements.lock" || true
  else log "no requirements.lock in ${old:0:7}: the packages stay at the new versions"; fi
fi
for unit in "${UNITS[@]}"; do
  if [[ -f "$saved/$unit" ]]; then cp "$saved/$unit" "$UNIT_DIR/$unit"
  else
    [[ "$unit" == *.timer ]] && systemctl --user disable --now "$unit" >/dev/null 2>&1 || true
    rm -f "$UNIT_DIR/$unit"
  fi
done
systemctl --user daemon-reload
systemctl --user restart sie.service
if up; then fail "${new:0:7} did not start; ${old:0:7} runs again (journalctl --user -u sie.service)"; fi
fail "${old:0:7} does not start either: journalctl --user -u sie.service; database copy $copy"
