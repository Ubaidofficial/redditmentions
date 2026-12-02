#!/usr/bin/env bash
# Sets up the GitHub Actions self-hosted runner that deploys askthesubs.com (.github/workflows/deploy.yml).
# Run it on the VPS as root:
#   sudo bash scripts/setup-vps-runner.sh <REGISTRATION_TOKEN>
# Get the token from GitHub: repository Settings > Actions > Runners > New self-hosted runner (Linux). It is valid
# for one hour. The runner runs as its own user ("ghrunner") under systemd and starts again after a reboot.
# Needs Linux on x64 or arm64, with curl, tar and git. Node.js is installed per job by actions/setup-node.
set -euo pipefail

TOKEN="${1:?Usage: sudo bash scripts/setup-vps-runner.sh <REGISTRATION_TOKEN>}"
REPO_URL="https://github.com/Ubaidofficial/redditmentions"
RUNNER_USER="ghrunner"
RUNNER_DIR="/opt/actions-runner-askthesubs"
LABELS="askthesubs-deploy"

[ "$(id -u)" -eq 0 ] || { echo "Run as root (sudo)."; exit 1; }
for cmd in curl tar git; do command -v "$cmd" >/dev/null || { echo "Missing $cmd: install it first."; exit 1; }; done

case "$(uname -m)" in
  x86_64) ARCH=x64 ;;
  aarch64|arm64) ARCH=arm64 ;;
  *) echo "Unsupported CPU: $(uname -m)"; exit 1 ;;
esac

id "$RUNNER_USER" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$RUNNER_USER"
mkdir -p "$RUNNER_DIR"
chown "$RUNNER_USER:$RUNNER_USER" "$RUNNER_DIR"
cd "$RUNNER_DIR"

if [ ! -f ./config.sh ]; then
  VERSION="$(curl -fsSL https://api.github.com/repos/actions/runner/releases/latest | grep -o '"tag_name": *"v[^"]*"' | grep -o '[0-9][0-9.]*')"
  [ -n "$VERSION" ] || { echo "Could not find the latest runner version."; exit 1; }
  echo "Downloading actions/runner $VERSION ($ARCH)..."
  sudo -u "$RUNNER_USER" curl -fsSL -o runner.tar.gz \
    "https://github.com/actions/runner/releases/download/v${VERSION}/actions-runner-linux-${ARCH}-${VERSION}.tar.gz"
  sudo -u "$RUNNER_USER" tar xzf runner.tar.gz
  rm runner.tar.gz
  ./bin/installdependencies.sh
fi

sudo -u "$RUNNER_USER" ./config.sh --unattended --replace \
  --url "$REPO_URL" --token "$TOKEN" \
  --name "$(hostname)-askthesubs" --labels "$LABELS" --work _work

./svc.sh install "$RUNNER_USER"
./svc.sh start
./svc.sh status | head -5
echo
echo "Done. In GitHub (Settings > Actions > Runners) the runner should show as Idle with the label $LABELS."
