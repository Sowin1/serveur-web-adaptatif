#!/usr/bin/env bash
set -Eeuo pipefail

GREEN='\033[1;32m'
RED='\033[1;31m'
NC='\033[0m'

if [[ $EUID -ne 0 ]]; then
    echo -e "${RED}Erreur : initInstall.sh doit être lancé par installation.sh avec sudo${NC}"
    exit 1
fi

PROJECT_DIR="$(realpath -e "$PROJECT_DIR")"
INSTALLATION_DIR="$(realpath -e "$INSTALLATION_DIR")"

NODE_PATH="$(command -v node)"

JOURNAL_SYSTEM_MAX_USE="100M"
JOURNAL_MAX_RETENTION="7d"
SERVICE_RESTART_DELAY="5s"
SERVICE_START_LIMIT_BURST="5"
SERVICE_START_LIMIT_INTERVAL="60s"

# Move environment file

mv "$INSTALLATION_DIR/.env" "$PROJECT_DIR/.env"
cd "$PROJECT_DIR"

# Build project

pnpm --filter frontend build
pnpm --filter backend build

install -d -m 0755 /etc/systemd/journald.conf.d
tee /etc/systemd/journald.conf.d/serveur-web-adaptatif.conf > /dev/null <<EOF
[Journal]
SystemMaxUse=$JOURNAL_SYSTEM_MAX_USE
MaxRetentionSec=$JOURNAL_MAX_RETENTION
EOF

systemctl restart systemd-journald

# Configure backend systemd service

tee /etc/systemd/system/backend.service > /dev/null <<EOF
[Unit]
Description=NestJS Backend
After=network.target
StartLimitBurst=$SERVICE_START_LIMIT_BURST
StartLimitIntervalSec=$SERVICE_START_LIMIT_INTERVAL

[Service]
Type=simple
User=$USER
WorkingDirectory=$PROJECT_DIR/backend
ExecStart=$NODE_PATH dist/main.js
Environment=NODE_ENV=production
EnvironmentFile=$PROJECT_DIR/.env
Restart=always
RestartSec=$SERVICE_RESTART_DELAY

[Install]
WantedBy=multi-user.target
EOF

# Configure frontend systemd service

tee /etc/systemd/system/frontend.service > /dev/null <<EOF
[Unit]
Description=NextJS Frontend
After=network.target backend.service
StartLimitBurst=$SERVICE_START_LIMIT_BURST
StartLimitIntervalSec=$SERVICE_START_LIMIT_INTERVAL

[Service]
Type=simple
User=$USER
WorkingDirectory=$PROJECT_DIR/frontend
ExecStart=$NODE_PATH node_modules/next/dist/bin/next start -p 3001 -H 127.0.0.1
Environment=NODE_ENV=production
EnvironmentFile=$PROJECT_DIR/.env
Restart=always
RestartSec=$SERVICE_RESTART_DELAY

[Install]
WantedBy=multi-user.target
EOF

# Start services

systemctl daemon-reload
systemctl enable --now backend frontend
systemctl restart backend frontend

# Configure Nginx reverse proxy

tee /etc/nginx/sites-available/$USER > /dev/null <<'EOF'
server {
    listen 80;
    server_name _;

    location /api/ {
        proxy_pass http://127.0.0.1:3000/innovant/;
        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

# Enable Nginx configuration

ln -sfn /etc/nginx/sites-available/$USER \
    /etc/nginx/sites-enabled/$USER

rm -f /etc/nginx/sites-enabled/default

nginx -t
systemctl enable --now nginx
systemctl reload nginx

# Cleaning

rm -rf "$PROJECT_DIR/hooks"

rm -f "$BASE_DIR/installation.sh" \
      "$PROJECT_DIR/setup.sh" \
      "$PROJECT_DIR/README.md"

cd "$PROJECT_DIR"

rm -rf backend/src \
       backend/test \
       backend/nest-cli.json \
       backend/playwright.config.ts \
       backend/tsconfig.build.json \
       backend/tsconfig.build.tsbuildinfo \
       backend/tsconfig.json \
       backend/vitest.config.e2e.ts \
       backend/vitest.config.ts

rm -rf frontend/app \
       frontend/component \
       frontend/AGENTS.md \
       frontend/CLAUDE.md \
       frontend/README.md \
       frontend/eslint.config.mjs \
       frontend/postcss.config.mjs \
       frontend/next-env.d.ts


rm -rf "$INSTALLATION_DIR"

echo -e "${GREEN}Installation completed${NC}"
