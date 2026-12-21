# Security Policy

## Supported Versions

Only the latest release receives security fixes. Update with `docker compose pull && docker compose up -d`.

| Version | Supported          |
| ------- | ------------------ |
| 0.13.x  | :white_check_mark: |
| < 0.13  | :x:                |

## Reporting a Vulnerability

If you discover a security vulnerability in MynetworK, please report it responsibly:

1. **Do NOT open a public GitHub issue** for security vulnerabilities.
2. **Report it privately** through [GitHub private vulnerability reporting](https://github.com/Erreur32/MynetworK/security/advisories/new).
3. **Include** a description of the vulnerability, steps to reproduce, the affected version and the potential impact.

### What to expect

- **Acknowledgment** within 48 hours of your report.
- **Status update** within 7 days with an assessment and timeline.
- **Fix timeline**: critical vulnerabilities are patched within 14 days. Lower severity issues are addressed in the next release.
- **Credit**: reporters are credited in the release notes, unless they prefer to remain anonymous.

## Security Measures

### Continuous checks

Every pull request goes through:
- **CodeQL** static analysis
- **Snyk** scan of the npm dependencies and of the Docker image (fails on high or critical findings, and on a missing or expired token)
- **SonarCloud** quality gate
- **Claude Code security review** of the diff
- **Dependency Review** (fails on vulnerable new dependencies)

Also enabled: **Dependabot** security alerts, **OpenSSF Scorecard**, secret scanning and strict `.gitignore` rules against credential leaks.

### Container Hardening

- `cap_drop: ALL`, then only `NET_RAW`/`NET_ADMIN` (network scanning) and `SETUID`/`SETGID` (user switch at startup) are added back
- The app runs as the unprivileged `node` user: the entrypoint starts as root to fix the data directory permissions, then switches with `su-exec`
- `npm`, `npx` and `corepack` are removed from the runtime image
- `no-new-privileges` is not set in the provided compose files (see the v0.7.80 notes in the [CHANGELOG](CHANGELOG.md))
- No Docker socket mount (removed, prevents container escape)
- No full host filesystem mount (removed; only `/proc`, `/sys`, `/etc/hostname`, `/etc/hosts` are mounted read-only)

### Application Security

- **Mandatory JWT secret**: the server refuses to start without `JWT_SECRET`
- **JWT blacklist persistence**: revoked tokens survive container restarts (SQLite-backed)
- **Command injection prevention**: all shell commands use `execFile()` (array arguments, no shell) instead of `exec()` (string interpolation)
- **RBAC**: admin, user and viewer roles; network scan operations and administration restricted to admins; secrets masked for non-admins
- **Brute force protection**: login attempts rate-limited per username and IP, plus an IP blacklist
- **Rate limiting**: global API, scan triggers, per token, and WebSocket (per-connection sliding window, 50 messages per 10 s)
- **Machine access**: the MCP endpoint, read-only API tokens and the Prometheus export only accept LAN and Tailscale clients; MCP and API tokens are separate, named, revocable and can expire

More details: [Docs/DEPENDENCIES.md](Docs/DEPENDENCIES.md).
