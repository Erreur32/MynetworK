# Environment variables

**English** | [Français](VARIABLES_ENVIRONNEMENT.fr.md) | [Back to README](../README.md)

Every variable read by the server, with its default and effect. For a first install, only `JWT_SECRET` is required: see [INSTALLATION.md](INSTALLATION.md).

## Contents

- [Where variables come from](#where-variables-come-from)
- [Core](#core)
- [Network and reverse proxy](#network-and-reverse-proxy)
- [Freebox](#freebox)
- [Network scan](#network-scan)
- [MCP and machine access](#mcp-and-machine-access)
- [Host metrics and Docker](#host-metrics-and-docker)
- [Home Assistant](#home-assistant)
- [Debugging and development](#debugging-and-development)
- [Run modes](#run-modes)

## Where variables come from

With Docker Compose, from highest to lowest priority:

1. Variables exported in the shell that runs `docker compose`.
2. The `.env` file next to `docker-compose.yml` (read automatically), or the one given with `--env-file`.
3. Defaults written in the compose file (`${VAR:-default}`).

Only variables listed under `environment:` reach the container. Outside Docker (`npm run dev`), the server reads `.env` at the project root through `dotenv`.

> [!WARNING]
> Never commit `.env`: it holds `JWT_SECRET`.

## Core

| Variable | Default | Effect |
|---|---|---|
| `JWT_SECRET` | none, **required** | Signs login tokens. The server refuses to start without it. Generate with `openssl rand -base64 32`. |
| `JWT_EXPIRES_IN` | `7d` | Session lifetime, used when no value is set in Administration > Security. |
| `DEFAULT_ADMIN_USERNAME` | `admin` | First admin account, created only when the user table is empty. |
| `DEFAULT_ADMIN_PASSWORD` | `admin123` | Its password: change it at first login. |
| `DEFAULT_ADMIN_EMAIL` | `admin@localhost` | Its email. |
| `TZ` | `Europe/Paris` (compose) | Timezone for logs and schedules. |
| `CONFIG_FILE_PATH` | `/app/config/mynetwork.conf` | Optional `.conf` file, see [INSTALLATION.md](INSTALLATION.md#optional-external-configuration-file). |
| `DATABASE_PATH` | `data/dashboard.db` | SQLite database file. |
| `LANGUAGE`, `THEME` | `fr`, `dark` | Values written when the `.conf` file is first generated. |

## Network and reverse proxy

| Variable | Default | Effect |
|---|---|---|
| `DASHBOARD_PORT` | `7505` | Port published on the host (compose only; the app listens on 3000 in the container). |
| `PORT` / `SERVER_PORT` | `3000` in production, `3003` in development | Port the server listens on. Leave it alone in Docker. |
| `PUBLIC_URL` (alias `DASHBOARD_URL`) | empty | Public URL when the app is behind a reverse proxy. Can also be set in Administration > General. |
| `HOST_IP` | auto-detected | Host IP shown in the UI and logs, when auto-detection from the container is wrong. |
| `SHOW_PORTS` | `true` | Set to `false` to hide ports in the URLs printed at startup. |
| `REQUIRE_HTTPS` | `false` | Informational flag returned by the security settings; it does not force HTTPS by itself. |

## Freebox

| Variable | Default | Effect |
|---|---|---|
| `FREEBOX_HOST` | `mafreebox.freebox.fr` | Freebox host name. |
| `FREEBOX_URL` | `https://<FREEBOX_HOST>` | Full API URL, overrides `FREEBOX_HOST`. |
| `FREEBOX_LOCAL_IP` | `192.168.1.254` | Freebox LAN address. |
| `FREEBOX_TOKEN_FILE` | `/app/data/freebox_token.json` in Docker | Where the pairing token is stored. Keep it in the `data` volume. |
| `FREEBOX_API_VERSION` | `v14` | Freebox OS API version. |
| `FREEBOX_APP_ID`, `FREEBOX_APP_NAME`, `FREEBOX_APP_VERSION`, `FREEBOX_DEVICE_NAME` | `fr.mynetwork.dashboard`, ... | Identity shown on the Freebox during pairing. Changing `FREEBOX_APP_ID` requires a new pairing. |

Pairing details: [CONNEXION_FREEBOX.md](CONNEXION_FREEBOX.md).

## Network scan

| Variable | Default | Effect |
|---|---|---|
| `DEFAULT_SCAN_RANGE` | `192.168.1.0/24` | Range proposed by default for scans (editable in the UI). |
| `DEFAULT_PING_TARGET` | `8.8.8.8` | Default latency target. |

## MCP and machine access

| Variable | Default | Effect |
|---|---|---|
| `MCP_ENABLED` | `true` | `false` turns the `/api/mcp` endpoint off. |
| `MCP_TRUSTED_PROXIES` | empty | IPv4 or CIDR list of reverse proxies whose `X-Forwarded-For` is trusted by the LAN-only checks (MCP, API tokens, Prometheus export). Empty: the TCP peer address is used. See [MCP.md](MCP.md#behind-a-reverse-proxy). |

## Host metrics and Docker

| Variable | Default | Effect |
|---|---|---|
| `HOST_ROOT_PATH` | `/host` | Where the host's `/proc`, `/sys` and `/etc` files are mounted read-only. |
| `CONTAINER_NAME` | auto | Container name shown at startup. |
| `GITHUB_TOKEN` | empty | Optional, raises the GitHub rate limit of the update check. |

## Home Assistant

| Variable | Default | Effect |
|---|---|---|
| `INGRESS_MODE` / `ADDON_INGRESS` | unset | `1` when running as a Home Assistant add-on behind Ingress (set by the add-on). |

## Debugging and development

| Variable | Effect |
|---|---|
| `NODE_ENV` | `production` in the image; `development` with `npm run dev`. |
| `DEBUG`, `DEBUG_VERBOSE`, `DEBUG_SYSTEM` | `true` for verbose system logs. |
| `DEBUG_UPGRADE` | `true` to log WebSocket upgrade requests. |
| `VITE_PORT` | Vite dev server port (development only). |
| `MOCK_FREEBOX_MODEL` | Forces the detected Freebox model (development only). |

## Run modes

| | `npm run dev` | `docker compose` (production) |
|---|---|---|
| Runs | Node.js and Vite on the host | The GHCR image |
| Variables | `.env` at the project root + shell | `environment:` of the compose file, fed by `.env` |
| Ports | Vite on `5173`, API on `3003` | Host `7505` to container `3000` |

`docker-compose.local.yml` builds the image locally from the `Dockerfile`, for testing a change in a container.
