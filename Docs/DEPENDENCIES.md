# Security and dependencies

**English** | [Français](DEPENDENCIES.fr.md) | [Back to README](../README.md)

MynetworK runs entirely on your machine and only talks to the equipment you configure (Freebox, UniFi controller, your LAN). It never phones home.

To report a vulnerability, see [SECURITY.md](../SECURITY.md): please use a private GitHub security advisory, not a public issue.

## Contents

- [Application security](#application-security)
- [Container hardening](#container-hardening)
- [Supply chain](#supply-chain)
- [Backend dependencies](#backend-dependencies)
- [Frontend dependencies](#frontend-dependencies)
- [Privacy notes](#privacy-notes)

## Application security

| Area | Measure |
|---|---|
| **Authentication** | JWT signed with a mandatory `JWT_SECRET`, passwords hashed with bcrypt, revoked tokens kept in SQLite across restarts |
| **Authorization** | Roles (admin, user, viewer); network scans and administration require admin; secrets masked for non-admins |
| **Abuse protection** | Rate limiting (global, scan, per token, WebSocket), brute-force protection, IP blacklist |
| **HTTP** | Security headers via `helmet` (CSP, X-Frame-Options...), strict CORS |
| **Input** | Shared validation of IPs, ranges and hostnames; shell commands run through `execFile()` with argument arrays, never a shell string |
| **Machine access** | MCP, API tokens and the Prometheus export are LAN and Tailscale only; MCP and API tokens are separate, scoped and revocable |
| **Traceability** | Every action is logged with user, plugin and level |

## Container hardening

- `cap_drop: ALL`, then only `NET_RAW`, `NET_ADMIN` (scanner), `SETUID` and `SETGID` (privilege drop) are added back.
- The app runs as the unprivileged `node` user.
- No host root mount and no Docker socket (removed in v0.7.80); host metrics come from read-only `/proc`, `/sys` and two files in `/etc`.
- No `npm`/`npx` in the runtime image, to shrink the attack surface.
- No outbound internet access is needed to run.

## Supply chain

| Tool | Role |
|---|---|
| **Dependabot** | Security alerts and fix pull requests |
| **Snyk** | Dependency scan on every pull request and push to `main` |
| **CodeQL** | Static analysis (GitHub code scanning) |
| **SonarCloud** | Code quality and security gate on every pull request and push to `main` |
| **Claude Code security review** | Security review of every pull request |
| **Dependency review** | Blocks pull requests that add vulnerable dependencies |
| **OpenSSF Scorecard** | Repository security practices |
| **`npm run security:cve`** | Local CVE scan (cve-lite + OSV), fails on critical findings |

`package-lock.json` is committed. The Docker image is built by GitHub Actions from a tagged commit and published on GHCR, so you can trace what is running back to its source.

## Backend dependencies

| Package | Used for | Notes |
|---|---|---|
| `express` | HTTP server | |
| `helmet` | Security headers | Defense in depth |
| `express-rate-limit` | API and write-route throttling | IPv6-aware |
| `compression` | gzip responses | |
| `cors` | CORS rules | Tight defaults |
| `bcrypt` | Password hashing | |
| `jsonwebtoken` | Issue and verify JWTs | |
| `better-sqlite3` | Local database (settings, sessions, scans, topology) | Stored in the `./data` volume: back it up |
| `node-cron` | Scheduled scans and topology refresh | Local only |
| `ws` | WebSockets for live updates | Same port as HTTP |
| `@modelcontextprotocol/sdk` | MCP server | LAN only |

## Frontend dependencies

| Package | Used for | Notes |
|---|---|---|
| `react` / `react-dom` | UI | |
| `react-router-dom` | Client-side routing | |
| `zustand` | State management | |
| `i18next` / `react-i18next` | English and French | |
| `recharts` | Dashboard charts | Pulls in `d3-*` modules |
| `@xyflow/react` | Interactive topology graph | Pulls in `d3-zoom`, `d3-drag`... |
| `dagre` | Topology tree layout | |
| `html-to-image` / `jspdf` | PNG, SVG and PDF export of the topology | Browser only |
| `leaflet` + `leaflet.markercluster` | Threat map | |
| `react-markdown` + `remark-gfm` | In-app changelog | Sanitized |
| `lucide-react` | Icons | |
| `sonner` | Toast notifications | |

The full list is in [`package.json`](../package.json).

## Privacy notes

- **No telemetry**: no package calls a third-party server while the app runs.
- **Exports stay local**: PNG, SVG and PDF files are generated in your browser and never uploaded.
- **Topology snapshots** only hold data your enabled plugins can already see.
