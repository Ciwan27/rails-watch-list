#!/usr/bin/env bash
# =============================================================
# deploy.sh — Ciwan OS deployment script
# Usage: ./deploy.sh [user@host] [remote_path]
# Defaults: root@69.62.107.153  /var/www/ciwan-os
# =============================================================
set -euo pipefail

VPS_USER="${VPS_USER:-root}"
VPS_HOST="${VPS_HOST:-69.62.107.153}"
VPS_PATH="${VPS_PATH:-/var/www/ciwan-os}"
SSH_TARGET="${VPS_USER}@${VPS_HOST}"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Ciwan OS — Deployment"
echo "  Target : ${SSH_TARGET}:${VPS_PATH}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ── 1. Build frontend ────────────────────────────────────────
echo ""
echo "▶  Building frontend…"
(cd client && npm ci && npm run build)
echo "✓  Frontend built → client/dist"

# ── 2. Upload frontend dist ──────────────────────────────────
echo ""
echo "▶  Uploading frontend dist…"
ssh "${SSH_TARGET}" "mkdir -p ${VPS_PATH}/client"
scp -r client/dist "${SSH_TARGET}:${VPS_PATH}/client/dist"
echo "✓  client/dist uploaded"

# ── 3. Upload server ─────────────────────────────────────────
echo ""
echo "▶  Uploading server…"
ssh "${SSH_TARGET}" "mkdir -p ${VPS_PATH}/server"
# Exclude node_modules and .env
rsync -avz --exclude='node_modules' --exclude='.env' \
  server/ "${SSH_TARGET}:${VPS_PATH}/server/"
echo "✓  server/ uploaded"

# ── 4. Upload ecosystem config ───────────────────────────────
scp ecosystem.config.js "${SSH_TARGET}:${VPS_PATH}/"
echo "✓  ecosystem.config.js uploaded"

# ── 5. Install server dependencies on VPS ───────────────────
echo ""
echo "▶  Installing server dependencies on VPS…"
ssh "${SSH_TARGET}" "cd ${VPS_PATH}/server && npm ci --omit=dev"
echo "✓  Dependencies installed"

# ── 6. Run migrations ────────────────────────────────────────
echo ""
echo "▶  Running DB migrations…"
ssh "${SSH_TARGET}" "cd ${VPS_PATH}/server && node db/migrate.js"
echo "✓  Migrations done"

# ── 7. Restart PM2 ──────────────────────────────────────────
echo ""
echo "▶  Restarting PM2…"
ssh "${SSH_TARGET}" "cd ${VPS_PATH} && pm2 startOrRestart ecosystem.config.js --env production && pm2 save"
echo "✓  PM2 restarted"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅  Deployment complete!"
echo "  App running at http://${VPS_HOST}:3001"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
