#!/bin/bash
# Runs on the AWS server (Ubuntu 24.04), started by deploy.sh. Safe to run again for a new version.
set -euo pipefail
HOST="$1"; NODE=v26.14.0; APP=/opt/are-funding
[[ "$HOST" =~ ^[a-z0-9.-]+$ ]] || { echo "Bad address: $HOST"; exit 1; }
export DEBIAN_FRONTEND=noninteractive
cloud-init status --wait >/dev/null 2>&1 || true
apt-get update -qq && apt-get install -y -qq caddy curl xz-utils >/dev/null

if [[ "$(/opt/node/bin/node --version 2>/dev/null)" != "$NODE" ]]; then
  case "$(uname -m)" in x86_64) A=x64;; aarch64) A=arm64;; *) echo "Unknown processor"; exit 1;; esac
  T=$(mktemp -d); F="node-$NODE-linux-$A.tar.xz"
  curl -fsSL "https://nodejs.org/dist/$NODE/$F" -o "$T/$F"; curl -fsSL "https://nodejs.org/dist/$NODE/SHASUMS256.txt" -o "$T/sums"
  (cd "$T" && grep " $F\$" sums | sha256sum -c -)
  rm -rf /opt/node; mkdir /opt/node; tar -xJf "$T/$F" -C /opt/node --strip-components=1; rm -rf "$T"
fi

id are >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin are
rm -rf "$APP.new"; mkdir "$APP.new"; tar -xzf /tmp/are-app.tgz -C "$APP.new" --no-same-owner
systemctl stop are-funding 2>/dev/null || true
# Funding updates and today's AI count that were saved on the server are kept.
for f in data/updates.json data/usage.json src/imported.js; do [[ -f "$APP/$f" ]] && cp "$APP/$f" "$APP.new/$f"; done
chown -R are:are "$APP.new"
rm -rf "$APP.old"; [[ -d "$APP" ]] && mv "$APP" "$APP.old"; mv "$APP.new" "$APP"

install -d -m 700 /etc/are-funding
install -m 600 /tmp/are.env /etc/are-funding/env; rm -f /tmp/are.env /tmp/are-app.tgz
cat > /etc/systemd/system/are-funding.service <<UNIT
[Unit]
Description=Are Funding Finder
After=network-online.target
Wants=network-online.target
[Service]
User=are
WorkingDirectory=$APP
EnvironmentFile=/etc/are-funding/env
Environment=APP_HOST=$HOST MAX_CHATS=200 MAX_DRAFTS=100
ExecStart=/opt/node/bin/node scripts/serve.mjs --daily
Restart=always
RestartSec=3
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
ReadWritePaths=$APP/data $APP/src
[Install]
WantedBy=multi-user.target
UNIT
# Caddy gets and renews the HTTPS certificate by itself.
cat > /etc/caddy/Caddyfile <<CADDY
$HOST {
	encode gzip
	header Strict-Transport-Security "max-age=86400"
	header X-Frame-Options DENY
	reverse_proxy 127.0.0.1:4173
}
CADDY
systemctl daemon-reload; systemctl enable -q are-funding caddy; systemctl restart are-funding caddy
for _ in $(seq 20); do curl -fs -o /dev/null http://localhost:4173/ && { echo "The app runs on the server."; exit 0; }; sleep 1; done
journalctl -u are-funding -n 20 --no-pager; exit 1
