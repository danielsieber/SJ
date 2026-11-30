#!/usr/bin/env bash
# Update SIE on sieberlab: pull main, run the tests, restart the user service.
#   bash /srv/sieberlab/services/sie/app/SJweb/deploy/update.sh
set -euo pipefail

APP=/srv/sieberlab/services/sie/app
PY=/srv/sieberlab/.venvs/sie/bin/python

git -C "$APP" pull --ff-only
cd "$APP/SJweb"
"$PY" -m pip install -q -r requirements.txt
"$PY" -m unittest discover -s tests
mkdir -p ~/.config/systemd/user
cp deploy/sie.service ~/.config/systemd/user/sie.service
systemctl --user daemon-reload
systemctl --user enable sie.service >/dev/null
systemctl --user restart sie.service
sleep 2
systemctl --user --no-pager --lines=0 status sie.service
curl -s -o /dev/null -w "login page: HTTP %{http_code}\n" http://127.0.0.1:8791/login
