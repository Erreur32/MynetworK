# Production Docker troubleshooting

**English** | [Français](TROUBLESHOOTING_PROD.fr.md) | [Back to README](../README.md)

Common issues with the production image (`ghcr.io/erreur32/mynetwork`) and how to fix them. The commands assume the default container name `mynetwork` and are run from the folder that holds `docker-compose.yml`.

## First checks

```bash
docker compose ps                                                # state and health (healthy / unhealthy)
docker logs --tail 100 mynetwork                                 # last log lines
curl http://localhost:7505/api/health                            # {"status":"ok","version":"..."}
```

Replace `7505` with your `DASHBOARD_PORT`. The built-in health check calls `/api/health` inside the container every 30 seconds.

---

## 1. The container restarts in a loop

### Symptom
`docker compose ps` shows `Restarting`, and the logs contain:

```
JWT_SECRET environment variable is required. Generate one with: openssl rand -base64 32
```

### Cause
`JWT_SECRET` is mandatory: the server refuses to start without it.

### Solution
Put it in the `.env` file next to `docker-compose.yml`, then recreate the container:

```bash
echo "JWT_SECRET=$(openssl rand -base64 32)" >> .env
docker compose up -d
```

Keep the same value afterwards: changing it logs every user out.

---

## 2. WebSocket "Invalid frame header"

### Symptom
```
WebSocket connection to 'wss://mynetwork.example.com/ws/connection' failed: Invalid frame header
[WS Client] Disconnected: 1006
```

### Cause
The reverse proxy does not forward the WebSocket upgrade.

### Solution
Add the upgrade headers (`Upgrade`, `Connection`) and long timeouts to the proxy, or enable **Websockets Support** in Nginx Proxy Manager. Full configuration and a `curl` test: [NGINX_WEBSOCKET_CONFIG.md](NGINX_WEBSOCKET_CONFIG.md).

A socket refused with `401` means the session expired (log in again); `403` on `/ws/logs` means the account is not an admin.

---

## 3. UniFi does not work

The UniFi plugin has two modes, chosen on the **Plugins** page:
- **Controller** (local): URL, username, password and site (`default` if empty).
- **Site Manager** (cloud): an API key from `unifi.ui.com`.

### Diagnostics

```bash
# 1. UniFi messages in the logs
docker logs mynetwork 2>&1 | grep -i unifi

# 2. Controller reachable from the container? (curl and wget are in the image)
docker exec mynetwork curl -sk -o /dev/null -w "%{http_code}\n" https://192.168.1.1:8443
docker exec mynetwork curl -sk -o /dev/null -w "%{http_code}\n" https://192.168.1.1   # UniFi OS (UDM, Cloud Key Gen2)

# 3. Saved settings, without the password or API key
docker exec -u node mynetwork node -e "const db=require('better-sqlite3')('/app/data/dashboard.db',{readonly:true});const r=db.prepare(\"SELECT enabled,settings FROM plugin_configs WHERE plugin_id='unifi'\").get();if(!r){console.log('not configured')}else{const s=JSON.parse(r.settings);console.log({enabled:r.enabled,apiMode:s.apiMode,url:s.url,site:s.site,username:s.username})}"
```

UniFi settings live in the SQLite database (`./data/dashboard.db`), not in environment variables. The **Test** button in the plugin settings (Plugins page) is the quickest end-to-end check.

### Possible causes

| Cause | Sign | Fix |
|---|---|---|
| Controller unreachable from the container | step 2 times out, but works from the host | Check the controller firewall (allow the Docker host IP), or try `network_mode: host` (see below) |
| SSL/TLS error | `SSL/TLS error detected` in the logs | Use the exact URL of the controller; try `http://` if the controller allows it |
| Wrong controller type | login fails with correct credentials | UniFi OS consoles answer on port `443`, the classic controller on `8443` |
| Site Manager without API key | `Site Manager mode selected but API key is missing` | Paste the API key in the plugin settings |

---

## 4. Network scan: no MAC address or vendor

The container needs the `NET_RAW` and `NET_ADMIN` capabilities for ping, `arping` and `ip neigh` (they are in the default `docker-compose.yml`; removing them breaks the scan).

In the default **bridge** network, the container cannot send ARP requests on the LAN itself, so it reads the host ARP table from the read-only `/proc` mount (`/host/proc/net/arp`). Devices the host has not talked to recently may lack a MAC address.

For full MAC and vendor detection, and when the UniFi controller or the Freebox is hard to reach from the bridge, switch to host networking:

```yaml
services:
  mynetwork:
    # ...
    network_mode: host   # remove the "ports:" section
```

With `network_mode: host`, port mapping is ignored: the app listens directly on port `3000` of the host, so point the browser and the reverse proxy at that port.

---

## 5. What the container cannot do (by design)

Since v0.7.80 the container has no access to the Docker socket and no `/:/host` mount. It only sees the host `/proc`, `/sys`, `/etc/hostname` and `/etc/hosts`, read-only. As a result:
- the System widget shows no host disk usage and no Docker version (removed on purpose, not a bug);
- the container runs with `cap_drop: ALL` plus `NET_RAW`, `NET_ADMIN`, `SETUID` and `SETGID` (the last two let the entrypoint fix `./data` ownership and switch to the `node` user).

---

## 6. Running a command inside the container

The app runs as the `node` user, and `npm`/`npx` are removed from the runtime image. Use `node` or `tsx` directly, as `node`:

```bash
docker exec -it -u node mynetwork sh
docker exec -u node mynetwork node_modules/.bin/tsx scripts/mcp-token.ts   # example: MCP token from the CLI
```

Running as `node` matters for anything that writes to `/app/data`: files created as root there are not writable by the app until the next restart.

---

## Checklist

- [ ] `JWT_SECRET` set in `.env`, container `healthy` in `docker compose ps`
- [ ] `curl http://localhost:7505/api/health` answers `"status":"ok"`
- [ ] Reverse proxy forwards WebSockets ([NGINX_WEBSOCKET_CONFIG.md](NGINX_WEBSOCKET_CONFIG.md))
- [ ] UniFi logs checked: `docker logs mynetwork 2>&1 | grep -i unifi`
- [ ] UniFi controller reachable from the container (`docker exec mynetwork curl -k ...`)
- [ ] The **Test** button of the UniFi plugin succeeds
