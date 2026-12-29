#!/bin/bash
# Puts the app on an AWS Lightsail server: bash deploy/deploy.sh <static IP> <key file> [own domain]
set -euo pipefail
cd "$(dirname "$0")/.."
IP="${1:?Give the static IP address}"; KEY="${2:?Give the key file from AWS}"; HOST="${3:-${IP//./-}.sslip.io}"
[[ -f .env ]] || { echo "The .env file with the team key is missing."; exit 1; }
chmod 600 "$KEY"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
COPYFILE_DISABLE=1 tar -czf "$T/are-app.tgz" --exclude '*.tmp' --exclude data/usage.json index.html review.html package.json src scripts data
SSH=(-i "$KEY" -o StrictHostKeyChecking=accept-new)
ssh "${SSH[@]}" "ubuntu@$IP" 'umask 077; cat > /tmp/are.env' < .env
scp -q "${SSH[@]}" "$T/are-app.tgz" deploy/setup.sh "ubuntu@$IP:/tmp/"
ssh "${SSH[@]}" "ubuntu@$IP" "sudo bash /tmp/setup.sh '$HOST'"
echo "Waiting for the HTTPS certificate..."
for _ in $(seq 30); do curl -fs -o /dev/null "https://$HOST/" && { echo "Ready: https://$HOST"; exit 0; }; sleep 4; done
echo "The server runs, but https://$HOST does not answer yet. Is port 443 (HTTPS) open under Networking in Lightsail?"; exit 1
