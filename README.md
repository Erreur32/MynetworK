<div align="center">

<img src="src/icons/logo_mynetwork.svg" alt="MynetworK" width="96" height="96" />

# MynetworK

**Multi-source network dashboard: Freebox, UniFi and network scanner in one place.**

![MynetworK](https://img.shields.io/badge/MynetworK-0.13.18-111827?style=for-the-badge)
![Status](https://img.shields.io/badge/Status-PRODUCTION-374151?style=for-the-badge)
[![GHCR](https://img.shields.io/badge/GHCR-mynetwork-0ea5e9?style=for-the-badge&logo=docker&logoColor=white)](https://github.com/Erreur32/MynetworK/pkgs/container/mynetwork)
![License](https://img.shields.io/badge/License-MIT-111827?style=for-the-badge)

![React](https://img.shields.io/badge/React-19-111827?style=for-the-badge&logo=react&logoColor=38bdf8)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-111827?style=for-the-badge&logo=typescript&logoColor=60a5fa)
![Docker](https://img.shields.io/badge/Docker-Ready-1f2937?style=for-the-badge&logo=docker&logoColor=38bdf8)

[![OSSF Scorecard](https://img.shields.io/ossf-scorecard/github.com/Erreur32/MynetworK?style=for-the-badge&label=Scorecard)](https://scorecard.dev/viewer/?uri=github.com/Erreur32/MynetworK)
[![CodeQL](https://img.shields.io/badge/CodeQL-active-brightgreen?style=for-the-badge&logo=github)](https://github.com/Erreur32/MynetworK/security/code-scanning)
[![SonarCloud](https://img.shields.io/sonar/quality_gate/Erreur32_MynetworK?server=https%3A%2F%2Fsonarcloud.io&style=for-the-badge&logo=sonarcloud&logoColor=white&label=Sonar)](https://sonarcloud.io/summary/overall?id=Erreur32_MynetworK)
[![Snyk](https://img.shields.io/github/actions/workflow/status/Erreur32/MynetworK/snyk.yml?branch=main&style=for-the-badge&logo=snyk&label=Snyk)](https://github.com/Erreur32/MynetworK/actions/workflows/snyk.yml)

**English** | [Français](README.fr.md)

[Quick start](#quick-start) · [Features](#features) · [Documentation](#documentation) · [MCP](#mcp-server) · [Home Assistant](#home-assistant)

<sub>Powered by</sub><br/>
<img src="img-capture/free-sas.png" alt="Freebox" height="32" />
&nbsp;&nbsp;
<img src="img-capture/ubiquiti-networks.svg" alt="Ubiquiti UniFi" height="32" />

</div>

---

![MynetworK dashboard](https://github.com/Erreur32/MynetworK/blob/main/img-capture/dashboard.png?raw=true)

## Overview

**MynetworK** brings the data of your home or small-office network into a single self-hosted dashboard:

- **Freebox**: full management of Ultra, Delta and Pop through the official Freebox OS API.
- **UniFi**: devices, clients, traffic, threats and WAN from a local controller or the Site Manager API.
- **Network scan**: discovery of every device on the LAN, with vendor detection, history and latency.

It runs as a single Docker container, stores everything locally in SQLite and never phones home.

## Features

| | |
|---|---|
| 📊 **Unified dashboard** | Live view across every source, charts over WebSockets |
| 🔌 **Plugins** | Freebox, UniFi and network scan, each enabled and configured on its own |
| 🗺️ **Topology** | Interactive network graph, exportable to PNG, SVG or PDF |
| 🔎 **IP search** | Everything known about an IP or MAC address on one page |
| 👥 **Users and roles** | Admin, user and viewer, with a full activity log |
| 🤖 **MCP server** | Let an AI client (Claude, Cursor...) query and control your network |
| 🔑 **API tokens** | Read-only REST access for other services, plus Prometheus and InfluxDB exports |
| 🌐 **English and French** | Switchable from the header |

Full details per source: **[Docs/FEATURES.md](Docs/FEATURES.md)**

<details>
<summary>🖼️ <strong>More screenshots</strong></summary>

![IP search](https://github.com/Erreur32/MynetworK/blob/main/img-capture/search_ip.png?raw=true)

![Network scan](https://github.com/Erreur32/MynetworK/blob/main/img-capture/Scan_network.png?raw=true)

![UniFi tab](https://github.com/Erreur32/MynetworK/blob/main/img-capture/unifi_tab.png?raw=true)

![Topology](https://github.com/Erreur32/MynetworK/blob/main/img-capture/mynetwork_topology.png?raw=true)

</details>

## Quick start

**1. Create a `.env` file** with a strong secret (required, the server will not start without it):

```bash
echo "JWT_SECRET=$(openssl rand -base64 32)" > .env
chmod 600 .env
```

**2. Create a `docker-compose.yml`:**

```yaml
services:
  mynetwork:
    image: ghcr.io/erreur32/mynetwork:latest
    container_name: mynetwork
    restart: unless-stopped
    ports:
      - "${DASHBOARD_PORT:-7505}:3000"
    environment:
      JWT_SECRET: ${JWT_SECRET}
      FREEBOX_HOST: ${FREEBOX_HOST:-mafreebox.freebox.fr}
      FREEBOX_TOKEN_FILE: /app/data/freebox_token.json
      HOST_ROOT_PATH: /host
    volumes:
      - ./data:/app/data
      - /proc:/host/proc:ro
      - /sys:/host/sys:ro
      - /etc/hostname:/host/etc/hostname:ro
      - /etc/hosts:/host/etc/hosts:ro
    cap_drop: [ALL]
    cap_add: [NET_RAW, NET_ADMIN, SETUID, SETGID]
```

**3. Start it:**

```bash
docker compose up -d
```

**4. Log in** at `http://<SERVER-IP>:7505` with `admin` / `admin123`, **change the password right away**, then enable your sources on the **Plugins** page.

Healthcheck, reverse proxy, `.conf` file, secret rotation and every variable: **[Docs/INSTALLATION.md](Docs/INSTALLATION.md)**

## MCP server

MynetworK includes a native [Model Context Protocol](https://modelcontextprotocol.io) server: an AI client such as Claude Code or Claude Desktop can read your Freebox, UniFi and scan data, and run a few safe actions (block a client, toggle WiFi, start a scan).

- **LAN-only**, with a dedicated bearer token per client, optional expiry and a read-only mode.
- Read and write tools for Freebox, UniFi and the network scanner; none of them deletes data.

```bash
claude mcp add --transport http mynetwork http://<LAN-IP>:7505/api/mcp \
  --header "Authorization: Bearer <token>"
```

Tokens, every client, the full tool list and examples: **[Docs/MCP.md](Docs/MCP.md)**

## Home Assistant

A dedicated, fully functional version is available as a Home Assistant add-on, with Ingress support:

[![Home Assistant add-on](https://img.shields.io/badge/Home%20Assistant-Add--on-41C483?style=for-the-badge&logo=homeassistant&logoColor=white)](https://github.com/Erreur32/HA_mynetwork)

## Documentation

| Topic | English | Français |
|---|---|---|
| Installation and configuration | [INSTALLATION.md](Docs/INSTALLATION.md) | [INSTALLATION.fr.md](Docs/INSTALLATION.fr.md) |
| Features in detail | [FEATURES.md](Docs/FEATURES.md) | [FEATURES.fr.md](Docs/FEATURES.fr.md) |
| MCP server | [MCP.md](Docs/MCP.md) | [MCP.fr.md](Docs/MCP.fr.md) |
| Read-only REST API tokens | [API-TOKENS.md](docs/API-TOKENS.md) | |
| Security and dependencies | [DEPENDENCIES.md](Docs/DEPENDENCIES.md) | [DEPENDENCIES.fr.md](Docs/DEPENDENCIES.fr.md) |
| Freebox connection | [CONNEXION_FREEBOX.md](Docs/CONNEXION_FREEBOX.md) | [CONNEXION_FREEBOX.fr.md](Docs/CONNEXION_FREEBOX.fr.md) |
| UniFi setup | [CONFIGURATION_UNIFI.md](Docs/CONFIGURATION_UNIFI.md) | [CONFIGURATION_UNIFI.fr.md](Docs/CONFIGURATION_UNIFI.fr.md) |
| Environment variables | [VARIABLES_ENVIRONNEMENT.md](Docs/VARIABLES_ENVIRONNEMENT.md) | [VARIABLES_ENVIRONNEMENT.fr.md](Docs/VARIABLES_ENVIRONNEMENT.fr.md) |
| Nginx and WebSocket | [NGINX_WEBSOCKET_CONFIG.md](Docs/NGINX_WEBSOCKET_CONFIG.md) | [NGINX_WEBSOCKET_CONFIG.fr.md](Docs/NGINX_WEBSOCKET_CONFIG.fr.md) |
| Production troubleshooting | [TROUBLESHOOTING_PROD.md](Docs/TROUBLESHOOTING_PROD.md) | [TROUBLESHOOTING_PROD.fr.md](Docs/TROUBLESHOOTING_PROD.fr.md) |
| Full production reset | [RESET_DOCKER_PROD.md](Docs/RESET_DOCKER_PROD.md) | [RESET_DOCKER_PROD.fr.md](Docs/RESET_DOCKER_PROD.fr.md) |
| Release notes | [CHANGELOG.md](CHANGELOG.md) | |

All guides: [Docs/README.md](Docs/README.md).

## Architecture

| Layer | Stack |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind, Zustand, react-i18next |
| Backend | Node.js, Express 5, TypeScript, WebSockets |
| Storage | SQLite (better-sqlite3) in the `./data` volume |
| Extensibility | Plugin system: [server/plugins/GUIDE_PLUGINS.md](server/plugins/GUIDE_PLUGINS.md) |

## Security

JWT authentication with a mandatory secret, bcrypt, roles, rate limiting, brute-force protection, a hardened container (`cap_drop: ALL`, non-root user, no Docker socket) and a CI chain with CodeQL, Snyk, SonarCloud and dependency review. Details: [Docs/DEPENDENCIES.md](Docs/DEPENDENCIES.md).

Found a vulnerability? Please report it privately, as described in [SECURITY.md](SECURITY.md).

## Contributing

Contributions are welcome. Please:

- follow the existing style (TypeScript everywhere, 4-space indent, camelCase, comments in English);
- add translation keys to both `src/locales/en` and `src/locales/fr`;
- run `npx tsc` and `npm run build` before opening a pull request;
- document new features.

Development: `npm install`, then `npm run dev` (client and server on port 3003).

## License

[MIT](LICENSE)

## Acknowledgments

- **[FreeboxOS-Ultra-Dashboard](https://github.com/HGHugo/FreeboxOS-Ultra-Dashboard)** by [HGHugo](https://github.com/HGHugo), the project MynetworK started from. Many thanks.
- [Free](https://www.free.fr) and the [Freebox SDK](https://dev.freebox.fr) for the open API.
- [Ubiquiti](https://www.ui.com) for UniFi.
- The open-source community behind the libraries used here.
