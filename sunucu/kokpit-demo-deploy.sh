#!/usr/bin/env bash
# Kokpit Demo dağıtım betiği. GitHub Actions'ın SSH anahtarı yalnızca bunu çalıştırabilir.
# Kullanım: kokpit-demo-deploy.sh prod|dev   (SSH ile gelince argüman SSH_ORIGINAL_COMMAND'dan okunur)
set -euo pipefail

TARGET="${SSH_ORIGINAL_COMMAND:-${1:-}}"
case "$TARGET" in
  prod) DIR="$HOME/kokpit-demo/prod"; BRANCH=main;    COMPOSE=compose.prod.yml ;;
  dev)  DIR="$HOME/kokpit-demo/dev";  BRANCH=develop; COMPOSE=compose.dev.yml ;;
  *) echo "Hedef 'prod' ya da 'dev' olmalı." >&2; exit 1 ;;
esac

exec 9>"/tmp/kokpit-demo-$TARGET.lock"
flock 9

cd "$DIR"
echo "[$TARGET] $BRANCH dalı çekiliyor..."
git fetch --quiet origin "$BRANCH"
git checkout --quiet "$BRANCH"
git reset --hard --quiet "origin/$BRANCH"
echo "[$TARGET] Sürüm: $(git log -1 --format='%h %s')"

docker compose -f "$COMPOSE" up -d --build --remove-orphans
docker image prune -f >/dev/null
echo "[$TARGET] Tamam."
