#!/usr/bin/env bash
# =============================================================
# setup-vps.sh — Ciwan OS — Configuration complète du VPS
# Ubuntu 24.04 · Node.js déjà installé (via n8n)
#
# Usage (en tant que root sur le VPS) :
#   curl -fsSL https://raw.githubusercontent.com/Ciwan27/rails-watch-list/claude/ciwan-os-fullstack-bZ4AG/ciwan-os/setup-vps.sh | bash
#   ou bien : bash setup-vps.sh
# =============================================================
set -euo pipefail

# ── Couleurs ─────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
BLUE='\033[0;34m'; BOLD='\033[1m'; NC='\033[0m'

log()  { echo -e "${GREEN}▶ $*${NC}"; }
warn() { echo -e "${YELLOW}⚠ $*${NC}"; }
err()  { echo -e "${RED}✗ $*${NC}" >&2; exit 1; }
sep()  { echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"; }

sep
echo -e "${BOLD}  Ciwan OS — Installation automatique${NC}"
sep

# ── Vérification root ─────────────────────────────────────────
[[ $EUID -ne 0 ]] && err "Ce script doit être exécuté en tant que root (sudo su -)"

APP_DIR="/var/www/ciwan-os"
DB_NAME="ciwanos"
DB_USER="ciwanos"
NGINX_CONF="/etc/nginx/sites-available/ciwan-os"

# ─────────────────────────────────────────────────────────────
# 1. Collecte des informations de configuration
# ─────────────────────────────────────────────────────────────
sep
echo -e "${BOLD}  Configuration de l'application${NC}"
sep
echo ""
echo "Répondez aux questions suivantes pour configurer Ciwan OS."
echo "Appuyez sur Entrée pour utiliser la valeur par défaut [entre crochets]."
echo ""

# DB Password
read -rsp "  Mot de passe PostgreSQL pour l'utilisateur '${DB_USER}' : " DB_PASS
echo ""
[[ -z "$DB_PASS" ]] && err "Le mot de passe de la base de données ne peut pas être vide."

# JWT Secret
DEFAULT_JWT=$(openssl rand -hex 32 2>/dev/null || cat /proc/sys/kernel/random/uuid | tr -d '-')
read -rp "  JWT_SECRET [généré automatiquement] : " JWT_SECRET
JWT_SECRET="${JWT_SECRET:-$DEFAULT_JWT}"

# Admin credentials
read -rp "  Identifiant admin [admin] : " ADMIN_USER
ADMIN_USER="${ADMIN_USER:-admin}"

read -rsp "  Mot de passe admin : " ADMIN_PASS
echo ""
[[ -z "$ADMIN_PASS" ]] && err "Le mot de passe admin ne peut pas être vide."

# Anthropic
read -rp "  Clé API Anthropic (optionnel, pour l'extraction IA) : " ANTHROPIC_KEY

# Port
read -rp "  Port de l'application [3001] : " APP_PORT
APP_PORT="${APP_PORT:-3001}"

# Domain
read -rp "  Nom de domaine (optionnel, ex: ciwan.example.com) [laisser vide pour IP seule] : " DOMAIN

echo ""
sep
echo -e "${BOLD}  Démarrage de l'installation…${NC}"
sep

# ─────────────────────────────────────────────────────────────
# 2. Mise à jour système
# ─────────────────────────────────────────────────────────────
log "Mise à jour des paquets…"
apt-get update -qq

# ─────────────────────────────────────────────────────────────
# 3. Node.js — vérification
# ─────────────────────────────────────────────────────────────
log "Vérification Node.js…"
if command -v node &>/dev/null; then
  NODE_VER=$(node --version)
  echo "   Node.js ${NODE_VER} détecté ✓"
  # S'assurer que node est dans le PATH global
  NODE_PATH=$(which node)
  NPM_PATH=$(which npm)
else
  log "Installation Node.js 20 LTS…"
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
  echo "   Node.js $(node --version) installé ✓"
fi

# ─────────────────────────────────────────────────────────────
# 4. PM2
# ─────────────────────────────────────────────────────────────
log "Vérification PM2…"
if command -v pm2 &>/dev/null; then
  echo "   PM2 $(pm2 --version) détecté ✓"
else
  log "Installation PM2…"
  npm install -g pm2 --quiet
  echo "   PM2 $(pm2 --version) installé ✓"
fi
pm2 startup systemd -u root --hp /root 2>/dev/null || true

# ─────────────────────────────────────────────────────────────
# 5. Nginx
# ─────────────────────────────────────────────────────────────
log "Vérification Nginx…"
if command -v nginx &>/dev/null; then
  echo "   Nginx $(nginx -v 2>&1 | grep -o '[0-9.]*') détecté ✓"
else
  log "Installation Nginx…"
  apt-get install -y nginx
fi
systemctl enable nginx --quiet
systemctl start nginx || true

# ─────────────────────────────────────────────────────────────
# 6. PostgreSQL — vérification & setup base de données
# ─────────────────────────────────────────────────────────────
log "Vérification PostgreSQL…"
if command -v psql &>/dev/null; then
  PG_VER=$(psql --version | grep -o '[0-9]\+\.[0-9]*' | head -1)
  echo "   PostgreSQL ${PG_VER} détecté ✓"
else
  log "Installation PostgreSQL…"
  apt-get install -y postgresql postgresql-contrib
  systemctl enable postgresql
  systemctl start postgresql
fi

log "Création de la base de données et de l'utilisateur…"
# Créer l'utilisateur et la base s'ils n'existent pas
sudo -u postgres psql -v ON_ERROR_STOP=0 <<SQL 2>/dev/null || true
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${DB_USER}') THEN
    CREATE USER ${DB_USER} WITH PASSWORD '${DB_PASS}';
  ELSE
    ALTER USER ${DB_USER} WITH PASSWORD '${DB_PASS}';
  END IF;
END
\$\$;

SELECT 'CREATE DATABASE ${DB_NAME} OWNER ${DB_USER}'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${DB_NAME}')
\gexec

GRANT ALL PRIVILEGES ON DATABASE ${DB_NAME} TO ${DB_USER};
ALTER DATABASE ${DB_NAME} OWNER TO ${DB_USER};
SQL
echo "   Base '${DB_NAME}' et utilisateur '${DB_USER}' prêts ✓"

# ─────────────────────────────────────────────────────────────
# 7. Création structure répertoires
# ─────────────────────────────────────────────────────────────
log "Création des répertoires…"
mkdir -p "${APP_DIR}/server"
mkdir -p "${APP_DIR}/client/dist"
mkdir -p "${APP_DIR}/uploads"
chmod 755 "${APP_DIR}/uploads"
echo "   ${APP_DIR}/ créé ✓"

# ─────────────────────────────────────────────────────────────
# 8. Fichier .env
# ─────────────────────────────────────────────────────────────
log "Création du fichier .env…"
cat > "${APP_DIR}/server/.env" <<ENV
DATABASE_URL=postgresql://${DB_USER}:${DB_PASS}@localhost:5432/${DB_NAME}
JWT_SECRET=${JWT_SECRET}
ANTHROPIC_API_KEY=${ANTHROPIC_KEY}
PORT=${APP_PORT}
NODE_ENV=production
ADMIN_USERNAME=${ADMIN_USER}
ADMIN_PASSWORD=${ADMIN_PASS}
ENV
chmod 600 "${APP_DIR}/server/.env"
echo "   .env créé ✓ (permissions 600)"

# ─────────────────────────────────────────────────────────────
# 9. ecosystem.config.js PM2
# ─────────────────────────────────────────────────────────────
log "Création ecosystem.config.js…"
cat > "${APP_DIR}/ecosystem.config.js" <<'PMCONF'
module.exports = {
  apps: [{
    name: 'ciwan-os',
    script: 'server/index.js',
    cwd: '/var/www/ciwan-os',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '512M',
    env_production: {
      NODE_ENV: 'production',
    },
  }],
};
PMCONF

# ─────────────────────────────────────────────────────────────
# 10. Configuration Nginx
# ─────────────────────────────────────────────────────────────
log "Configuration Nginx…"

# Déterminer le server_name
if [[ -n "${DOMAIN}" ]]; then
  SERVER_NAME="${DOMAIN}"
else
  SERVER_NAME="_"
fi

cat > "${NGINX_CONF}" <<NGINX
server {
    listen 80;
    server_name ${SERVER_NAME};

    # Limite taille upload → 50 Mo
    client_max_body_size 50M;

    # Fichiers statiques React (build)
    root /var/www/ciwan-os/client/dist;
    index index.html;

    # API → Node.js
    location /api/ {
        proxy_pass         http://127.0.0.1:${APP_PORT};
        proxy_http_version 1.1;
        proxy_set_header   Upgrade \$http_upgrade;
        proxy_set_header   Connection 'upgrade';
        proxy_set_header   Host \$host;
        proxy_set_header   X-Real-IP \$remote_addr;
        proxy_set_header   X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 120s;
    }

    # Fichiers uploadés
    location /uploads/ {
        alias /var/www/ciwan-os/uploads/;
        expires 7d;
        add_header Cache-Control "public, immutable";
    }

    # React SPA — toutes les autres routes
    location / {
        try_files \$uri \$uri/ /index.html;
    }

    # Compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
}
NGINX

# Activer le site
ln -sf "${NGINX_CONF}" /etc/nginx/sites-enabled/ciwan-os 2>/dev/null || true
# Désactiver le site default si présent (optionnel — on garde n8n intact)
# rm -f /etc/nginx/sites-enabled/default

nginx -t && systemctl reload nginx
echo "   Nginx configuré ✓"

# ─────────────────────────────────────────────────────────────
# 11. Script de mise à jour rapide (pour les déploiements futurs)
# ─────────────────────────────────────────────────────────────
cat > "${APP_DIR}/restart.sh" <<'RST'
#!/usr/bin/env bash
set -e
cd /var/www/ciwan-os
cd server && npm ci --omit=dev && node db/migrate.js
cd ..
pm2 startOrRestart ecosystem.config.js --env production
pm2 save
echo "Ciwan OS redémarré ✓"
RST
chmod +x "${APP_DIR}/restart.sh"

# ─────────────────────────────────────────────────────────────
# Résumé
# ─────────────────────────────────────────────────────────────
sep
echo ""
echo -e "${GREEN}${BOLD}  ✅  Environnement prêt !${NC}"
echo ""
echo -e "  ${BOLD}Prochaine étape :${NC} envoyez le code avec deploy.sh"
echo ""
echo -e "  Depuis votre machine locale :"
echo -e "  ${YELLOW}  cd ciwan-os && ./deploy.sh${NC}"
echo ""
echo -e "  Ou manuellement via SCP :"
echo -e "  ${YELLOW}  scp -r server/ root@69.62.107.153:${APP_DIR}/${NC}"
echo -e "  ${YELLOW}  scp -r client/dist root@69.62.107.153:${APP_DIR}/client/${NC}"
echo ""
echo -e "  ${BOLD}Connexion DB :${NC}"
echo -e "    postgresql://${DB_USER}:***@localhost:5432/${DB_NAME}"
echo ""
echo -e "  ${BOLD}Admin :${NC} ${ADMIN_USER} / (mot de passe défini)"
echo ""
sep
