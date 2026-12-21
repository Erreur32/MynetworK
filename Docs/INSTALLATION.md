# Installation and configuration

**English** | [Français](INSTALLATION.fr.md) | [Back to README](../README.md)

## Contents

- [Prerequisites](#prerequisites)
- [Docker Compose](#docker-compose)
- [The `.env` file and `JWT_SECRET`](#the-env-file-and-jwt_secret)
- [First login](#first-login)
- [Updating](#updating)
- [Optional: external configuration file](#optional-external-configuration-file)
- [Reverse proxy (Nginx)](#reverse-proxy-nginx)
- [Environment variables](#environment-variables)

## Prerequisites

- Docker and Docker Compose
- LAN access to your Freebox and/or UniFi controller

## Docker Compose

Create a `docker-compose.yml`:

```yaml
services:
  mynetwork:
    image: ghcr.io/erreur32/mynetwork:latest
    container_name: mynetwork
    restart: unless-stopped

    ports:
      # Dashboard port on the host (default: 7505)
      - "${DASHBOARD_PORT:-7505}:3000"

    environment:
      # Required, no fallback in production (see below)
      JWT_SECRET: ${JWT_SECRET}

      CONFIG_FILE_PATH: ${CONFIG_FILE_PATH:-/app/config/mynetwork.conf}
      FREEBOX_HOST: ${FREEBOX_HOST:-mafreebox.freebox.fr}
      FREEBOX_TOKEN_FILE: /app/data/freebox_token.json

      # Host metrics (read-only mounts below)
      HOST_ROOT_PATH: ${HOST_ROOT_PATH:-/host}

      # Only with a reverse proxy
      # PUBLIC_URL: https://dashboard.example.com

    volumes:
      # Persistent data: SQLite database, Freebox token, vendor database
      - ./data:/app/data
      # Host metrics, read-only: CPU, RAM, network, ARP table, hostname
      - /proc:/host/proc:ro
      - /sys:/host/sys:ro
      - /etc/hostname:/host/etc/hostname:ro
      - /etc/hosts:/host/etc/hosts:ro

    # Least privilege: drop everything, add back only what the scanner needs
    cap_drop:
      - ALL
    cap_add:
      - NET_RAW    # ping, ARP
      - NET_ADMIN  # ARP table
      - SETUID     # entrypoint drops to the "node" user
      - SETGID

    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://127.0.0.1:3000/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
```

Then start it:

```bash
docker compose up -d
docker compose logs -f     # follow the logs
```

The dashboard is available at `http://localhost:7505` from the host, or `http://<SERVER-IP>:7505` from the LAN.

> [!IMPORTANT]
> **Since v0.7.80**, the `/:/host:ro` and `docker.sock` mounts are gone for security reasons. If you upgrade from an older version, see the [CHANGELOG](../CHANGELOG.md#0780---2026-04-15) for the migration.

## The `.env` file and `JWT_SECRET`

`JWT_SECRET` signs and verifies every login token. Anyone who knows it can forge a valid token and get full admin access. **It is required: the server refuses to start without it.**

Docker Compose reads a `.env` file placed next to `docker-compose.yml`:

```bash
# 1. Generate a strong secret (32 bytes or more)
openssl rand -base64 32

# 2. Create .env
cat > .env <<'EOF'
JWT_SECRET=paste_the_generated_secret_here
DASHBOARD_PORT=7505
FREEBOX_HOST=mafreebox.freebox.fr
# PUBLIC_URL=https://mynetwork.example.com
EOF

# 3. Restrict access to the file
chmod 600 .env
```

On Windows PowerShell, generate the secret with:

```powershell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

To use another file, pass it explicitly: `docker compose --env-file .env.production up -d`.

### Check that it is applied

If the container stops right after starting, look at the logs:

```bash
docker compose logs mynetwork | grep -i jwt_secret
```

*"JWT_SECRET environment variable is required"* means the variable did not reach the container: check that `.env` sits next to `docker-compose.yml`, or pass it with `--env-file`.

### Good practice

- At least 32 characters (64 recommended), from a random generator, never a password.
- One secret per instance, and different secrets for development and production.
- Never commit `.env`; use a secrets manager for sensitive deployments.

### Rotation

1. Generate a new secret and replace it in `.env`.
2. Restart: `docker compose up -d --force-recreate`.
3. Every user has to log in again: existing tokens are invalidated.

Rotate it periodically (every 6 to 12 months) or right away if you suspect a leak.

## First login

1. Open the dashboard.
2. Log in with `admin` / `admin123` (override them with `DEFAULT_ADMIN_USERNAME` and `DEFAULT_ADMIN_PASSWORD` before the first start).
3. **Change the password immediately.**
4. Enable and configure your sources on the **Plugins** page: [Freebox](CONNEXION_FREEBOX.md), [UniFi](CONFIGURATION_UNIFI.md), network scan.

## Updating

```bash
docker compose pull
docker compose up -d
```

The running version is shown in the UI footer and in the container logs at startup. Data in `./data` is kept across updates; back it up like any database.

## Optional: external configuration file

Configuration can also live in a `.conf` file, handy to version or copy between instances.

1. Create it from the example:
   ```bash
   cp config/mynetwork.conf.example config/mynetwork.conf
   ```
2. Mount it read-only:
   ```yaml
   volumes:
     - ./config/mynetwork.conf:/app/config/mynetwork.conf:ro
   ```
3. At startup, if the file exists it is imported into the database; otherwise the current configuration is exported to it.

API endpoints (admin): `GET /api/config/export`, `POST /api/config/import`, `GET /api/config/file`, `POST /api/config/sync`.

## Reverse proxy (Nginx)

Without a reverse proxy, nothing to do: the app answers on the mapped port.

With one, set `PUBLIC_URL` to the public address (not the container's), and forward WebSockets:

```yaml
environment:
  PUBLIC_URL: https://mynetwork.example.com
```

```nginx
server {
    listen 80;
    server_name mynetwork.example.com;

    location / {
        proxy_pass http://192.168.1.150:7505;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

- Full HTTP/HTTPS example: [nginx.example.conf](nginx.example.conf)
- WebSocket details: [NGINX_WEBSOCKET_CONFIG.md](NGINX_WEBSOCKET_CONFIG.md)
- MCP, API tokens and the Prometheus export are LAN-only. If the proxy is the only path to the app, see `MCP_TRUSTED_PROXIES` in the [MCP guide](MCP.md#behind-a-reverse-proxy).

## Environment variables

The most common ones:

| Variable | Default | Purpose |
|---|---|---|
| `JWT_SECRET` | none (required) | Signs login tokens |
| `DASHBOARD_PORT` | `7505` | Port published on the host |
| `PUBLIC_URL` | empty | Public URL when behind a reverse proxy |
| `FREEBOX_HOST` | `mafreebox.freebox.fr` | Freebox address |
| `TZ` | `Europe/Paris` | Timezone for logs and schedules |
| `HOST_IP` | auto-detected | Host IP shown in the UI and logs |
| `DEFAULT_ADMIN_USERNAME` / `DEFAULT_ADMIN_PASSWORD` | `admin` / `admin123` | First admin account, created once |
| `MCP_ENABLED` | `true` | Turns the MCP endpoint on or off |
| `MCP_TRUSTED_PROXIES` | empty | Proxies whose `X-Forwarded-For` is trusted for LAN-only checks |

Every variable: [VARIABLES_ENVIRONNEMENT.md](VARIABLES_ENVIRONNEMENT.md). Production issues: [TROUBLESHOOTING_PROD.md](TROUBLESHOOTING_PROD.md), full reset: [RESET_DOCKER_PROD.md](RESET_DOCKER_PROD.md).
